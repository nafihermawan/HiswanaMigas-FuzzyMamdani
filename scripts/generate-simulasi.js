const db = require('../lib/db');
const { SIMULASI_AWAL: START_YEAR, SIMULASI_AKHIR: END_YEAR } = require('../lib/helpers');
// rentang tahun simulasi dibagi bersama lib/helpers

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'];
const SEASON = [0.98, 0.93, 1.00, 0.98, 1.04, 1.06, 1.02, 1.03, 1.00, 0.99, 1.02, 1.08];

function mulberry32(seed) {
  let a = seed;
  return function next() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function median(values) {
  if (!values.length) return null;
  const sorted = values.map(Number).sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function hapusSimulasi(silent = false) {
  const a = db.prepare('DELETE FROM pasokan WHERE tahun >= ? AND tahun <= ?').run(String(START_YEAR), String(END_YEAR));
  const b = db.prepare('DELETE FROM persediaan WHERE tahun >= ? AND tahun <= ?').run(String(START_YEAR), String(END_YEAR));
  if (!silent) {
    console.log(`Simulasi ${START_YEAR}-${END_YEAR} dihapus: pasokan ${a.changes} baris, persediaan ${b.changes} baris.`);
  }
}

function buatSimulasi() {
  const kab = db.prepare('SELECT kabupaten FROM kab ORDER BY id_kabupaten').all();
  const rand = mulberry32(20250101);
  const insertPasokan = db.prepare(
    `INSERT INTO pasokan (nama_kab, tahun, ${MONTHS.join(', ')}) VALUES (?, ?, ${MONTHS.map(() => '?').join(', ')})`
  );
  const insertPersediaan = db.prepare(
    `INSERT INTO persediaan (nama_kab, tahun, ${MONTHS.join(', ')}) VALUES (?, ?, ${MONTHS.map(() => '?').join(', ')})`
  );

  db.exec('BEGIN');
  try {
    hapusSimulasi(true);
    let totalPasokan = 0;
    let totalPersediaan = 0;

    for (const { kabupaten } of kab) {
      const riwayatPasokan = db.prepare('SELECT * FROM pasokan WHERE nama_kab = ?').all(kabupaten);
      const riwayatPersediaan = db.prepare('SELECT * FROM persediaan WHERE nama_kab = ?').all(kabupaten);

      const semuaPermintaan = [];
      for (const r of riwayatPasokan) for (const m of MONTHS) semuaPermintaan.push(r[m]);
      const semuaPersediaan = [];
      for (const r of riwayatPersediaan) for (const m of MONTHS) semuaPersediaan.push(r[m]);

      const basePermintaan = median(semuaPermintaan) || 100000;
      const basePersediaan = median(semuaPersediaan) || basePermintaan * 0.1;
      const growth = 0.02 + rand() * 0.03;

      for (let year = START_YEAR; year <= END_YEAR; year++) {
        const tahunFactor = (1 + growth) ** (year - START_YEAR);
        const nilaiPasokan = [];
        const nilaiPersediaan = [];
        for (let m = 0; m < 12; m++) {
          const noisePasokan = 1 + (rand() - 0.5) * 0.06;
          const noisePersediaan = 1 + (rand() - 0.5) * 0.16;
          nilaiPasokan.push(Math.round(basePermintaan * tahunFactor * SEASON[m] * noisePasokan));
          nilaiPersediaan.push(Math.round(basePersediaan * tahunFactor * (0.9 + SEASON[m] * 0.1) * noisePersediaan));
        }
        insertPasokan.run(kabupaten, String(year), ...nilaiPasokan);
        insertPersediaan.run(kabupaten, String(year), ...nilaiPersediaan);
        totalPasokan++;
        totalPersediaan++;
      }
    }
    db.exec('COMMIT');
    console.log(`Simulasi ${START_YEAR}-${END_YEAR} dibuat: pasokan ${totalPasokan} baris, persediaan ${totalPersediaan} baris.`);
    console.log('Data tahun ini adalah SIMULASI (bukan data riil). Hapus dengan: node scripts/generate-simulasi.js --hapus');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

if (process.argv.includes('--hapus')) {
  hapusSimulasi();
} else {
  buatSimulasi();
}
