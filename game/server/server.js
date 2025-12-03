if (process.NODE_ENV != "production") {
  // en mode dev, charger les vars d'environnements 
  // depuis le fichier .env
  require("dotenv").config()
}


const minimist = require('minimist');
const express = require('express');
const { SerialPort, ReadlineParser } = require('serialport');
const WebSocket = require('ws');
const { initDB, bufferGameRun } = require('./db/db');

// --- Lecture des arguments CLI ---
const argv = minimist(process.argv.slice(2), {
  default: {
    gameWsPort: 3000,
    monitorsWsPort: 3001,
    sensorId: "ttyACM0",
    baud: 9600,
    minScore: 2
  }
});

// --- Configuration CLI ---
const HTTP_PORT = argv.gameWsPort;
const MONITOR_PORT = argv.monitorsWsPort;
const SENSOR_ID = argv.sensorId;
const MIN_SCORE_TO_SAVE = argv.minScore;
const BAUD_RATE = argv.baud;

console.log("Configuration utilisée :", {
  HTTP_PORT,
  MONITOR_PORT,
  SENSOR_ID,
  BAUD_RATE,
  MIN_SCORE_TO_SAVE
});

// --- Variables de Session ---
let currentSessionScore = 0;
let currentSessionDeaths = 0;

// Initialisation BDD
initDB();

const app = express();

// --- Serveur HTTP ---
const server = app.listen(HTTP_PORT, () => {
  console.log(`Serveur HTTP + WebSocket Jeu sur http://localhost:${HTTP_PORT}`);
});

// --- Serveur WebSocket (JEU) ---
const wss = new WebSocket.Server({ server });

// --- Serveur WebSocket (MONITORING) ---
const monitoringWSS = new WebSocket.Server({ port: MONITOR_PORT }, () => {
  console.log(`Serveur WebSocket Monitoring sur ws://localhost:${MONITOR_PORT}`);
});

// Fonction utilitaire pour envoyer des événements au monitoring
function sendMonitorEvent(event) {
  const payload = JSON.stringify(event);

  monitoringWSS.clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  });
}

// --- Configuration Port Série ---
const arduinoPort = new SerialPort({
  path: `/dev/${SENSOR_ID}`,
  baudRate: BAUD_RATE,
  autoOpen: true
}, err => {
  
  if (err) {
    // On n'affiche l'erreur que si elle existe vraiment
    console.log("Erreur critique lors de l'ouverture du port : ", err.message);
  } else {
    // Sinon, on confirme que c'est bon
    console.log(`Port série /dev/${SENSOR_ID} ouvert avec succès !`);
  }
});

const parser = arduinoPort.pipe(new ReadlineParser());

// --- Réception Données Arduino ---
parser.on("data", line => {
  const cleanLine = line.trim();

  if (cleanLine.includes("JUMP")) {
    // Envoi au jeu
    wss.clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({ action: "jump" }));
      }
    });

    sendMonitorEvent({ type: "input", action: "jump" });
  }
});

// --- Envoi Arduino ---
function sendToArduino(message) {
  const msg = message + "\n";

  if (arduinoPort.isOpen) {
    arduinoPort.write(msg, err => {
      if (err) console.error("Erreur écriture Arduino :", err);
    });
  }
}

// --- WebSocket JEU ---
wss.on("connection", ws => {
  console.log("Client connecté au serveur JEU");

  ws.on("close", () => {
    currentSessionScore = 0;
  });

  ws.on("message", msg => {
    try {
      const data = JSON.parse(msg);

      if (data.type === "input") {
        sendMonitorEvent({
          type: "input",
          action: data.action,
        });
      }

      // --- SCORE ---
      if (data.type === "score") {

        sendMonitorEvent({
          type: "score",
          score: data.score,
        });

        // Fin de partie
        if (data.score === 0) {
          if (currentSessionScore >= MIN_SCORE_TO_SAVE) {
            bufferGameRun(SENSOR_ID, currentSessionScore, currentSessionDeaths);
          }

          currentSessionScore = 0;
          currentSessionDeaths = 0;

        } else {
          currentSessionScore = data.score;
        }

        sendToArduino(`S${data.score}`);
      }

      // --- DEATHS ---
      if (data.type === "death") {
        currentSessionDeaths = data.deaths;

        sendMonitorEvent({
          type: "death",
          deaths: data.deaths,
        });

        sendToArduino(`D${data.deaths}`);
      }

    } catch (e) {
      console.error("Erreur WS :", e);
    }
  });
});


monitoringWSS.on("connection", ws => {
  console.log("Monitor server connected!");

  ws.on("close", () => {
    console.log("Monitor server disconnected!");
  });
});
