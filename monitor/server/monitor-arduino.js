const { SerialPort, ReadlineParser } = require("serialport");
const express = require("express");
const http = require("http");
const WebSocket = require("ws");

const PORT_NAME = "/dev/pts/3";
const BAUD = 9600;

// ---------------------------
// SERIAL PORT SETUP
// ---------------------------
const port = new SerialPort({
  path: PORT_NAME,
  baudRate: BAUD,
});

const parser = port.pipe(new ReadlineParser({ delimiter: "\n" }));

port.on("open", () => {
  console.log(`Listening to Arduino on ${PORT_NAME} at ${BAUD} baud`);
});

// ---------------------------
// WEBSERVER + WEBSOCKET
// ---------------------------
const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

wss.on("connection", (ws) => {
  console.log("WebSocket client connected");
});

// broadcast helper
function broadcast(obj) {
  const msg = JSON.stringify(obj);
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(msg);
    }
  });
}

// ---------------------------
// PARSE SERIAL AND FORWARD
// ---------------------------
parser.on("data", (raw) => {
  const line = raw.trim();
  console.log("Serial:", line);

  // --- JUMP ---
  if (line === "JUMP") {
    broadcast({ type: "input", action: "jump" });
    return;
  }

  // --- SCORE ---
  if (line.startsWith("S")) {
    const value = parseInt(line.substring(1), 10);
    if (!isNaN(value)) {
      broadcast({ type: "score", score: value });
    }
    return;
  }

  // --- DEATHS ---
  if (line.startsWith("D")) {
    const value = parseInt(line.substring(1), 10);
    if (!isNaN(value)) {
      broadcast({ type: "death", deaths: value });
    }
    return;
  }

  // Optional: forward unknown messages too
  broadcast({ type: "unknown", raw: line });
});

// ---------------------------
// START HTTP SERVER
// ---------------------------
const HTTP_PORT = 8000;
server.listen(HTTP_PORT, () => {
  console.log(`HTTP/WebSocket server running at http://localhost:${HTTP_PORT}`);
});
