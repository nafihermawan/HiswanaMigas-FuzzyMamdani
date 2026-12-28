const fs = require('node:fs');
const path = require('node:path');
const bcrypt = require('bcryptjs');

function parseValue(raw) {
  const t = raw.trim();
  if (t === 'NULL') return null;
  if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
  return t;
}

function parseTuples(values) {
  const tuples = [];
  let i = 0;
  while (i < values.length) {
    while (i < values.length && /[\s,]/.test(values[i])) i++;
    if (i >= values.length || values[i] !== '(') break;
    i++;
    const row = [];
    let cur = '';
    let inQuote = false;
    let isString = false;
    while (i < values.length) {
      const ch = values[i];
      if (inQuote) {
        if (ch === '\\') {
          cur += values[i + 1] || '';
          i += 2;
          continue;
        }
        if (ch === "'") {
          inQuote = false;
          i++;
          continue;
        }
        cur += ch;
        i++;
        continue;
      }
      if (ch === "'") {
        inQuote = true;
        isString = true;
        cur = '';
        i++;
        continue;
      }
      if (!isString && cur.trim() === '' && /\s/.test(ch)) {
        i++;
        continue;
      }
      if (ch === ',') {
        row.push(isString ? cur : parseValue(cur));
        cur = '';
        isString = false;
        i++;
        continue;
      }
      if (ch === ')') {
        row.push(isString ? cur : parseValue(cur));
        i++;
        break;
      }
      cur += ch;
      i++;
    }
    tuples.push(row);
  }
  return tuples;
}

function seedFromDump(db, dumpPath) {
  const sql = fs.readFileSync(dumpPath, 'utf8');
  const insertRe = /INSERT INTO `(\w+)` \(([^)]+)\) VALUES\s*([\s\S]*?);/g;
  db.exec('BEGIN');
  try {
    let match;
    while ((match = insertRe.exec(sql)) !== null) {
      const table = match[1];
      const columns = match[2].split(',').map((c) => c.trim().replace(/`/g, ''));
      const rows = parseTuples(match[3]);
      const placeholders = columns.map(() => '?').join(', ');
      const stmt = db.prepare(
        `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`
      );
      for (const values of rows) {
        if (table === 'admin') {
          const idx = columns.indexOf('password');
          if (idx >= 0 && typeof values[idx] === 'string' && values[idx] !== '' && !/^\$2[aby]\$/.test(values[idx])) {
            values[idx] = bcrypt.hashSync(values[idx], 10);
          }
        }
        stmt.run(...values);
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function seedIfEmpty(db) {
  const { c } = db.prepare('SELECT COUNT(*) AS c FROM kab').get();
  if (c > 0) return false;
  const dumpPath = path.join(__dirname, '..', 'hismawa_migas.sql');
  if (!fs.existsSync(dumpPath)) return false;
  seedFromDump(db, dumpPath);
  return true;
}

module.exports = { seedIfEmpty, seedFromDump };
