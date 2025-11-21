#!/usr/bin/env node

const { SerialPort, ReadlineParser } = require("serialport");
const express = require("express");
const http = require("http");
const WebSocket = require("ws");

// ---------------------------
// COMMAND LINE ARGUMENTS
// ---------------------------
//
// Usage:
//   node monitor-arduino.js --serial=/dev/ttyUSB0 --baud=9600 --http=8000
//

const args = require("minimist")(process.argv.slice(2), {
  string: ["serial", "baud", "http"],
});

const PORT_NAME = args.serial;
const BAUD = parseInt(args.baud, 10);
const HTTP_PORT = parseInt(args.http, 10);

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

  if (line === "JUMP") {
    broadcast({ type: "input", action: "jump" });
    return;
  }

  if (line.startsWith("S")) {
    const value = parseInt(line.substring(1), 10);
    if (!isNaN(value)) {
      broadcast({ type: "score", score: value });
    }
    return;
  }

  if (line.startsWith("D")) {
    const value = parseInt(line.substring(1), 10);
    if (!isNaN(value)) {
      broadcast({ type: "death", deaths: value });
    }
    return;
  }

  broadcast({ type: "unknown", raw: line });
});

// ---------------------------
// START SERVER
// ---------------------------
server.listen(HTTP_PORT, () => {
  console.log(`HTTP/WebSocket server running at http://localhost:${HTTP_PORT}`);
});
