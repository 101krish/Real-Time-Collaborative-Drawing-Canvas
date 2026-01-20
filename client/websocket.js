export class SocketClient {
    constructor(userId, role) {
        this.socket = io();
        this.userId = userId;
        this.role = role || 'EDIT';
        this.setupListeners();
    }

    setupListeners() {
        this.socket.on('connect', () => {
            console.log('Connected to server, ID:', this.socket.id);
            document.getElementById('connection-status').innerText = 'Connected';

            // Join default room for now
            this.socket.emit('join-room', {
                roomId: 'default-room',
                username: 'User-' + Math.floor(Math.random() * 1000),
                userId: this.userId, // Transmit persistent ID
                role: this.role
            });
        });

        this.socket.on('disconnect', () => {
            console.log('Disconnected from server');
            document.getElementById('connection-status').innerText = 'Disconnected';
            document.getElementById('connection-status').style.color = 'red';
        });

        this.socket.on('connect_error', (err) => {
            console.error('Connection failed:', err);
            document.getElementById('connection-status').innerText = 'Connection Failed';
            document.getElementById('connection-status').style.color = 'red';
        });
    }

    on(event, callback) {
        this.socket.on(event, callback);
    }

    emit(event, data) {
        this.socket.emit(event, data);
    }


}
