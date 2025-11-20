const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// INTERNAL resolution (kept fixed for consistency)
canvas.width = 800;
canvas.height = 400;


// ------- GAME VARIABLES -------
let player = {
    x: 80,
    y: 0,
    width: 40,
    height: 40,
    vy: 0,
    gravity: 0.6,
    jumpPower: -12,
    grounded: false
};

let groundHeight = 80;
let obstacles = [];
let gameSpeed = 6;
let score = 0;
let deathCount = 0;
let alive = true;


// UI elements
const scoreDisplay = document.getElementById("score");
const gameOverUI = document.getElementById("game-over");
const restartBtn = document.getElementById("restart-btn");

// ------- JUMP FUNCTION -------
function jump() {
    if (player.grounded) {
        player.vy = player.jumpPower;
        player.grounded = false;
    }
}

// ------- WEB SOCKET  -------
const ws = new WebSocket("ws://" + window.location.host);

ws.onmessage = msg => {
    const data = JSON.parse(msg.data);
    if (data.action === "jump") {
        jump();
    }
};

// Send events TO the server
function sendToServer(data) {
    if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(data));
    }
}



// ------- OBSTACLE GENERATION -------
function spawnObstacle() {
    let height = 40 + Math.random() * 30;
    obstacles.push({
        x: canvas.width + 50,
        y: canvas.height - groundHeight - height,
        width: 30,
        height: height,
        counted: false
    });
}

setInterval(() => {
    if (alive) spawnObstacle();
}, 1500);

// ------- GAME LOOP -------
function update() {
    if (!alive) return;

    // --- Player Physics ---
    player.vy += player.gravity;
    player.y += player.vy;

    if (player.y + player.height >= canvas.height - groundHeight) {
        player.y = canvas.height - groundHeight - player.height;
        player.vy = 0;
        player.grounded = true;
    }

    // --- Obstacles ---
    obstacles.forEach(o => {
        o.x -= gameSpeed;

        // If the obstacle passed the player and was not counted yet:
        if (!o.counted && o.x + o.width < player.x) {
            o.counted = true;
            score += 1;

            // Send updated score to backend
            sendToServer({
                type: "score",
                score: Math.floor(score)
            });
        }
    });

    // Remove off-screen obstacles
    obstacles = obstacles.filter(o => o.x + o.width > 0);

    // --- Collision Detection ---
    for (let o of obstacles) {
        if (
            player.x < o.x + o.width &&
            player.x + player.width > o.x &&
            player.y < o.y + o.height &&
            player.y + player.height > o.y
        ) {
            // GAME OVER
            alive = false;
            deathCount++;

            gameOverUI.classList.remove("hidden");


            // Send death count to backend
            sendToServer({
                type: "death",
                deaths: deathCount
            });
        }
    }

    scoreDisplay.innerText = Math.floor(score);

    draw();
    requestAnimationFrame(update);
}

// ------- DRAW FUNCTION -------
function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // --- Ground ---
    ctx.fillStyle = "#444";
    ctx.fillRect(0, canvas.height - groundHeight, canvas.width, groundHeight);

    // --- Player ---
    ctx.fillStyle = "#00DBFF"; // cyan
    ctx.fillRect(player.x, player.y, player.width, player.height);

    // --- Obstacles ---
    ctx.fillStyle = "#FF4444";
    obstacles.forEach(o => {
        ctx.fillRect(o.x, o.y, o.width, o.height);
    });
}

// ------- RESTART LOGIC -------
restartBtn.addEventListener("click", () => {
    // Reset everything
    player.y = 0;
    player.vy = 0;
    player.grounded = false;

    obstacles = [];
    score = 0;
    alive = true;

    gameOverUI.classList.add("hidden");

    update();
});

// ---- KEYBOARD JUMP (SPACE BAR) ----
document.addEventListener("keydown", (e) => {
    if (e.code === "Space") {
        e.preventDefault();   // prevents page scrolling
        jump();
    }
});

// ---- MOBILE TAP-TO-JUMP ----
canvas.addEventListener("touchstart", () => {
    jump();
});



// Start game
update();

