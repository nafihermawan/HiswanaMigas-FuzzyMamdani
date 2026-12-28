const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { seedIfEmpty } = require('./seed');

const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'hismawa.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new DatabaseSync(dbPath);
db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

function migrateSchema() {
  const columns = db.prepare('PRAGMA table_info(hasil_eponensial)').all();
  const sse = columns.find((c) => c.name === 'sse');
  if (!sse || String(sse.type).toUpperCase() === 'REAL') return;

  db.exec('BEGIN');
  try {
    db.exec(`
      CREATE TABLE hasil_eponensial_new (
        id_exponensial INTEGER PRIMARY KEY AUTOINCREMENT,
        kabupaten TEXT NOT NULL COLLATE NOCASE,
        tahunawal INTEGER NOT NULL,
        tahunakhir INTEGER NOT NULL,
        tahun INTEGER NOT NULL,
        jan INTEGER NOT NULL, feb INTEGER NOT NULL, mar INTEGER NOT NULL, apr INTEGER NOT NULL,
        mei INTEGER NOT NULL, jun INTEGER NOT NULL, jul INTEGER NOT NULL, agu INTEGER NOT NULL,
        sep INTEGER NOT NULL, okt INTEGER NOT NULL, nov INTEGER NOT NULL, des INTEGER NOT NULL,
        sse REAL NOT NULL, mse REAL NOT NULL, mape REAL NOT NULL,
        alpha REAL DEFAULT NULL, gamma REAL DEFAULT NULL
      );
      INSERT INTO hasil_eponensial_new
        (id_exponensial, kabupaten, tahunawal, tahunakhir, tahun,
         jan, feb, mar, apr, mei, jun, jul, agu, sep, okt, nov, des,
         sse, mse, mape, alpha, gamma)
      SELECT
         id_exponensial, kabupaten, tahunawal, tahunakhir, tahun,
         jan, feb, mar, apr, mei, jun, jul, agu, sep, okt, nov, des,
         CAST(sse AS REAL), CAST(mse AS REAL), CAST(mape AS REAL),
         CAST(alpha AS REAL), CAST(gamma AS REAL)
      FROM hasil_eponensial;
      DROP TABLE hasil_eponensial;
      ALTER TABLE hasil_eponensial_new RENAME TO hasil_eponensial;
    `);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function removeDuplicates() {
  db.exec(`
    DELETE FROM hasil_eponensial
    WHERE id_exponensial NOT IN (
      SELECT MIN(id_exponensial) FROM hasil_eponensial
      GROUP BY kabupaten, tahunawal, tahunakhir, tahun,
        jan, feb, mar, apr, mei, jun, jul, agu, sep, okt, nov, des,
        sse, mse, mape, alpha, gamma
    )
  `);
}

migrateSchema();
seedIfEmpty(db);
removeDuplicates();

module.exports = db;
