const db = require('../lib/db');
const { getAksi, getID } = require('../lib/helpers');
const { validateKabupaten } = require('../lib/validate');

module.exports = function kabupaten(req, res, render) {
  const aksi = getAksi(req);
  const id = getID(req);
  const b = req.body || {};

  switch (aksi) {
    case 'tambah': {
      if (b.input_tambah) {
        const v = validateKabupaten(db, b);
        if (v.error) {
          return render('kabupaten', {
            aksi,
            mode: 'tambah',
            inputNama: String(b.input_nama || ''),
            notif: 'Gagal menyimpan: ' + v.error,
          });
        }
        db.prepare('INSERT INTO kab (kabupaten) VALUES (?)').run(v.nama);
        req.session.flash = { type: 'success', message: 'Data kabupaten berhasil ditambahkan' };
        return res.redirect('/?halaman=kabupaten');
      }
      return render('kabupaten', { aksi, mode: 'tambah', inputNama: '', notif: null });
    }
    case 'ubah': {
      if (b.input_ubah) {
        const v = validateKabupaten(db, b, id);
        if (v.error) {
          return render('kabupaten', {
            aksi,
            mode: 'ubah',
            row: { id_kabupaten: id, kabupaten: String(b.input_nama || '') },
            notif: 'Gagal menyimpan: ' + v.error,
          });
        }
        db.prepare('UPDATE kab SET kabupaten = ? WHERE id_kabupaten = ?').run(v.nama, id);
        req.session.flash = { type: 'success', message: 'Data kabupaten berhasil diubah' };
        return res.redirect('/?halaman=kabupaten');
      }
      const row = db.prepare('SELECT * FROM kab WHERE id_kabupaten = ?').get(id);
      if (!row) {
        req.session.flash = { type: 'danger', message: 'Data tidak ditemukan' };
        return res.redirect('/?halaman=kabupaten');
      }
      return render('kabupaten', { aksi, mode: 'ubah', row, notif: null });
    }
    case 'hapus': {
      if (b.input_hapus) {
        const info = db.prepare('DELETE FROM kab WHERE id_kabupaten = ?').run(id);
        req.session.flash = info.changes
          ? { type: 'success', message: 'Data kabupaten berhasil dihapus' }
          : { type: 'danger', message: 'Data tidak ditemukan' };
        return res.redirect('/?halaman=kabupaten');
      }
      const row = db.prepare('SELECT * FROM kab WHERE id_kabupaten = ?').get(id);
      if (!row) {
        req.session.flash = { type: 'danger', message: 'Data tidak ditemukan' };
        return res.redirect('/?halaman=kabupaten');
      }
      return render('kabupaten', { aksi, mode: 'hapus', row, notif: null });
    }
    default: {
      const all = db.prepare('SELECT * FROM kab').all();
      return render('kabupaten', { aksi, mode: 'list', all, notif: null });
    }
  }
};
