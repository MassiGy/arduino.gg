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
  
  // AJOUT: Pour afficher la vitesse à l'écran
  const [displaySpeed, setDisplaySpeed] = useState(6);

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
  
  // MODIFICATION: On utilise une Ref pour la vitesse du jeu (Physique)
  // Cela permet de changer la valeur sans casser la boucle d'animation
  const gameSpeedRef = useRef(6);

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
        
        // Gestion du SAUT
        if (String(data.action).toLowerCase() === "jump") jump();

        // AJOUT: Gestion de la VITESSE
        if (data.type === "speed") {
            // On met à jour la physique immédiatement
            gameSpeedRef.current = data.value;
            // On met à jour l'affichage
            setDisplaySpeed(data.value);
        }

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
      // MODIFICATION: On utilise la vitesse dynamique (Ref)
      const currentSpeed = gameSpeedRef.current;

      obstacles.current = obstacles.current
        .map((o) => {
          const newO = { ...o, x: o.x - currentSpeed };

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
    sendToServer({ type: "score", score: 0 }); // Important pour l'arduino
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


      <div id="score" style={{ position: "absolute", top: "10px", right: "20px", fontSize: "24px", color: "white", textAlign: "right" }}
        <div>Score: {score}</div>
        <br/>
        <div>Deaths: {deathCount}</div>
        {/* AJOUT: Affichage de la vitesse */}
        <div style={{ fontSize: "16px", color: "#ddd" }}>Speed: {displaySpeed}</div>

      </div>

      {!alive && (
        <div id="game-over" style={{
            position: "absolute", 
            top: "50%", 
            left: "50%", 
            transform: "translate(-50%, -50%)", 
            textAlign: "center",
            background: "rgba(0,0,0,0.7)", 
            padding: "20px", 
            borderRadius: "10px", 
            color: "white"
        }}>
          <p style={{fontSize: "30px"}}>Game Over</p>
          <button id="restart-btn" onClick={restart} style={{padding: "10px 20px", fontSize: "18px", cursor: "pointer"}}>
            Restart
          </button>
        </div>
      )}
    </div>
  );
}