const db = require('../lib/db');
const { getAksi, getID } = require('../lib/helpers');

module.exports = function hasilfuzzy(req, res, render) {
  const aksi = getAksi(req);
  const id = getID(req);
  const b = req.body || {};

  if (aksi === 'hapus') {
    if (b.input_hapus) {
      const info = db.prepare('DELETE FROM hasil_fuzzy WHERE id_fuzzy = ?').run(id);
      req.session.flash = info.changes
        ? { type: 'success', message: 'Data hasil Fuzzy berhasil dihapus' }
        : { type: 'danger', message: 'Data tidak ditemukan' };
      return res.redirect('/?halaman=hasilfuzzy');
    }
    const row = db.prepare('SELECT * FROM hasil_fuzzy WHERE id_fuzzy = ?').get(id);
    if (!row) {
      req.session.flash = { type: 'danger', message: 'Data tidak ditemukan' };
      return res.redirect('/?halaman=hasilfuzzy');
    }
    return render('hasilfuzzy', { aksi, mode: 'hapus', row, notif: null });
  }

  const all = db.prepare('SELECT * FROM hasil_fuzzy ORDER BY id_fuzzy DESC').all();
  return render('hasilfuzzy', { aksi, mode: 'list', all, notif: null });
};
