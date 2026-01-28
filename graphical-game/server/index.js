const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);
const PORT = 3000;

// Serve static files
app.use(express.static(path.join(__dirname, '../public')));

// Game state
const gameState = {
    players: {},
    bullets: [],
    enemies: [],
    score: 0,
    gameStarted: false
};

// Initialize some enemies
for (let i = 0; i < 10; i++) {
    gameState.enemies.push({
        id: 'enemy_' + i,
        x: Math.random() * 700 + 50,
        y: Math.random() * 300 + 50,
        width: 40,
        height: 40,
        speed: 1,
        health: 3,
        color: 'red'
    });
}

io.on('connection', (socket) => {
    console.log('New player connected:', socket.id);

    // Create new player
    gameState.players[socket.id] = {
        id: socket.id,
        x: 400,
        y: 300,
        width: 50,
        height: 50,
        speed: 5,
        health: 100,
        score: 0,
        color: `hsl(${Math.random() * 360}, 100%, 50%)`,
        keys: {}
    };

    // Send initial game state
    socket.emit('gameState', gameState);

    // Handle player movement
    socket.on('keyDown', (key) => {
        if (gameState.players[socket.id]) {
            gameState.players[socket.id].keys[key] = true;
        }
    });

    socket.on('keyUp', (key) => {
        if (gameState.players[socket.id]) {
            gameState.players[socket.id].keys[key] = false;
        }
    });

    // Handle shooting
    socket.on('shoot', (data) => {
        gameState.bullets.push({
            id: 'bullet_' + Date.now(),
            playerId: socket.id,
            x: data.x,
            y: data.y,
            dx: data.dx,
            dy: data.dy,
            width: 10,
            height: 10,
            speed: 10,
            color: 'yellow'
        });
    });

    // Handle disconnect
    socket.on('disconnect', () => {
        console.log('Player disconnected:', socket.id);
        delete gameState.players[socket.id];
        io.emit('playerDisconnected', socket.id);
    });
});

// Game loop (60 FPS)
setInterval(() => {
    updateGame();
    io.emit('gameUpdate', gameState);
}, 1000 / 60);

function updateGame() {
    // Update players based on keys
    Object.values(gameState.players).forEach(player => {
        if (player.keys['ArrowUp'] || player.keys['w']) player.y -= player.speed;
        if (player.keys['ArrowDown'] || player.keys['s']) player.y += player.speed;
        if (player.keys['ArrowLeft'] || player.keys['a']) player.x -= player.speed;
        if (player.keys['ArrowRight'] || player.keys['d']) player.x += player.speed;

        // Boundary checking
        player.x = Math.max(0, Math.min(800, player.x));
        player.y = Math.max(0, Math.min(600, player.y));
    });

    // Update bullets
    gameState.bullets = gameState.bullets.filter(bullet => {
        bullet.x += bullet.dx * bullet.speed;
        bullet.y += bullet.dy * bullet.speed;

        // Remove bullets out of bounds
        return bullet.x >= 0 && bullet.x <= 800 && 
               bullet.y >= 0 && bullet.y <= 600;
    });

    // Update enemies (simple AI)
    gameState.enemies.forEach(enemy => {
        // Move toward nearest player
        const players = Object.values(gameState.players);
        if (players.length > 0) {
            const nearestPlayer = players[0];
            const dx = nearestPlayer.x - enemy.x;
            const dy = nearestPlayer.y - enemy.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            if (dist > 0) {
                enemy.x += (dx / dist) * enemy.speed;
                enemy.y += (dy / dist) * enemy.speed;
            }
        }
    });

    // Collision detection
    checkCollisions();
}

function checkCollisions() {
    // Bullet vs Enemy collision
    gameState.bullets = gameState.bullets.filter(bullet => {
        let hit = false;
        
        gameState.enemies = gameState.enemies.filter(enemy => {
            if (isColliding(bullet, enemy)) {
                enemy.health--;
                hit = true;
                
                // Increase player score
                if (gameState.players[bullet.playerId]) {
                    gameState.players[bullet.playerId].score += 10;
                }
                
                return enemy.health > 0;
            }
            return true;
        });
        
        return !hit;
    });

    // Player vs Enemy collision
    Object.values(gameState.players).forEach(player => {
        gameState.enemies.forEach(enemy => {
            if (isColliding(player, enemy)) {
                player.health -= 1;
                
                if (player.health <= 0) {
                    player.health = 100; // Respawn
                    player.x = 400;
                    player.y = 300;
                }
            }
        });
    });
}

function isColliding(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
}

server.listen(PORT, () => {
    console.log(`Game server running at http://localhost:${PORT}`);
});