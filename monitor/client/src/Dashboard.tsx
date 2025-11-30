import { useEffect, useRef, useState } from "react";
import StatsCard from "./StatsCard";
import SerialFeed from "./SerialFeed";
import Charts from "./Charts";

// Define the shape of the messages coming from WebSocket
type WSData =
  | { type: "input"; action: "jump" }
  | { type: "score"; score: number }
  | { type: "death"; deaths: number };

export default function Dashboard() {
  const [score, setScore] = useState<number>(0);
  const [deaths, setDeaths] = useState<number>(0);
  const [lastJumpTime, setLastJumpTime] = useState<number | null>(null);
  const [connected, setConnected] = useState<boolean>(false);
  const [serialLog, setSerialLog] = useState<string[]>([]);

  // new history arrays for charts
  const [scoreHistory, setScoreHistory] = useState<number[]>([]);
  const [deathHistory, setDeathHistory] = useState<number[]>([]);

  // WebSocket reference
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const ws = new WebSocket("ws://localhost:8080");
    wsRef.current = ws;

    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);

    ws.onmessage = (msg) => {
      console.log(msg.data);
      const data: WSData = JSON.parse(msg.data);

      // raw log
      setSerialLog((log) => [...log.slice(-200), JSON.stringify(data)]);

      if ("action" in data && data.action.toLowerCase() === "jump") {
        setLastJumpTime(Date.now());
      }

      if ("type" in data) {
        if (data.type === "score") {
          setScore(data.score);
          setScoreHistory((h) => [...h.slice(-200), data.score]);
        }

        if (data.type === "death") {
          setDeaths(data.deaths);
          setDeathHistory((h) => [...h.slice(-200), data.deaths]);
        }
      }
    };

    return () => {
      ws.close();
    };
  }, []);

  return (
    <div className="dashboard-container">
      <h1>Arduino Monitor Dashboard</h1>

      <div className="status-bar">
        <span className={connected ? "indicator on" : "indicator off"}></span>
        {connected ? "Connected" : "Disconnected"}
      </div>

      {/* MOBILE-FRIENDLY GRID */}
      <div className="grid">
        <StatsCard title="Score" value={score} color="#00cfff" />
        <StatsCard title="Deaths" value={deaths} color="#ff3b30" />
        <StatsCard
          title="Last Jump"
          value={
            lastJumpTime
              ? new Date(lastJumpTime).toLocaleTimeString()
              : "No jumps yet"
          }
          color="#ffc400"
        />
      </div>

      <Charts scoreHistory={scoreHistory} deathHistory={deathHistory} />

      <SerialFeed log={serialLog} />
    </div>
  );
}
