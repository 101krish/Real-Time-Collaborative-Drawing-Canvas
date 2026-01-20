export class Canvas {
    constructor(containerElement, socket, widthPicker, colorPicker, userId, role) {
        this.container = containerElement;
        this.socket = socket;
        this.widthPicker = widthPicker;
        this.colorPicker = colorPicker;
        this.userId = userId;
        this.role = role || 'EDIT';

        this.tool = 'brush';
        this.isDrawing = false;
        this.currentPath = [];
        this.layers = new Map(); // userId -> context
        this.remoteCursors = new Map();
        this.remotePaths = new Map();
        this.history = []; // Local mirror of drawing history

        this.layersContainer = document.getElementById('layers-container');

        this.resize();
        window.addEventListener('resize', () => this.resize());

        this.setupInputListeners();
        this.setupSocketListeners();


    }

    // Get or create layer for a user
    // We use a Multi-Layer Architecture where each user draws on their own transparent canvas.
    // This allows us to implement "User-Specific Erasing" efficiently using 'destination-out'
    // on a single layer, without affecting other users' drawings.
    getLayer(userId) {
        if (!this.layers.has(userId)) {
            const canvas = document.createElement('canvas');
            canvas.className = 'user-layer';
            canvas.dataset.userId = userId;
            canvas.width = this.container.clientWidth;
            canvas.height = this.container.clientHeight;
            this.layersContainer.appendChild(canvas);
            const ctx = canvas.getContext('2d');
            this.layers.set(userId, ctx);
            return ctx;
        }
        return this.layers.get(userId);
    }

    resize() {
        // Resize all existing layers
        const width = this.container.clientWidth;
        const height = this.container.clientHeight;

        this.layers.forEach((ctx, userId) => {
            // Note: resizing clears canvas. Ideally we would request a full history replay
            // from the server here to restore state.
            ctx.canvas.width = width;
            ctx.canvas.height = height;
        });
    }

    setupInputListeners() {
        this.container.addEventListener('mousedown', (e) => this.startDrawing(e));
        this.container.addEventListener('mousemove', (e) => this.draw(e));
        window.addEventListener('mouseup', () => this.stopDrawing());

        // Touch support
        this.container.addEventListener('touchstart', (e) => {
            e.preventDefault(); // Prevent scrolling
            this.startDrawing(e.touches[0]);
        }, { passive: false });
        this.container.addEventListener('touchmove', (e) => {
            e.preventDefault();
            this.draw(e.touches[0]);
        }, { passive: false });
        window.addEventListener('touchend', () => this.stopDrawing());
        window.addEventListener('touchcancel', () => this.stopDrawing());
    }

    setupSocketListeners() {
        // Handle finalized stroke events (reliable source of truth)
        this.socket.on('draw', (data) => {
            // Validate payload
            if (!data || !data.userId || !data.path) return;

            // Sync local history
            this.history.push(data);

            this.drawPath(data.userId, data.path, data.color, data.width, data.tool);

            // Clean up temporary streaming path if it exists
            if (data.userId) {
                this.remotePaths.delete(data.userId);
            }
        });

        // Handle real-time streaming events (low latency feedback)
        this.socket.on('drawing-stream', (data) => {
            if (!data || !data.userId) return;

            if (!this.remotePaths.has(data.userId) || data.isStart) {
                this.remotePaths.set(data.userId, []);
            }

            const path = this.remotePaths.get(data.userId);
            const pos = { x: data.x * this.container.clientWidth, y: data.y * this.container.clientHeight };
            path.push(pos);

            // Draw line segment immediately for smooth feel
            if (path.length >= 2) {
                const ctx = this.getLayer(data.userId);

                ctx.beginPath();
                const prev = path[path.length - 2];
                ctx.moveTo(prev.x, prev.y);
                ctx.lineTo(pos.x, pos.y);

                this.setupContextStyle(ctx, data.tool === 'eraser', data.color, data.width);

                ctx.stroke();
                ctx.closePath();
            }
        });

        this.socket.on('load-state', ({ history }) => {
            console.log('[CLIENT] Loading state from server...');
            const serverHistory = history || [];

            // RACE CONDITION FIX:
            // If the user drew something BEFORE this packet arrived, "this.history" has those items.
            // If we just do "this.history = serverHistory", we delete the user's fresh work locally.
            // We must MERGE: Server History + (Local Items NOT in Server History).

            const serverIds = new Set(serverHistory.map(op => op.id));
            const localUniqueOps = this.history.filter(op => !serverIds.has(op.id));

            if (localUniqueOps.length > 0) {
                console.log(`[CLIENT] Merging ${localUniqueOps.length} local ops preserved during load.`);
            }

            this.history = [...serverHistory, ...localUniqueOps];

            this.clear();
            if (this.history) {
                this.history.forEach(op => {
                    this.drawPath(op.userId, op.path, op.color, op.width, op.tool);
                });
            }
        });

        this.socket.on('cursor', (data) => {
            if (data && data.userId) {
                this.updateCursor(data);
            }
        });

        this.socket.on('history-update', (history) => {
            // Full state refresh (e.g., after Undo)
            this.history = history || [];
            this.clear();
            if (this.history) {
                this.history.forEach(op => {
                    this.drawPath(op.userId, op.path, op.color, op.width, op.tool);
                });
            }
            this.remotePaths.clear();
        });

        // --- DELTA UPDATES FOR PERFORMANCE ---
        this.socket.on('undo-op', ({ id }) => {
            console.log(`[CLIENT] Received undo-op for ID: ${id}`);
            // Remove op from local history
            const index = this.history.findIndex(op => op.id === id);
            if (index !== -1) {
                console.log(`[CLIENT] Found op in history. Removing...`);
                this.history.splice(index, 1);
                // Redraw all 
                this.clear();
                this.history.forEach(op => {
                    this.drawPath(op.userId, op.path, op.color, op.width, op.tool);
                });
            } else {
                console.warn(`[CLIENT] Op ID ${id} NOT found in local history! (Sync mismatch?)`);
                // Force resync if we miss an update?
                // this.socket.emit('request-resync'); 
            }
        });

        this.socket.on('redo-op', (op) => {
            // Add op to local history
            this.history.push(op);
            // Just draw this one new op
            this.drawPath(op.userId, op.path, op.color, op.width, op.tool);
        });
    }

    startDrawing(e) {
        if (this.role === 'VIEW_ONLY') return;
        this.isDrawing = true;
        const pos = this.getPos(e);
        this.currentPath = [pos];

        const ctx = this.getLayer(this.userId);
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y);

        this.setupContextStyle(ctx, this.tool === 'eraser', this.colorPicker.value, this.widthPicker.value);

        this.socket.emit('drawing-stream', {
            x: pos.x / this.container.clientWidth,
            y: pos.y / this.container.clientHeight,
            color: this.colorPicker.value,
            width: this.widthPicker.value,
            tool: this.tool,
            isStart: true
        });
    }

    draw(e) {
        const pos = this.getPos(e);
        this.socket.emit('cursor', { x: pos.x / this.container.clientWidth, y: pos.y / this.container.clientHeight });

        if (!this.isDrawing) return;

        this.currentPath.push(pos);

        const ctx = this.getLayer(this.userId);
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();

        this.socket.emit('drawing-stream', {
            x: pos.x / this.container.clientWidth,
            y: pos.y / this.container.clientHeight,
            color: this.colorPicker.value,
            width: this.widthPicker.value,
            tool: this.tool
        });
    }

    stopDrawing() {
        if (!this.isDrawing) return;
        this.isDrawing = false;

        const ctx = this.getLayer(this.userId);
        ctx.closePath();

        if (this.currentPath.length > 1) {
            const normalizedPath = this.currentPath.map(p => ({
                x: p.x / this.container.clientWidth,
                y: p.y / this.container.clientHeight
            }));

            const payload = {
                type: 'draw',
                userId: this.userId, // Include persistent userId
                id: Date.now().toString(36) + Math.random().toString(36).substr(2),
                path: normalizedPath,
                color: this.colorPicker.value,
                width: this.widthPicker.value,
                tool: this.tool
            };

            this.history.push(payload);
            this.socket.emit('draw', payload);
        }
    }

    drawPath(userId, path, color, width, tool) {
        if (!path || path.length < 2 || !userId) return;

        const ctx = this.getLayer(userId);

        ctx.beginPath();
        this.setupContextStyle(ctx, tool === 'eraser', color, width);

        const start = path[0];
        ctx.moveTo(start.x * this.container.clientWidth, start.y * this.container.clientHeight);

        for (let i = 1; i < path.length; i++) {
            const p = path[i];
            ctx.lineTo(p.x * this.container.clientWidth, p.y * this.container.clientHeight);
        }

        ctx.stroke();
        ctx.closePath();
    }

    setupContextStyle(ctx, isEraser, color, width) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = width;
        if (isEraser) {
            ctx.globalCompositeOperation = 'destination-out';
            ctx.strokeStyle = 'rgba(0,0,0,1)';
        } else {
            ctx.globalCompositeOperation = 'source-over';
            ctx.strokeStyle = color;
        }
    }

    getPos(e) {
        const rect = this.container.getBoundingClientRect();
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        };
    }

    clear() {
        this.layers.forEach((ctx) => {
            ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        });
    }

    updateCursor(data) {
        const cursorLayer = document.getElementById('cursors-layer');
        let cursor = document.getElementById(`cursor-${data.userId}`);

        if (!cursor) {
            cursor = document.createElement('div');
            cursor.id = `cursor-${data.userId}`;
            cursor.className = 'user-cursor';
            cursor.innerHTML = `<div class="cursor-icon"></div><div class="user-name">User</div>`;
            cursorLayer.appendChild(cursor);
        }

        cursor.style.color = data.color || '#000';
        cursor.style.transform = `translate(${data.pos.x * this.container.clientWidth}px, ${data.pos.y * this.container.clientHeight}px)`;

        // Update name badge if available
        const nameEl = cursor.querySelector('.user-name');
        if (nameEl && data.username) {
            nameEl.innerText = data.username;
        }
    }

    setRole(newRole) {
        this.role = newRole;
        // If we switch to VIEW_ONLY while drawing, stop immediately
        if (this.role === 'VIEW_ONLY') {
            this.stopDrawing();
            this.isDrawing = false;
        }
    }
}
