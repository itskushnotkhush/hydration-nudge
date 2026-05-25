const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: { origin: '*' }
});

// Serve static files from current directory
app.use(express.static(__dirname));

const rooms = {};

// Helper: Generate 6-letter random code
function generateRoomCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
}

// Helper: Broadcast sorted leaderboard
function broadcastLeaderboard(roomCode) {
    const room = rooms[roomCode];
    if (!room) return;
    
    // Sort participants by amount descending
    const leaderboard = Object.values(room.participants).sort((a, b) => b.amount - a.amount);
    io.to(roomCode).emit('leaderboard_update', leaderboard);
}

io.on('connection', (socket) => {
    console.log('User connected:', socket.id);
    
    socket.on('create_room', (data, callback) => {
        const durationHours = parseInt(data.duration) || 1;
        const durationMs = durationHours * 60 * 60 * 1000;
        // For testing purposes, if duration is set to 99, we'll make it 1 minute
        const actualDuration = data.duration === 99 ? 60000 : durationMs;

        let code = generateRoomCode();
        while (rooms[code]) code = generateRoomCode();
        
        rooms[code] = {
            code: code,
            hostId: socket.id,
            duration: actualDuration,
            endTime: Date.now() + actualDuration,
            isLocked: false,
            participants: {},
            timerId: null
        };
        
        socket.join(code);
        socket.currentRoomCode = code;
        rooms[code].participants[socket.id] = { id: socket.id, name: data.name || 'Host', amount: 0 };
        
        // Setup Server Timer
        rooms[code].timerId = setTimeout(() => {
            const room = rooms[code];
            if (room) {
                room.isLocked = true;
                const leaderboard = Object.values(room.participants).sort((a, b) => b.amount - a.amount);
                const top3 = leaderboard.slice(0, 3);
                io.to(code).emit('tournament_end', top3);
                
                // Cleanup after a while
                setTimeout(() => { delete rooms[code]; }, 10 * 60 * 1000);
            }
        }, actualDuration);
        
        if (callback) callback({ success: true, roomCode: code });
        broadcastLeaderboard(code);
    });

    socket.on('join_room', (data, callback) => {
        const code = data.roomCode ? data.roomCode.toUpperCase() : '';
        const room = rooms[code];
        
        if (!room) {
            if (callback) callback({ success: false, message: "Room not found." });
            return;
        }
        
        if (room.isLocked) {
            if (callback) callback({ success: false, message: "Tournament has already ended." });
            return;
        }
        
        if (Object.keys(room.participants).length >= 10) {
            if (callback) callback({ success: false, message: "Room is full (max 10)." });
            return;
        }
        
        socket.join(code);
        socket.currentRoomCode = code;
        room.participants[socket.id] = { id: socket.id, name: data.name || 'Player', amount: 0 };
        
        if (callback) callback({ success: true, roomCode: code, endTime: room.endTime });
        broadcastLeaderboard(code);
    });

    socket.on('log_water', (data) => {
        const code = data.roomCode ? data.roomCode.toUpperCase() : '';
        const room = rooms[code];
        
        if (room && !room.isLocked && room.participants[socket.id]) {
            room.participants[socket.id].amount += parseInt(data.amount);
            broadcastLeaderboard(code);
        }
    });

    function handleLeave(socket) {
        const code = socket.currentRoomCode;
        if (!code) return;
        
        const room = rooms[code];
        if (room && !room.isLocked) {
            delete room.participants[socket.id];
            socket.leave(code);
            socket.currentRoomCode = null;
            broadcastLeaderboard(code);
        }
    }

    socket.on('leave_room', () => {
        handleLeave(socket);
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
        handleLeave(socket);
    });

    socket.on('end_tournament', () => {
        const code = socket.currentRoomCode;
        if (!code) return;
        
        const room = rooms[code];
        if (room && !room.isLocked && room.hostId === socket.id) {
            room.isLocked = true;
            if (room.timerId) clearTimeout(room.timerId);
            
            const leaderboard = Object.values(room.participants).sort((a, b) => b.amount - a.amount);
            const top3 = leaderboard.slice(0, 3);
            io.to(code).emit('tournament_end', top3);
            
            setTimeout(() => { delete rooms[code]; }, 10 * 60 * 1000);
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Tournament Server running on port ${PORT}`);
});
