import { useEffect, useRef, useState } from "react";
import StatsCard from "./StatsCard";
import SerialFeed from "./SerialFeed";
import Charts from "./Charts";

export default function Dashboard() {
  const [score, setScore] = useState(0);
  const [deaths, setDeaths] = useState(0);
  const [lastJumpTime, setLastJumpTime] = useState(null);
  const [connected, setConnected] = useState(false);
  const [serialLog, setSerialLog] = useState([]);

  // new history arrays for charts
  const [scoreHistory, setScoreHistory] = useState([]);
  const [deathHistory, setDeathHistory] = useState([]);

  const wsRef = useRef(null);

  useEffect(() => {
    const ws = new WebSocket("ws://" + window.location.host);
    wsRef.current = ws;

    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);

    ws.onmessage = (msg) => {
      const data = JSON.parse(msg.data);

      // raw log
      setSerialLog((log) => [...log.slice(-200), JSON.stringify(data)]);

      if (data.action === "jump") {
        setLastJumpTime(Date.now());
      }

      if (data.type === "score") {
        setScore(data.score);
        setScoreHistory((h) => [...h.slice(-200), data.score]);
      }

      if (data.type === "death") {
        setDeaths(data.deaths);
        setDeathHistory((h) => [...h.slice(-200), data.deaths]);
      }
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
