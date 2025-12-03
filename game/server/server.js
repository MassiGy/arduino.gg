if (process.NODE_ENV != "production") {
  // en mode dev, charger les vars d'environnements 
  // depuis le fichier .env
  require("dotenv").config()
}


const minimist = require('minimist');
const express = require('express');
const { SerialPort, ReadlineParser } = require('serialport');
const WebSocket = require('ws');
// Import de la nouvelle fonction bufferGameEvents
const { initDB, bufferGameRun, bufferGameEvents } = require('./db/db');

// --- Lecture des arguments CLI ---j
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

  // Sauvegarde systématique de l'événement dans le buffer BDD
  // On considère que tout ce qui part au monitoring est un événement "officiel" du jeu
  bufferGameEvents(SENSOR_ID, event);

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

  // --- SAUT ---
  if (cleanLine.includes("JUMP")) {
    const jumpEvent = { type: "input", action: "jump", source: "arduino" };
    
    // Envoi au jeu
    wss.clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({ action: "jump" }));
      }
    });

    // Envoi au monitoring (+ Sauvegarde BDD via sendMonitorEvent)
    sendMonitorEvent(jumpEvent);
  }

  // --- VITESSE (Nouveau) ---
  if (cleanLine.startsWith("V")) {
    const speedVal = parseInt(cleanLine.substring(1));
    
    if (!isNaN(speedVal)) {
        const speedEvent = { type: "speed", speed: speedVal, source: "arduino" };

        // Envoi au jeu (pour modifier la vitesse des obstacles)
        wss.clients.forEach(client => {
            if (client.readyState === WebSocket.OPEN) {
                client.send(JSON.stringify({ type: "speed", value: speedVal }));
            }
        });

        // Envoi au monitoring (+ Sauvegarde BDD via sendMonitorEvent)
        sendMonitorEvent(speedEvent);
    }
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
    // Événement système : fin de session
    bufferGameEvents(SENSOR_ID, { type: "system", event: "client_disconnected" });
    currentSessionScore = 0;
  });

  ws.on("message", msg => {
    try {
      const data = JSON.parse(msg);

      // --- INPUT DU FRONTEND (Clavier/Touch) ---
      if (data.type === "input") {
        sendMonitorEvent({
          type: "input",
          action: data.action,
          source: "frontend"
        });
      }

      // --- SCORE ---
      if (data.type === "score") {
        
        // On sauvegarde le score comme un événement
        sendMonitorEvent({
          type: "score",
          score: data.score,
        });

        // Logique de Fin de partie / Session
        if (data.score === 0) {
          if (currentSessionScore >= MIN_SCORE_TO_SAVE) {
            // Sauvegarde de la "Run" globale
            bufferGameRun(SENSOR_ID, currentSessionScore, currentSessionDeaths);
            // Sauvegarde de l'événement de fin
            bufferGameEvents(SENSOR_ID, { type: "game_end", finalScore: currentSessionScore });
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
  // Log de connexion monitoring
  bufferGameEvents(SENSOR_ID, { type: "system", event: "monitor_connected" });

  ws.on("close", () => {
    console.log("Monitor server disconnected!");
  });
});