const fs = require('node:fs');
const db = require('../lib/db');

const BULAN = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'];

function pecahBaris(baris) {
  const sep = baris.includes(';') ? ';' : ',';
  const out = [];
  let cur = '';
  let quote = false;
  for (const ch of baris) {
    if (ch === '"') { quote = !quote; continue; }
    if (ch === sep && !quote) { out.push(cur.trim()); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur.trim());
  return out;
}

function utama() {
  const [tabel, file] = process.argv.slice(2);
  if (!['pasokan', 'persediaan'].includes(tabel) || !file) {
    console.log('Pemakaian: node scripts/impor-data.js <pasokan|persediaan> <file.csv>');
    console.log('Header CSV: nama_kab,tahun,jan,feb,mar,apr,mei,jun,jul,agu,sep,okt,nov,des');
    process.exit(1);
  }

  const raw = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  const lines = raw.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lines.length < 2) throw new Error('CSV kosong');

  const header = pecahBaris(lines[0]).map((h) => h.toLowerCase());
  const wajib = ['nama_kab', 'tahun', ...BULAN];
  for (const k of wajib) if (!header.includes(k)) throw new Error('Kolom wajib tidak ada: ' + k);
  const idx = Object.fromEntries(header.map((h, i) => [h, i]));

  const insert = db.prepare(
    `INSERT INTO ${tabel} (nama_kab, tahun, ${BULAN.join(', ')}) VALUES (?, ?, ${BULAN.map(() => '?').join(', ')})`
  );
  const cariKab = db.prepare('SELECT kabupaten FROM kab WHERE kabupaten = ?');
  const cariAda = db.prepare(`SELECT 1 AS ok FROM ${tabel} WHERE nama_kab = ? AND tahun = ?`);
  const hapus = db.prepare(`DELETE FROM ${tabel} WHERE nama_kab = ? AND tahun = ?`);

  let masuk = 0;
  let diganti = 0;
  const galat = [];

  db.exec('BEGIN');
  try {
    for (let i = 1; i < lines.length; i++) {
      const kolom = pecahBaris(lines[i]);
      const nama = String(kolom[idx.nama_kab] ?? '').trim();
      const tahun = String(kolom[idx.tahun] ?? '').trim();

      const kab = cariKab.get(nama);
      if (!kab) { galat.push(`baris ${i + 1}: kabupaten tidak ditemukan (${nama})`); continue; }
      if (!/^\d{4}$/.test(tahun)) { galat.push(`baris ${i + 1}: tahun tidak valid (${tahun})`); continue; }

      const nilai = [];
      let valid = true;
      for (const k of BULAN) {
        const t = String(kolom[idx[k]] ?? '').trim();
        if (!/^\d+$/.test(t)) {
          galat.push(`baris ${i + 1}: ${k} harus angka bulat (${t})`);
          valid = false;
          break;
        }
        nilai.push(Number(t));
      }
      if (!valid) continue;

      if (cariAda.get(kab.kabupaten, tahun)) {
        hapus.run(kab.kabupaten, tahun);
        diganti++;
      } else {
        masuk++;
      }
      insert.run(kab.kabupaten, tahun, ...nilai);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  console.log(`Selesai: ${masuk} baris baru, ${diganti} baris diganti.`);
  if (galat.length) console.log(`Dilewati (${galat.length} baris):\n- ${galat.join('\n- ')}`);
}

utama();
