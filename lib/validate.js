const MONTH_FIELDS = [
  'input_jan', 'input_feb', 'input_mar', 'input_apr', 'input_mei', 'input_jun',
  'input_jul', 'input_agu', 'input_sep', 'input_okt', 'input_nop', 'input_des',
];

function validateMonthly(db, { table, idColumn, body, yearField, excludeId = null }) {
  const nama = String(body.input_nama || '').trim();
  const tahun = String(body[yearField] || '').trim();

  if (!nama) return { error: 'Nama kabupaten wajib diisi' };
  const kab = db.prepare('SELECT 1 AS ok FROM kab WHERE kabupaten = ?').get(nama);
  if (!kab) return { error: 'Kabupaten tidak ditemukan' };

  if (!/^\d{4}$/.test(tahun)) return { error: 'Tahun harus berupa 4 digit angka' };

  const months = [];
  for (const field of MONTH_FIELDS) {
    const raw = String(body[field] ?? '').trim();
    if (!/^\d+$/.test(raw)) {
      return { error: 'Semua jumlah bulan harus berupa angka bulat' };
    }
    months.push(Number(raw));
  }

  const dupSql = `SELECT ${idColumn} AS id FROM ${table} WHERE nama_kab = ? AND tahun = ?`
    + (excludeId ? ` AND ${idColumn} <> ?` : '');
  const params = excludeId ? [nama, tahun, excludeId] : [nama, tahun];
  if (db.prepare(dupSql).get(...params)) {
    return { error: 'Data untuk kabupaten dan tahun tersebut sudah ada' };
  }

  return { nama, tahun, months };
}

function validateKabupaten(db, body, excludeId = null) {
  const nama = String(body.input_nama || '').trim();
  if (!nama) return { error: 'Nama kabupaten wajib diisi' };

  const dupSql = 'SELECT id_kabupaten AS id FROM kab WHERE kabupaten = ?'
    + (excludeId ? ' AND id_kabupaten <> ?' : '');
  const params = excludeId ? [nama, excludeId] : [nama];
  if (db.prepare(dupSql).get(...params)) {
    return { error: 'Nama kabupaten sudah ada' };
  }

  return { nama };
}

module.exports = { validateMonthly, validateKabupaten, MONTH_FIELDS };
