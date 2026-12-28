const db = require('../lib/db');
const { round } = require('../lib/helpers');

const LABELS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'];

module.exports = function grafikhasil(req, res, render) {
  const { tahun, kab } = req.query;
  const kembali = (message) => {
    req.session.flash = { type: 'danger', message };
    return res.redirect('/?halaman=hasilexponen');
  };

  if (tahun === undefined || kab === undefined) {
    return kembali('Gagal membuka grafik: kabupaten dan tahun belum dipilih.');
  }

  const rowsPasokan = db.prepare('SELECT * FROM pasokan WHERE nama_kab = ? AND tahun = ?').all(String(kab), String(tahun));
  const dataPermintaan = [];
  for (const row of rowsPasokan) {
    for (const m of MONTHS) dataPermintaan.push(row[m]);
  }
  if (!rowsPasokan.length) {
    for (let i = 0; i < 12; i++) dataPermintaan.push(0);
  }

  const rowsHasil = db.prepare('SELECT * FROM hasil_eponensial WHERE kabupaten = ? AND tahunakhir = ?').all(String(kab), String(tahun));
  const dataPeramalan = [];
  for (const row of rowsHasil) {
    for (const m of MONTHS) dataPeramalan.push(round(row[m], 2));
  }
  if (!rowsHasil.length) {
    for (let i = 0; i < 12; i++) dataPeramalan.push(0);
  }

  if (!rowsPasokan.length && !rowsHasil.length) {
    return kembali('Gagal membuka grafik: data tidak ditemukan.');
  }

  // Tahun hanya diambil dari baris database atau angka, karena ikut ditulis ke dalam script halaman.
  const tahunData = rowsPasokan[0]?.tahun ?? (parseInt(tahun, 10) || '');
  const namaSeri = [`Permintaan ${tahunData}`, `Peramalan ${rowsHasil[0]?.tahun ?? ''}`.trim()];

  return render('grafikhasil', {
    aksi: '',
    mode: 'chart',
    chart: {
      judul: `${rowsHasil[0]?.kabupaten || rowsPasokan[0].nama_kab}: ${namaSeri[0].toLowerCase()} dan ${namaSeri[1].toLowerCase()}`,
      namaSeri,
      labels: LABELS,
      data: [dataPermintaan, dataPeramalan],
    },
  });
};
