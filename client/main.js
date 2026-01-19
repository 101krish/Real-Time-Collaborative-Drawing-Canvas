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

    const socketClient = new SocketClient(userId);

    // Pass container, not canvas
    const canvasContainer = document.getElementById('canvas-container');
    const widthPicker = document.getElementById('width-picker');
    const colorPicker = document.getElementById('color-picker');
    const undoBtn = document.getElementById('undo-btn');
    const redoBtn = document.getElementById('redo-btn');
    const brushBtn = document.getElementById('brush-btn');
    const eraserBtn = document.getElementById('eraser-btn');
    const usernameInput = document.getElementById('username-input');

    const canvas = new Canvas(canvasContainer, socketClient, widthPicker, colorPicker, userId);
    socketClient.canvas = canvas;

    // Tools
    brushBtn.addEventListener('click', () => {
        canvas.tool = 'brush';
        brushBtn.classList.add('active');
        eraserBtn.classList.remove('active');
    });

    eraserBtn.addEventListener('click', () => {
        canvas.tool = 'eraser';
        eraserBtn.classList.add('active');
        brushBtn.classList.remove('active');
    });

    undoBtn.addEventListener('click', () => {
        socketClient.emit('undo');
    });

    redoBtn.addEventListener('click', () => {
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
        undoBtn.disabled = false;
        redoBtn.disabled = false;
        // Set initial random name in input if empty? Or just leave placeholder.
    });

    const userListEl = document.getElementById('users-list');

    function updateUsers(users) {
        userListEl.innerHTML = '';
        users.forEach(([id, user]) => {
            const div = document.createElement('div');
            div.className = 'user-badge';
            div.style.backgroundColor = user.color;
            div.innerText = user.username.charAt(0).toUpperCase();
            div.title = user.username; // Tooltip
            div.style.display = 'inline-block';
            div.style.width = '30px';
            div.style.height = '30px';
            div.style.borderRadius = '50%';
            div.style.textAlign = 'center';
            div.style.lineHeight = '30px';
            div.style.color = '#fff';
            div.style.marginRight = '5px';
            div.style.fontSize = '14px';

            // Highlight self
            if (id === socketClient.socket.id) {
                div.style.border = '2px solid #333';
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
