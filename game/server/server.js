require('dotenv').config({ path: '../../.env' });

const express = require('express');
const { SerialPort, ReadlineParser } = require('serialport');
const WebSocket = require('ws');
const { initDB, bufferGameRun } = require('./db/db');

const app = express();
const port = 3000;

// --- Configuration Constants ---
const SENSOR_ID = "ttyACM0"; // Identifiant du capteur pour la traçabilité BDD
const MIN_SCORE_TO_SAVE = 2; // Score minimum pour enregistrer une partie

// --- Session Variables ---
let currentSessionScore = 0;
let currentSessionDeaths = 0;

// Initialisation de la base de données au démarrage
initDB();

// --- HTTP Server ---
const server = app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});

// --- WebSocket Server ---
const wss = new WebSocket.Server({ server });

// --- Serial Port Configuration (Repeater Architecture) ---

// 1. Port Physique (Hardware) - Connexion directe Arduino
const arduinoPort = new SerialPort({
  path: "/dev/ttyACM0",
  baudRate: 9600,
  autoOpen: true
});

// 2. Port Virtuel (Bridge) - Pour le monitoring
const bridgePort = new SerialPort({
  path: "/dev/ttyBRIDGE",
  baudRate: 9600,
  autoOpen: true
});

const parser = arduinoPort.pipe(new ReadlineParser());

// --- Serial Data Reception (Arduino -> Server) ---
parser.on("data", line => {
  const cleanLine = line.trim();
  
  // Traitement pour le jeu : détection du saut
  // Utilisation de includes() pour gérer la fragmentation potentielle des données
  if (cleanLine.includes("JUMP")) {
    wss.clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({ action: "jump" }));
      }
    });
  }

  // Duplication du trafic vers le port virtuel pour le moniteur
  if (bridgePort.isOpen) {
    bridgePort.write(cleanLine + "\n");
  }
});

// --- Serial Data Transmission (Server -> Arduino) ---
function sendToArduino(message) {
  const msg = message + "\n";
  
  // Envoi au matériel réel (affichage score/morts)
  if (arduinoPort.isOpen) {
    arduinoPort.write(msg, err => {
      if (err) console.error("Arduino Write Error:", err);
    });
  }
  
  // Copie vers le moniteur via le pont virtuel
  if (bridgePort.isOpen) {
    bridgePort.write(msg, err => {
      if (err) console.error("Bridge Write Error:", err);
    });
  }
}

// --- WebSocket Management ---
wss.on("connection", ws => {
  console.log("Client connected");

  // Réinitialisation de la session en cas de déconnexion du client
  ws.on("close", () => {
    currentSessionScore = 0;
  });

  ws.on("message", msg => {
    try {
      const data = JSON.parse(msg);

      // Gestion des inputs clavier/touch
      if(data.type == "input") {
        sendToArduino(String(data.action).toUpperCase());
      }

      // Gestion du Score
      if (data.type === "score") {
        // Détection de fin de partie (Signal Restart reçu : score 0)
        if (data.score === 0) {
            // Sauvegarde en BDD si le score précédent était significatif
            if (currentSessionScore >= MIN_SCORE_TO_SAVE) {
                console.log(`End of session. Score: ${currentSessionScore}. Saving to DB.`);
                bufferGameRun(SENSOR_ID, currentSessionScore, currentSessionDeaths);
            }
            // Reset des compteurs pour la nouvelle partie
            currentSessionScore = 0;
            currentSessionDeaths = 0; 
        } else {
            // Mise à jour du score courant
            currentSessionScore = data.score;
        }

        sendToArduino(`S${data.score}`);
      }

      // Gestion des Morts
      if (data.type === "death") {
        currentSessionDeaths = data.deaths;
        sendToArduino(`D${data.deaths}`);
      }

    } catch (e) {
      console.error("Invalid message:", e);
    }
  });
});