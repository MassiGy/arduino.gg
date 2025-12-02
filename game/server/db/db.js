const path = require('path');
// Chargement des variables d'environnement depuis la racine du projet
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });

const { Pool } = require('pg');

// --- Configuration de la Connexion BDD ---
// Utilisation des variables definies dans le fichier .env pour la securite
const pool = new Pool({
  user: process.env.DB_USER || "test",         
  password: process.env.DB_PASSWORD || "test" , 
  database: process.env.DB_NAME || "game_db",     
  port: process.env.DB_PORT || 5432, 
  host: process.env.DB_HOST || 'localhost',
});

// --- Configuration du Buffer d'Ecriture ---
// Stockage temporaire des parties terminees avant insertion en base
let writeBuffer = [];
// Intervalle de temps entre chaque ecriture en base (10 secondes)
const FLUSH_INTERVAL = 10000; 

// --- Initialisation de la Base de Donnees ---
async function initDB() {
  try {
    // Creation de la table 'game_runs' si elle n'existe pas
    // Inclut l'identifiant du capteur pour la tracabilite des donnees
    await pool.query(`
      CREATE TABLE IF NOT EXISTS game_runs (
        id SERIAL PRIMARY KEY,
        sensor_id VARCHAR(50) NOT NULL, 
        final_score INTEGER NOT NULL,
        total_deaths INTEGER NOT NULL,
        played_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log("Connexion BDD etablie et schema verifie.");
  } catch (err) {
    console.error("Erreur critique BDD :", err.message);
  }
}

// --- Fonction d'Ajout au Buffer ---
// Appelee par le serveur lorsqu'une partie se termine (Signal Restart)
function bufferGameRun(sensorId, score, deaths) {
  if (score > 0) {
    console.log(`Ajout au buffer de persistence : Capteur [${sensorId}] - Score ${score}`);
    
    // Ajout de l'entree dans la memoire tampon avec un timestamp generé par le serveur
    writeBuffer.push({ 
        sensorId: sensorId, 
        score: score, 
        deaths: deaths, 
        date: new Date() 
    });
  }
}

// --- Fonction de Vidage du Buffer (Flush) ---
// Executee periodiquement pour inserer les donnees en lot (Batch Insert)
async function flushBuffer() {
  // Si le buffer est vide, aucune action n'est requise
  if (writeBuffer.length === 0) return;

  // Copie locale du buffer et reinitialisation immediate pour ne pas bloquer les nouvelles entrees
  const currentBatch = [...writeBuffer];
  writeBuffer = [];

  console.log(`Traitement du lot : sauvegarde de ${currentBatch.length} entrées en base...`);

  const client = await pool.connect();
  try {
    // Debut de la transaction SQL
    await client.query('BEGIN');
    
    for (const run of currentBatch) {
      await client.query(
        'INSERT INTO game_runs(sensor_id, final_score, total_deaths, played_at) VALUES($1, $2, $3, $4)',
        [run.sensorId, run.score, run.deaths, run.date]
      );
    }
    
    // Validation de la transaction
    await client.query('COMMIT');
    console.log("Sauvegarde BDD reussie.");
  } catch (e) {
    // Annulation en cas d'erreur pour garantir l'integrite des donnees
    await client.query('ROLLBACK');
    console.error("Echec de la sauvegarde BDD :", e.message);
  } finally {
    // Liberation du client du pool
    client.release();
  }
}

// Lancement du timer pour le vidage automatique du buffer
setInterval(flushBuffer, FLUSH_INTERVAL);

module.exports = { initDB, bufferGameRun };