import { useEffect, useRef, useState } from "react";

type Obstacle = {
  x: number;
  y: number;
  width: number;
  height: number;
  counted: boolean;
};

type Player = {
  x: number;
  y: number;
  width: number;
  height: number;
  vy: number;
  gravity: number;
  jumpPower: number;
  grounded: boolean;
};

export default function Game() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const animationFrameRef = useRef<number | null>(null);


  const [score, setScore] = useState(0);
  const [deathCount, setDeathCount] = useState(0);
  const [alive, setAlive] = useState(true);

  const player = useRef<Player>({
    x: 80,
    y: 0,
    width: 40,
    height: 40,
    vy: 0,
    gravity: 0.4,
    jumpPower: -12,
    grounded: false,
  });

  const groundHeight = 80;
  const obstacles = useRef<Obstacle[]>([]);
  const gameSpeed = 6;

  // ------- JUMP -------
  function jump() {
    if (player.current.grounded) {
      player.current.vy = player.current.jumpPower;
      player.current.grounded = false;
    }
  }

  // ------- WEBSOCKET -------
  useEffect(() => {
    const ws = new WebSocket("ws://localhost:3000");
    wsRef.current = ws;

    ws.onmessage = (msg) => {
      try {
        const data = JSON.parse(msg.data);
        if (String(data.action).toLowerCase() === "jump") jump();
      } catch (e) {
        console.error("Invalid WS message", e);
      }
    };

    return () => ws.close();
  }, []);

  function sendToServer(data: any) {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(data));
    }
  }

  // ------- SPAWN OBSTACLES -------
  useEffect(() => {
    const interval = setInterval(() => {
      if (alive) {
        const height = 40 + Math.random() * 30;
        obstacles.current.push({
          x: 850,
          y: 400 - groundHeight - height,
          width: 30,
          height,
          counted: false,
        });
      }
    }, 1500);

    return () => clearInterval(interval);
  }, [alive]);

  // ------- GAME LOOP -------
  useEffect(() => {
    const canvas = canvasRef.current!;
    if (!canvas) return;

    const ctx = canvas.getContext("2d")!;
    if (!ctx) return;

    canvas.width = 800;
    canvas.height = 400;

    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Ground
      ctx.fillStyle = "#444";
      ctx.fillRect(0, canvas.height - groundHeight, canvas.width, groundHeight);

      // Player
      const P = player.current;
      ctx.fillStyle = "#00DBFF";
      ctx.fillRect(P.x, P.y, P.width, P.height);

      // Obstacles
      ctx.fillStyle = "#FF4444";
      for (let o of obstacles.current) {
        ctx.fillRect(o.x, o.y, o.width, o.height);
      }
    }

    function update() {
      if (!alive) {
        draw(); // final frame
        return; // ← STOP THE LOOP HERE
      }

      const P = player.current;

      // Physics
      P.vy += P.gravity;
      P.y += P.vy;

      if (P.y + P.height >= canvas.height - groundHeight) {
        P.y = canvas.height - groundHeight - P.height;
        P.vy = 0;
        P.grounded = true;
      }

      // Move obstacles and scoring
      obstacles.current = obstacles.current
        .map((o) => {
          const newO = { ...o, x: o.x - gameSpeed };

          if (!newO.counted && newO.x + newO.width < P.x) {
            newO.counted = true;
            setScore((s) => {
              const next = s + 1;
              sendToServer({ type: "score", score: next });
              return next;
            });
          }

          return newO;
        })
        .filter((o) => o.x + o.width > 0);

      // Collision detection
      for (let o of obstacles.current) {
        if (
          P.x < o.x + o.width &&
          P.x + P.width > o.x &&
          P.y < o.y + o.height &&
          P.y + P.height > o.y
        ) {
          setAlive(false);
          setDeathCount((d) => {
            const next = d + 1;
            sendToServer({ type: "death", deaths: next });
            return next;
          });
        }
      }

      draw();
      animationFrameRef.current = requestAnimationFrame(update);
    }

    animationFrameRef.current = requestAnimationFrame(update);

    return () => {
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [alive]);


// ------- RESTART -------
  function restart() {
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
    }

    player.current.y = 0;
    player.current.vy = 0;
    player.current.grounded = false;

    obstacles.current = [];
    
    setScore(0); 
    
    sendToServer({ type: "score", score: 0 }); 

    setAlive(true);
  }


  // ------- INPUT EVENTS -------
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        jump();
        sendToServer({
          type: "input",
          action: "jump"
        })
      }
    };
    document.addEventListener("keydown", handleKey);

    return () => document.removeEventListener("keydown", handleKey);
  }, []);

  return (
    <div id="game-container" style={{ position: "relative" }}>
      <canvas
        id="gameCanvas"
        ref={canvasRef}
        onTouchStart={jump}
        style={{ width: "100%", height: "100%" }}
      />

      <div id="score">
        Score: {score}<br/>
        Deaths: {deathCount}
      </div>

      {!alive && (
        <div id="game-over">
          <p>Game Over</p>
          <button id="restart-btn" onClick={restart}>
            Restart
          </button>
        </div>
      )}
    </div>
  );
}
