const db = require('../lib/db');
const { getAksi, getID } = require('../lib/helpers');

module.exports = function hasilexponen(req, res, render) {
  const aksi = getAksi(req);
  const id = getID(req);
  const b = req.body || {};

  if (aksi === 'hapus') {
    if (b.input_hapus) {
      const info = db.prepare('DELETE FROM hasil_eponensial WHERE id_exponensial = ?').run(id);
      req.session.flash = info.changes
        ? { type: 'success', message: 'Data hasil peramalan berhasil dihapus' }
        : { type: 'danger', message: 'Data tidak ditemukan' };
      return res.redirect('/?halaman=hasilexponen');
    }
    const row = db.prepare('SELECT * FROM hasil_eponensial WHERE id_exponensial = ?').get(id);
    if (!row) {
      req.session.flash = { type: 'danger', message: 'Data tidak ditemukan' };
      return res.redirect('/?halaman=hasilexponen');
    }
    return render('hasilexponen', { aksi, mode: 'hapus', row, notif: null });
  }

  const all = db.prepare('SELECT * FROM hasil_eponensial ORDER BY CAST(sse AS REAL) ASC').all();
  return render('hasilexponen', { aksi, mode: 'list', all, notif: null });
};
