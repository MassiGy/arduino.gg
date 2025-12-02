const WebSocket = require('ws');
const minimist = require('minimist');

// ------- CLI ARGUMENTS -------
// Example:
// node monitor-arduino.js --remote=wss://remote.example.com --port=8080

const args = minimist(process.argv.slice(2));

const REMOTE_WS_URL = args.remote || "ws://localhost:3001";
const LOCAL_PORT = args.wsPort || 8080;

console.log("Remote WebSocket URL:", REMOTE_WS_URL);
console.log("Local server port:", LOCAL_PORT);

// ------- CONNECT TO REMOTE SERVER -------
const remoteSocket = new WebSocket(REMOTE_WS_URL);

remoteSocket.on('open', () => {
  console.log("Connected to remote WebSocket server:", REMOTE_WS_URL);
});

remoteSocket.on('error', (err) => {
  console.error("Remote WS error:", err);
});

// ------- CREATE LOCAL SERVER -------
const localWSS = new WebSocket.Server({ port: LOCAL_PORT }, () => {
  console.log(`Local WebSocket server running on ws://localhost:${LOCAL_PORT}`);
});

let clients = [];

// Handle clients connecting to local proxy
localWSS.on('connection', (socket) => {
  console.log("Client connected");
  clients.push(socket);

  socket.on('close', () => {
    console.log("Client disconnected");
    clients = clients.filter(s => s !== socket);
  });
});

// ------- FORWARD REMOTE → LOCAL CLIENTS -------
remoteSocket.on('message', (msg) => {

  const text = msg.toString();   // convert Buffer → UTF-8 string
  console.log("Received from remote:", text);

  clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(text);     // send text, not binary
    }
  });
});
