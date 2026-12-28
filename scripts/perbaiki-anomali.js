const db = require('../lib/db');

// Nilai anomali di data asli 2016-2017 (hasil salin dari baris lain / salah ketik):
// - Pasokan Kulonprogo Desember 2017 = 1.042.680 (sama persis dengan Desember 2016 Sleman)
//   -> estimasi rata-rata pasokan Kulonprogo Januari-November 2017 = 282.040
// - Persediaan Kulonprogo Februari 2017 = 98.500
//   -> estimasi rata-rata tetangga (Januari 17.900 & Maret 16.430) = 17.165
function ganti(tabel, kolom, lama, baru) {
  const info = db.prepare(
    `UPDATE ${tabel} SET ${kolom} = ? WHERE nama_kab = 'Kulonprogo' AND tahun = '2017' AND ${kolom} = ?`
  ).run(baru, lama);
  console.log(`${tabel}.${kolom}: ${info.changes} baris diubah (${lama} -> ${baru})`);
}

ganti('pasokan', 'des', 1042680, 282040);
ganti('persediaan', 'feb', 98500, 17165);
