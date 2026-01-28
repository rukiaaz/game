const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const healthDisplay = document.getElementById('health');
const scoreDisplay = document.getElementById('score');
const enemiesDisplay = document.getElementById('enemies');
const playerCountDisplay = document.getElementById('playerCount');
const playersDiv = document.getElementById('players');
const connectionStatus = document.getElementById('connectionStatus');
const gameUrl = document.getElementById('gameUrl');

// Game state
let gameState = {
    players: {},
    bullets: [],
    enemies: [],
    score: 0,
    gameStarted: false
};

let playerId = null;
let socket = null;
let mouse = { x: 0, y: 0 };

// Connect to server
function connectToServer() {
    socket = io();
    
    socket.on('connect', () => {
        playerId = socket.id;
        connectionStatus.textContent = 'Connected';
        connectionStatus.className = 'connected';
        gameUrl.textContent = window.location.href;
        console.log('Connected to server, player ID:', playerId);
    });
    
    socket.on('gameState', (state) => {
        gameState = state;
        render();
    });
    
    socket.on('gameUpdate', (state) => {
        gameState = state;
        updateDisplay();
        render();
    });
    
    socket.on('playerDisconnected', (id) => {
        console.log('Player disconnected:', id);
    });
    
    socket.on('disconnect', () => {
        connectionStatus.textContent = 'Disconnected';
        connectionStatus.className = 'disconnected';
        console.log('Disconnected from server');
    });
}

// Handle keyboard input
const keys = {};
window.addEventListener('keydown', (e) => {
    keys[e.key] = true;
    socket.emit('keyDown', e.key);
});

window.addEventListener('keyup', (e) => {
    keys[e.key] = false;
    socket.emit('keyUp', e.key);
});

// Handle mouse for shooting
canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
});

canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    const player = gameState.players[playerId];
    if (!player) return;
    
    // Calculate direction
    const dx = mouseX - player.x;
    const dy = mouseY - player.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    
    if (dist > 0) {
        socket.emit('shoot', {
            x: player.x + player.width / 2,
            y: player.y + player.height / 2,
            dx: dx / dist,
            dy: dy / dist
        });
    }
});

// Also allow shooting with spacebar
window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
        const player = gameState.players[playerId];
        if (!player) return;
        
        // Shoot toward mouse
        const dx = mouse.x - player.x;
        const dy = mouse.y - player.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist > 0) {
            socket.emit('shoot', {
                x: player.x + player.width / 2,
                y: player.y + player.height / 2,
                dx: dx / dist,
                dy: dy / dist
            });
        }
        e.preventDefault();
    }
});

// Update display
function updateDisplay() {
    const player = gameState.players[playerId];
    
    if (player) {
        healthDisplay.textContent = player.health;
        scoreDisplay.textContent = player.score;
    }
    
    enemiesDisplay.textContent = gameState.enemies.length;
    playerCountDisplay.textContent = Object.keys(gameState.players).length;
    
    // Update player list
    playersDiv.innerHTML = '';
    Object.values(gameState.players).forEach(p => {
        const playerDiv = document.createElement('div');
        playerDiv.className = 'player-item';
        
        const colorDiv = document.createElement('div');
        colorDiv.className = 'player-color';
        colorDiv.style.backgroundColor = p.color;
        
        const nameSpan = document.createElement('span');
        nameSpan.textContent = p.id === playerId ? 'You' : 'Player';
        nameSpan.style.color = p.id === playerId ? '#00ff88' : '#ffffff';
        nameSpan.style.marginLeft = '5px';
        
        const scoreSpan = document.createElement('span');
        scoreSpan.textContent = ` (${p.score})`;
        scoreSpan.style.color = '#00ccff';
        
        playerDiv.appendChild(colorDiv);
        playerDiv.appendChild(nameSpan);
        playerDiv.appendChild(scoreSpan);
        playersDiv.appendChild(playerDiv);
    });
}

