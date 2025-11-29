const path = require('path');
// Chargement des variables d'environnement depuis la racine
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });

const { Pool } = require('pg');

// Configuration de la connexion PostgreSQL
const pool = new Pool({
  user: process.env.DB_USER,         
  password: process.env.DB_PASSWORD, 
  database: process.env.DB_NAME,     
  port: process.env.DB_PORT || 5432, 
  host: 'localhost',
});

// Initialisation de la table au demarrage
async function initDB() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS game_runs (
        id SERIAL PRIMARY KEY,
        sensor_id VARCHAR(50) NOT NULL, 
        final_score INTEGER NOT NULL,
        total_deaths INTEGER NOT NULL,
        played_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log("Connexion BDD etablie et table verifiee.");
  } catch (err) {
    console.error("Erreur critique BDD :", err.message);
  }
}

// Fonction de sauvegarde directe (Ticket 1)
// Cette fonction insere la donnee immediatement sans attendre
async function saveGameRun(sensorId, score, deaths) {
  if (score > 0) {
    console.log(`[Direct Write] Sauvegarde en cours : Score ${score}`);
    
    const client = await pool.connect();
    try {
      await client.query(
        'INSERT INTO game_runs(sensor_id, final_score, total_deaths, played_at) VALUES($1, $2, $3, $4)',
        [sensorId, score, deaths, new Date()]
      );
      console.log("Donnees persistees avec succes.");
    } catch (err) {
      console.error("Erreur d'insertion SQL :", err.message);
    } finally {
      client.release();
    }
  }
}

module.exports = { initDB, saveGameRun };