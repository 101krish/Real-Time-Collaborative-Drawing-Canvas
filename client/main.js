import { SocketClient } from './websocket.js';
import { Canvas } from './canvas.js';


const getPersistentUserId = () => {
    // We use sessionStorage so that multiple tabs can act as different users,
    // but a page refresh maintains the session (so you can still undo).
    let id = sessionStorage.getItem('userId');
    if (!id) {
        // Use crypto.randomUUID if available for collision-proof IDs
        if (window.crypto && window.crypto.randomUUID) {
            id = window.crypto.randomUUID();
        } else {
            // Fallback for older browsers
            id = Date.now().toString(36) + Math.random().toString(36).substr(2);
        }
        sessionStorage.setItem('userId', id);
    }
    return id;
};

document.addEventListener('DOMContentLoaded', () => {
    const userId = getPersistentUserId();
    console.log('[CLIENT] Persistent User ID:', userId);

    // Role Detection
    const urlParams = new URLSearchParams(window.location.search);
    const initialRole = urlParams.get('mode') === 'view' ? 'VIEW_ONLY' : 'EDIT';
    console.log('[CLIENT] Role:', initialRole);

    const socketClient = new SocketClient(userId, initialRole);

    // Pass container, not canvas
    const canvasContainer = document.getElementById('canvas-container');
    const widthPicker = document.getElementById('width-picker');
    const colorPicker = document.getElementById('color-picker');
    const undoBtn = document.getElementById('undo-btn');
    const redoBtn = document.getElementById('redo-btn');
    const brushBtn = document.getElementById('brush-btn');
    const eraserBtn = document.getElementById('eraser-btn');
    const usernameInput = document.getElementById('username-input');

    // UI Enforcement for Viewers
    function updateUIForRole(currentRole) {
        const isViewOnly = currentRole === 'VIEW_ONLY';

        widthPicker.disabled = isViewOnly;
        colorPicker.disabled = isViewOnly;
        undoBtn.disabled = isViewOnly;
        redoBtn.disabled = isViewOnly;
        brushBtn.disabled = isViewOnly;
        eraserBtn.disabled = isViewOnly;
        // usernameInput.disabled = isViewOnly; // Let them change name if they want, why not?

        const toggleBtn = document.getElementById('toggle-role-btn');
        if (toggleBtn) {
            toggleBtn.innerText = isViewOnly ? 'Switch to Edit Mode' : 'Switch to View Mode';
            // Optional: Change button style/class to indicate state
            if (isViewOnly) {
                toggleBtn.classList.add('active'); // Maybe make it look distinct
            } else {
                toggleBtn.classList.remove('active');
            }
        }

        // Indicator
        const headerRight = document.querySelector('.header-right');
        let badge = document.getElementById('view-mode-badge');

        if (isViewOnly) {
            if (!badge) {
                badge = document.createElement('div');
                badge.id = 'view-mode-badge';
                badge.innerText = 'View Only Mode';
                badge.style.backgroundColor = '#ffcc00';
                badge.style.color = '#333';
                badge.style.padding = '5px 10px';
                badge.style.borderRadius = '4px';
                badge.style.fontWeight = 'bold';
                badge.style.marginRight = '10px';
                headerRight.insertBefore(badge, document.getElementById('toggle-role-btn'));
            }
        } else {
            if (badge) badge.remove();
        }

        // Ensure undo/redo buttons are correct based on connection + role
        if (!isViewOnly && socketClient.socket && socketClient.socket.connected) {
            undoBtn.disabled = false;
            redoBtn.disabled = false;
        }
    }

    // Initial UI State
    updateUIForRole(initialRole);

    const canvas = new Canvas(canvasContainer, socketClient, widthPicker, colorPicker, userId, initialRole);
    socketClient.canvas = canvas;

    // --- Role Toggling ---
    const toggleBtn = document.getElementById('toggle-role-btn');
    if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
            const currentRole = socketClient.role;
            const newRole = currentRole === 'EDIT' ? 'VIEW_ONLY' : 'EDIT';

            console.log(`[CLIENT] Requesting role change: ${currentRole} -> ${newRole}`);
            // Optimistic UI updates are FORBIDDEN by requirements. Wait for server.
            socketClient.emit('request-role-change', newRole);
        });
    }

    socketClient.on('role-updated', (newRole) => {
        console.log(`[CLIENT] Logic confirmed role update: ${newRole}`);
        socketClient.role = newRole;
        canvas.setRole(newRole);
        updateUIForRole(newRole);
    });
    // ---------------------

    // Tools
    brushBtn.addEventListener('click', () => {
        if (socketClient.role === 'VIEW_ONLY') return;
        canvas.tool = 'brush';
        brushBtn.classList.add('active');
        eraserBtn.classList.remove('active');
    });

    eraserBtn.addEventListener('click', () => {
        if (socketClient.role === 'VIEW_ONLY') return;
        canvas.tool = 'eraser';
        eraserBtn.classList.add('active');
        brushBtn.classList.remove('active');
    });

    undoBtn.addEventListener('click', () => {
        if (socketClient.role === 'VIEW_ONLY') return;
        socketClient.emit('undo');
    });

    redoBtn.addEventListener('click', () => {
        if (socketClient.role === 'VIEW_ONLY') return;
        socketClient.emit('redo');
    });

    // Username
    usernameInput.addEventListener('change', () => {
        const newName = usernameInput.value.trim();
        if (newName) {
            socketClient.emit('update-username', newName);
        }
    });

    // Enable undo/redo buttons when connected (simple check for now)
    socketClient.on('connect', () => {
        if (socketClient.role === 'EDIT') {
            undoBtn.disabled = false;
            redoBtn.disabled = false;
        }
    });

    const userListEl = document.getElementById('users-list');

    function updateUsers(users) {
        userListEl.innerHTML = '';
        users.forEach(([id, user]) => {
            const div = document.createElement('div');
            div.className = 'user-badge';
            div.style.backgroundColor = user.color;
            div.innerText = user.username.charAt(0).toUpperCase();
            div.title = user.username + (user.role === 'VIEW_ONLY' ? ' (View Only)' : ''); // Tooltip
            div.style.display = 'inline-block';
            div.style.width = '30px';
            div.style.height = '30px';
            div.style.borderRadius = '50%';
            div.style.textAlign = 'center';
            div.style.lineHeight = '30px';
            div.style.color = '#fff';
            div.style.marginRight = '5px';
            div.style.fontSize = '14px';
            div.style.position = 'relative';

            // Add eye icon for viewers?
            if (user.role === 'VIEW_ONLY') {
                div.style.border = '2px solid #ffcc00'; // Gold border for viewers
            }

            // Highlight self
            if (id === socketClient.socket.id) {
                div.style.boxShadow = '0 0 0 2px #fff, 0 0 0 4px #000';
                // Update input if empty (initial load)
                if (!usernameInput.value && user.username.startsWith('User-')) {

                }
            }

            userListEl.appendChild(div);
        });
    }

    socketClient.on('load-state', ({ users }) => {
        updateUsers(users);
    });

    socketClient.on('update-users', (users) => {
        updateUsers(users);
    });
});