// Render game
function render() {
    // Clear canvas
    ctx.fillStyle = '#0f3460';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw grid background
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x < canvas.width; x += 50) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += 50) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }
    
    // Draw enemies
    gameState.enemies.forEach(enemy => {
        // Enemy body
        ctx.fillStyle = enemy.color;
        ctx.fillRect(enemy.x, enemy.y, enemy.width, enemy.height);
        
        // Enemy eyes
        ctx.fillStyle = 'white';
        ctx.fillRect(enemy.x + 10, enemy.y + 10, 8, 8);
        ctx.fillRect(enemy.x + 22, enemy.y + 10, 8, 8);
        
        // Enemy health bar
        ctx.fillStyle = 'red';
        ctx.fillRect(enemy.x, enemy.y - 10, enemy.width, 5);
        ctx.fillStyle = 'green';
        ctx.fillRect(enemy.x, enemy.y - 10, enemy.width * (enemy.health / 3), 5);
    });
    
    // Draw players
    Object.values(gameState.players).forEach(player => {
        // Player body
        ctx.fillStyle = player.color;
        ctx.fillRect(player.x, player.y, player.width, player.height);
        
        // Player face (always faces mouse for current player)
        if (player.id === playerId) {
            ctx.fillStyle = 'white';
            // Draw a triangle pointing toward mouse
            const centerX = player.x + player.width / 2;
            const centerY = player.y + player.height / 2;
            
            ctx.save();
            ctx.translate(centerX, centerY);
            
            // Calculate angle to mouse
            const angle = Math.atan2(mouse.y - centerY, mouse.x - centerX);
            ctx.rotate(angle);
            
            // Draw triangle
            ctx.beginPath();
            ctx.moveTo(15, 0);
            ctx.lineTo(-10, -10);
            ctx.lineTo(-10, 10);
            ctx.closePath();
            ctx.fill();
            
            ctx.restore();
        }
        
        // Player name
        ctx.fillStyle = 'white';
        ctx.font = '12px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(
            player.id === playerId ? 'YOU' : 'PLAYER',
            player.x + player.width / 2,
            player.y - 5
        );
        
        // Player health bar
        ctx.fillStyle = 'red';
        ctx.fillRect(player.x, player.y - 15, player.width, 5);
        ctx.fillStyle = 'green';
        ctx.fillRect(player.x, player.y - 15, player.width * (player.health / 100), 5);
    });
    
    // Draw bullets
    gameState.bullets.forEach(bullet => {
        ctx.fillStyle = bullet.color;
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, bullet.width / 2, 0, Math.PI * 2);
        ctx.fill();
        
        // Add glow effect
        ctx.shadowColor = 'yellow';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, bullet.width / 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
    });
    
    // Draw crosshair at mouse position
    ctx.strokeStyle = 'rgba(255, 255, 0, 0.8)';
    ctx.lineWidth = 1;
    
    // Crosshair lines
    ctx.beginPath();
    ctx.moveTo(mouse.x - 10, mouse.y);
    ctx.lineTo(mouse.x - 3, mouse.y);
    ctx.moveTo(mouse.x + 3, mouse.y);
    ctx.lineTo(mouse.x + 10, mouse.y);
    ctx.moveTo(mouse.x, mouse.y - 10);
    ctx.lineTo(mouse.x, mouse.y - 3);
    ctx.moveTo(mouse.x, mouse.y + 3);
    ctx.lineTo(mouse.x, mouse.y + 10);
    ctx.stroke();
    
    // Crosshair circle
    ctx.beginPath();
    ctx.arc(mouse.x, mouse.y, 15, 0, Math.PI * 2);
    ctx.stroke();
}

// Game loop
function gameLoop() {
    render();
    requestAnimationFrame(gameLoop);
}

// Initialize game
function init() {
    connectToServer();
    gameLoop();
    
    // Start animation
    requestAnimationFrame(gameLoop);
}

// Start the game
window.onload = init;