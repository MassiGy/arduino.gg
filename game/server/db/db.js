if (process.NODE_ENV != "production") {
  // en mode dev, charger les vars d'environnements 
  // depuis le fichier .env
  require("dotenv").config()
}

const { Pool } = require('pg');

// --- Configuration de la Connexion BDD ---
const pool = new Pool({
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT,
  host: process.env.DB_HOST || 'localhost',
});

// --- Configuration des Buffers d'Ecriture ---
// Stockage temporaire des parties terminees
let runBuffer = [];
// Stockage temporaire des événements de jeu
let eventBuffer = [];

// Intervalle de temps entre chaque ecriture en base (10 secondes)
const FLUSH_INTERVAL = 10000;

// --- Initialisation de la Base de Donnees ---
async function initDB() {
  try {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // 1. Creation de la table 'game_runs'
      await client.query(`
        CREATE TABLE IF NOT EXISTS game_runs (
          id SERIAL PRIMARY KEY,
          sensor_id VARCHAR(50) NOT NULL, 
          final_score INTEGER NOT NULL,
          total_deaths INTEGER NOT NULL,
          played_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `);

      // 2. Creation de la table 'game_events'
      // Stocke le JSON de l'événement sous forme de texte
      await client.query(`
        CREATE TABLE IF NOT EXISTS game_events (
          id SERIAL PRIMARY KEY,
          sensor_id VARCHAR(50) NOT NULL,
          event_data TEXT NOT NULL,
          occurred_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `);

      await client.query('COMMIT');
      console.log("Connexion BDD etablie et schemas verifies.");
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("Erreur critique BDD :", err.message);
  }
}

// --- Fonction d'Ajout au Buffer (Parties) ---
function bufferGameRun(sensorId, score, deaths) {
  if (score > 0) {
    console.log(`Ajout au buffer 'Runs' : Capteur [${sensorId}] - Score ${score}`);
    
    runBuffer.push({
      sensorId: sensorId,
      score: score,
      deaths: deaths,
      date: new Date()
    });
  }
}

// --- Fonction d'Ajout au Buffer (Evenements) ---
// Convertit l'objet event en string JSON avant le stockage
function bufferGameEvents(sensorId, eventData) {
  // On s'assure que eventData est une chaine pour la colonne TEXT
  const eventString = typeof eventData === 'object' ? JSON.stringify(eventData) : eventData;

  // console.log(`Ajout au buffer 'Events' : Capteur [${sensorId}]`); // Decommenter pour debug verbeux

  eventBuffer.push({
    sensorId: sensorId,
    eventData: eventString,
    date: new Date()
  });
}

// --- Fonction de Vidage du Buffer (Flush) ---
// Executee periodiquement pour inserer les donnees en lot (Batch Insert)
async function flushBuffer() {
  // Si les deux buffers sont vides, on ne fait rien
  if (runBuffer.length === 0 && eventBuffer.length === 0) return;

  // Copie locale des buffers et reinitialisation immediate
  const currentBatchRuns = [...runBuffer];
  const currentBatchEvents = [...eventBuffer];
  
  runBuffer = [];
  eventBuffer = [];

  const totalOps = currentBatchRuns.length + currentBatchEvents.length;
  console.log(`Traitement du lot : sauvegarde de ${totalOps} entrées en base...`);

  const client = await pool.connect();
  try {
    // Debut de la transaction SQL
    await client.query('BEGIN');

    // 1. Insertion des Runs
    for (const run of currentBatchRuns) {
      await client.query(
        'INSERT INTO game_runs(sensor_id, final_score, total_deaths, played_at) VALUES($1, $2, $3, $4)',
        [run.sensorId, run.score, run.deaths, run.date]
      );
    }

    // 2. Insertion des Events
    for (const evt of currentBatchEvents) {
      await client.query(
        'INSERT INTO game_events(sensor_id, event_data, occurred_at) VALUES($1, $2, $3)',
        [evt.sensorId, evt.eventData, evt.date]
      );
    }

    // Validation de la transaction
    await client.query('COMMIT');
    console.log("Sauvegarde BDD reussie.");
  } catch (e) {
    // Annulation en cas d'erreur pour garantir l'integrite des donnees
    await client.query('ROLLBACK');
    console.error("Echec de la sauvegarde BDD :", e.message);
    
    // Optionnel : En cas d'échec critique, on pourrait remettre les items dans le buffer
    // pour retenter plus tard, mais attention aux boucles infinies d'erreurs.
  } finally {
    // Liberation du client du pool
    client.release();
  }
}

// Lancement du timer pour le vidage automatique du buffer
setInterval(flushBuffer, FLUSH_INTERVAL);

module.exports = { initDB, bufferGameRun, bufferGameEvents };