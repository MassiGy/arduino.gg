// Chargement de la configuration sécurisée (.env)
require('dotenv').config({ path: '../../.env' });

const express = require('express');
const { SerialPort, ReadlineParser } = require('serialport');
const WebSocket = require('ws');
// Import du module de base de données
const { initDB, bufferGameRun } = require('./db/db');

const app = express();
const port = 3000;

// --- Configuration Métier ---
const SENSOR_ID = "ttyACM0"; // Identifiant du capteur pour la BDD
const MIN_SCORE_TO_SAVE = 2; // Seuil pour éviter le spam en BDD

// --- Variables de Session ---
let currentSessionScore = 0;
let currentSessionDeaths = 0;

// Initialisation BDD au démarrage
initDB();

// --- Serveur HTTP ---
const server = app.listen(port, () => {
  console.log(`Serveur démarré sur http://localhost:${port}`);
});

// --- Serveur WebSocket ---
const wss = new WebSocket.Server({ server });

// --- Configuration Ports Série (Architecture Répéteur) ---

// 1. Le Vrai Port (Pour le Jeu)
// Connexion directe au matériel pour zéro latence
const arduinoPort = new SerialPort({
  path: "/dev/ttyACM0",
  baudRate: 9600,
  autoOpen: true
});

// 2. Le Pont Virtuel (Pour le Moniteur)
// Copie du trafic pour les graphiques
const bridgePort = new SerialPort({
  path: "/dev/ttyBRIDGE",
  baudRate: 9600,
  autoOpen: true
});

const parser = arduinoPort.pipe(new ReadlineParser());

// --- Réception Données (Arduino -> PC) ---
parser.on("data", line => {
  const cleanLine = line.trim();
  
  // 1. Traitement Jeu (Détection du saut)
  if (cleanLine.includes("JUMP")) {
    wss.clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({ action: "jump" }));
      }
    });
  }

  // 2. Copie vers Moniteur (Miroir)
  if (bridgePort.isOpen) {
    bridgePort.write(cleanLine + "\n");
  }
});

// --- Émission Données (PC -> Arduino) ---
function sendToArduino(message) {
  const msg = message + "\n";
  
  // Envoi au matériel réel (Affichage)
  if (arduinoPort.isOpen) {
    arduinoPort.write(msg, err => {
      if (err) console.error("Erreur écriture Arduino :", err);
    });
  }
  
  // Envoi au pont virtuel (Logs Moniteur)
  if (bridgePort.isOpen) {
    bridgePort.write(msg, err => {
      if (err) console.error("Erreur écriture Bridge :", err);
    });
  }
}

// --- WebSocket & Logique BDD ---
wss.on("connection", ws => {
  console.log("Client connecté");

  ws.on("close", () => {
    currentSessionScore = 0;
  });

  ws.on("message", msg => {
    try {
      const data = JSON.parse(msg);

      if(data.type == "input") {
        sendToArduino(String(data.action).toUpperCase());
      }

      if (data.type === "score") {
        // Détection Fin de Partie (Signal Restart = 0)
        if (data.score === 0) {
            // Sauvegarde si le score précédent était pertinent
            if (currentSessionScore >= MIN_SCORE_TO_SAVE) {
                console.log(`Fin de session. Score: ${currentSessionScore}. Ajout au buffer.`);
                bufferGameRun(SENSOR_ID, currentSessionScore, currentSessionDeaths);
            }
            currentSessionScore = 0;
            currentSessionDeaths = 0; 
        } else {
            currentSessionScore = data.score;
        }

        sendToArduino(`S${data.score}`);
      }

      if (data.type === "death") {
        currentSessionDeaths = data.deaths;
        sendToArduino(`D${data.deaths}`);
      }

    } catch (e) {
      console.error("Erreur WS :", e);
    }
  });
});