const PAGES = ['home', 'pasokan', 'persediaan', 'hasilexponen', 'hasilfuzzy', 'perhitungan', 'exponen', 'fuzzy', 'grafikhasil', 'kabupaten', 'logout'];

const SIMULASI_AWAL = 2018;
const SIMULASI_AKHIR = 2025;

function isSimulasi(tahun) {
  const y = Number(tahun);
  return Number.isFinite(y) && y >= SIMULASI_AWAL && y <= SIMULASI_AKHIR;
}

function getPage(req) {
  const p = req.query.halaman;
  return typeof p === 'string' && PAGES.includes(p) ? p : 'home';
}

function getAksi(req) {
  return typeof req.query.aksi === 'string' ? req.query.aksi : '';
}

function getID(req) {
  const id = parseInt(req.query.id, 10);
  return Number.isNaN(id) ? 0 : id;
}

function round(value, precision = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  const factor = 10 ** precision;
  const result = (Math.sign(n) * Math.round(Math.abs(n) * factor + Number.EPSILON)) / factor;
  return result || 0;
}

function numberFormat(value, decimals = 0) {
  return Number(value).toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatDate(date) {
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  return `${days[date.getDay()]}, ${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

function range(start, end) {
  const out = [];
  for (let i = start; i <= end; i++) out.push(i);
  return out;
}

function yearOptions(db) {
  const row = db.prepare(`SELECT MIN(tahun) AS mn, MAX(tahun) AS mx FROM (
    SELECT tahun FROM pasokan UNION ALL SELECT tahun FROM persediaan
  )`).get();
  const mn = Number(row && row.mn);
  const mx = Number(row && row.mx);
  if (!Number.isFinite(mn) || !Number.isFinite(mx)) {
    const y = new Date().getFullYear();
    return range(y - 5, y);
  }
  return range(mn, mx + 1);
}

module.exports = {
  getPage, getAksi, getID, round, numberFormat, formatDate, range, yearOptions,
  SIMULASI_AWAL, SIMULASI_AKHIR, isSimulasi,
};
