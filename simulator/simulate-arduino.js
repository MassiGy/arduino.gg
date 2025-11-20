const { SerialPort, ReadlineParser } = require("serialport");
const express = require("express");
const http = require("http");
const WebSocket = require("ws");

const PORT_NAME = "/dev/pts/2";
const BAUD = 9600;

// --- Serial port setup ---
const port = new SerialPort({
  path: PORT_NAME,
  baudRate: BAUD,
});

const parser = port.pipe(new ReadlineParser({ delimiter: "\n" }));

port.on("open", () => {
  console.log(`Arduino Simulator running on ${PORT_NAME}`);
  console.log("Sending JUMP every 2 seconds…");
});

// Send "JUMP" every 2 seconds
// setInterval(() => {
//   port.write("JUMP\n");
//   console.log("Sent: JUMP");
// }, 2000);

// --- Express server setup ---
const app = express();
const server = http.createServer(app);

// Serve HTML page
app.get("/", (req, res) => {
  res.sendFile(__dirname + "/index.html");
});

// --- WebSocket server ---
const wss = new WebSocket.Server({ server });

wss.on("connection", (ws) => {
  console.log("New WebSocket client connected");
});

// Broadcast function
function broadcast(data) {
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(data);
    }
  });
}

// Listen to serial data and broadcast
parser.on("data", (line) => {
  console.log("Received from serial:", line);
  broadcast(line.trim());
});

// Start HTTP server
const HTTP_PORT = 8000;
server.listen(HTTP_PORT, () => {
  console.log(`Server running at http://localhost:${HTTP_PORT}`);
});
