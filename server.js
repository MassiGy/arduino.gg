const express = require('express');
const { SerialPort, ReadlineParser } = require('serialport');
const WebSocket = require('ws');

const app = express();
const port = 3000;

// ---- Express Serve Static Files ----
app.use(express.static("public"));

const server = app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});

// ---- WebSocket Server ----
const wss = new WebSocket.Server({ server });
wss.on("connection", ws => {
  console.log("Client connected");
});

// ---- SerialPort Setup (adjust COM port!) ----
const arduinoPort = new SerialPort({
  path: "/dev/pts/3", // or "/dev/ttyACM0"
  baudRate: 9600,
});

const parser = arduinoPort.pipe(new ReadlineParser());

// When Arduino sends a line:
parser.on("data", line => {
  console.log("Serial:", line);

  if (line.trim() === "JUMP") {
    // broadcast jump to all browsers
    wss.clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({ action: "jump" }));
      }
    });
  }
});

