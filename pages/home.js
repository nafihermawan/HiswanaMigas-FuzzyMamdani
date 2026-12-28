const db = require('../lib/db');

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'];

// Permintaan per bulan untuk dua tahun terakhir: total semua kabupaten, lalu tiap kabupaten.
function trenPermintaan() {
  const rows = db.prepare('SELECT * FROM pasokan').all();
  const years = [...new Set(rows.map((r) => String(r.tahun)))].sort((a, b) => Number(b) - Number(a)).slice(0, 2);
  // Penulisan nama kabupaten di tabel pasokan tidak seragam (mis. "sleman" dan "Sleman").
  const key = (nama) => String(nama).trim().toLowerCase();
  const namaResmi = new Map(db.prepare('SELECT kabupaten FROM kab').all().map((k) => [key(k.kabupaten), k.kabupaten]));
  const total = { nama: 'Semua kabupaten', values: {} };
  const perKab = new Map();

  for (const row of rows) {
    const tahun = String(row.tahun);
    if (!years.includes(tahun)) continue;
    const k = key(row.nama_kab);
    if (!perKab.has(k)) perKab.set(k, { nama: namaResmi.get(k) || row.nama_kab, values: {} });
    for (const group of [total, perKab.get(k)]) {
      group.values[tahun] ??= MONTHS.map(() => 0);
      MONTHS.forEach((m, i) => { group.values[tahun][i] += Number(row[m]) || 0; });
    }
  }
  return { years, groups: [total, ...perKab.values()] };
}

module.exports = function home(req, res, render) {
  const counts = {
    kab: db.prepare('SELECT COUNT(*) AS c FROM kab').get().c,
    pasokan: db.prepare('SELECT COUNT(*) AS c FROM pasokan').get().c,
    persediaan: db.prepare('SELECT COUNT(*) AS c FROM persediaan').get().c,
    hasil: db.prepare('SELECT COUNT(*) AS c FROM hasil_eponensial').get().c,
  };
  const latest = db.prepare('SELECT * FROM hasil_eponensial ORDER BY id_exponensial DESC LIMIT 5').all();
  return render('home', { counts, latest, tren: trenPermintaan() });
};
