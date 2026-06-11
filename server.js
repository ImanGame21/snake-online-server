const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

const PORT = process.env.PORT || 3000;
let waitingPlayer = null;

io.on('connection', (socket) => {
    console.log('A user connected:', socket.id);

    socket.on('findMatch', (data) => {
        if (waitingPlayer && waitingPlayer.id !== socket.id) {
            
            // بررسی میکنیم آیا بازیکنی که تو صف هست واقعاً آنلاین هست یا نه (رفع باگ بازیکن خیالی)
            const p1Socket = io.sockets.sockets.get(waitingPlayer.id);
            
            if (!p1Socket) {
                // اون بازیکنی که تو صف بود اینترنتش قطع شده بود، پس صف پاک میشه و شما جایش میشید
                console.log('Ghost player removed, new player taking spot');
                waitingPlayer = { id: socket.id, name: data.name };
                return;
            }

            // حریف پیدا شد، شروع بازی
            const player1 = waitingPlayer;
            const player2 = { id: socket.id, name: data.name };

            const roomName = `game_${player1.id}_${player2.id}`;
            socket.join(roomName);
            p1Socket.join(roomName);

            io.to(roomName).emit('matchFound', {
                room: roomName,
                players: [player1, player2]
            });

            waitingPlayer = null; 
        } else {
            // هنوز حریفی نیست، بازیکن در صف قرار می‌گیرد
            waitingPlayer = { id: socket.id, name: data.name };
        }
    });

    socket.on('move', (direction) => {
        const rooms = Array.from(socket.rooms).filter(r => r !== socket.id);
        if (rooms.length > 0) {
            socket.to(rooms[0]).emit('opponentMoved', direction);
        }
    });

    socket.on('ateFood', (data) => {
        const rooms = Array.from(socket.rooms).filter(r => r !== socket.id);
        if (rooms.length > 0) {
            socket.to(rooms[0]).emit('opponentAteFood', data);
        }
    });

    socket.on('gameOver', () => {
        const rooms = Array.from(socket.rooms).filter(r => r !== socket.id);
        if (rooms.length > 0) {
            socket.to(rooms[0]).emit('opponentDisconnected');
        }
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
        if (waitingPlayer && waitingPlayer.id === socket.id) {
            waitingPlayer = null;
        }
        const rooms = Array.from(socket.rooms).filter(r => r !== socket.id);
        if (rooms.length > 0) {
            socket.to(rooms[0]).emit('opponentDisconnected');
        }
    });
});

server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
