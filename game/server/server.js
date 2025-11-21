const express = require('express');
const { SerialPort, ReadlineParser } = require('serialport');
const WebSocket = require('ws');

const app = express();
const port = 3000;


// ---- Express Serve Static Files ----
const server = app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});

// ---- WebSocket Server ----
const wss = new WebSocket.Server({ server });
wss.on("connection", ws => {
  console.log("Client connected");

  ws.on("message", msg => {
    try {
      const data = JSON.parse(msg);

      if(data.type == "input") {
        console.log("User  input: ", data.action);
        sendToArduino(String(data.action).toUpperCase())
      }

      if (data.type === "score") {
        console.log("Score update:", data.score);

        // send to Arduino
        sendToArduino(`S${data.score}`);
      }

      if (data.type === "death") {
        console.log("Death update:", data.deaths);

        // send to Arduino
        sendToArduino(`D${data.deaths}`);
      }
    } catch (e) {
      console.error("Invalid message", e);
    }
  });
});


// ---- SerialPort Setup ----
const arduinoPort = new SerialPort({
  path: "/dev/pts/4", // or "/dev/ttyACM0"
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

// --- Utility Functions ---
function sendToArduino(message) {
  if (arduinoPort.isOpen) {
    arduinoPort.write(message + "\n", err => {
      if (err) return console.error("Serial write error:", err);
    });
  }
}

