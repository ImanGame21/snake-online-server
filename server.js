const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);

// تنظیمات CORS برای اجازه دادن به هاست سی‌پنل شما برای اتصال
const io = new Server(server, {
    cors: {
        origin: "*", // اجازه اتصال از هر دامنه‌ای
        methods: ["GET", "POST"]
    }
});

// Render یک پورت متغیر میده، اگر نداشت از 3000 استفاده کن
const PORT = process.env.PORT || 3000;

let waitingPlayer = null;

io.on('connection', (socket) => {
    console.log('A user connected:', socket.id);

    socket.on('findMatch', (data) => {
        if (waitingPlayer && waitingPlayer.id !== socket.id) {
            // حریف پیدا شد، شروع بازی
            const player1 = waitingPlayer;
            const player2 = { id: socket.id, name: data.name };

            // ایجاد یک اتاق اختصاصی برای این دو نفر
            const roomName = `game_${player1.id}_${player2.id}`;
            socket.join(roomName);
            
            const p1Socket = io.sockets.sockets.get(player1.id);
            if (p1Socket) {
                p1Socket.join(roomName);
            }

            // ارسال اطلاعات به هر دو بازیکن
            io.to(roomName).emit('matchFound', {
                room: roomName,
                players: [player1, player2]
            });

            waitingPlayer = null; // خالی کردن صف
        } else {
            // هنوز حریفی نیست، بازیکن در صف قرار می‌گیرد
            waitingPlayer = { id: socket.id, name: data.name };
        }
    });

    socket.on('move', (direction) => {
        // یافتن اتاقی که بازیکن در آن است و ارسال جهت حرکت به حریف
        const rooms = Array.from(socket.rooms).filter(r => r !== socket.id);
        if (rooms.length > 0) {
            socket.to(rooms[0]).emit('opponentMoved', direction);
        }
    });

    // بخش جدید: همگام‌سازی خوردن دونه و بزرگ شدن مار
    socket.on('ateFood', (data) => {
        const rooms = Array.from(socket.rooms).filter(r => r !== socket.id);
        if (rooms.length > 0) {
            socket.to(rooms[0]).emit('opponentAteFood', data);
        }
    });

    socket.on('gameOver', () => {
        // وقتی یک بازیکن می‌بازد، به حریف پیام می‌دهیم که برنده شده
        const rooms = Array.from(socket.rooms).filter(r => r !== socket.id);
        if (rooms.length > 0) {
            socket.to(rooms[0]).emit('opponentDisconnected');
        }
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
        // اگر بازیکن در صف بود و قطع شد
        if (waitingPlayer && waitingPlayer.id === socket.id) {
            waitingPlayer = null;
        }
        // اگر در وسط بازی قطع شد، به حریف اطلاع می‌دهیم
        const rooms = Array.from(socket.rooms).filter(r => r !== socket.id);
        if (rooms.length > 0) {
            socket.to(rooms[0]).emit('opponentDisconnected');
        }
    });
});

server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
