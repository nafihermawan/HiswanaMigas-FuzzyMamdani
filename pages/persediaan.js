const db = require('../lib/db');
const { getAksi, getID, yearOptions } = require('../lib/helpers');
const { validateMonthly, MONTH_FIELDS } = require('../lib/validate');

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'];

function kabList() {
  return db.prepare('SELECT * FROM kab').all();
}

function semua() {
  return db.prepare('SELECT * FROM persediaan').all();
}

function formInput(b) {
  return {
    nama: String(b.input_nama || ''),
    tahun: String(b.tahun || b.input_tahun || ''),
    ...Object.fromEntries(MONTH_FIELDS.map((name) => [name, String(b[name] ?? '')])),
  };
}

module.exports = function persediaan(req, res, render) {
  const aksi = getAksi(req);
  const id = getID(req);
  const b = req.body || {};

  switch (aksi) {
    case 'tambah': {
      if (b.input_tambah) {
        const v = validateMonthly(db, { table: 'persediaan', idColumn: 'id_persediaan', body: b, yearField: 'tahun' });
        if (v.error) {
          return render('persediaan', {
            aksi,
            mode: 'tambah',
            all: semua(),
            kab: kabList(),
            years: yearOptions(db),
            input: formInput(b),
            notif: 'Gagal menyimpan: ' + v.error,
          });
        }
        db.prepare(
          `INSERT INTO persediaan (nama_kab, tahun, ${MONTHS.join(', ')}) VALUES (?, ?, ${MONTHS.map(() => '?').join(', ')})`
        ).run(v.nama, v.tahun, ...v.months);
        req.session.flash = { type: 'success', message: 'Data persediaan berhasil ditambahkan' };
        return res.redirect('/?halaman=persediaan');
      }
      return render('persediaan', {
        aksi,
        mode: 'tambah',
        all: semua(),
        kab: kabList(),
        years: yearOptions(db),
        input: formInput({}),
        notif: null,
      });
    }
    case 'ubah': {
      if (b.input_ubah) {
        const v = validateMonthly(db, {
          table: 'persediaan',
          idColumn: 'id_persediaan',
          body: b,
          yearField: 'input_tahun',
          excludeId: id,
        });
        if (v.error) {
          const row = { id_persediaan: id, nama_kab: formInput(b).nama, tahun: formInput(b).tahun };
          MONTHS.forEach((m, i) => { row[m] = String(b[MONTH_FIELDS[i]] ?? ''); });
          return render('persediaan', {
            aksi,
            mode: 'ubah',
            all: semua(),
            input: formInput({}),
            row,
            kab: kabList(),
            years: yearOptions(db),
            notif: 'Gagal menyimpan: ' + v.error,
          });
        }
        db.prepare(
          `UPDATE persediaan SET tahun = ?, nama_kab = ?, ${MONTHS.map((m) => `${m} = ?`).join(', ')} WHERE id_persediaan = ?`
        ).run(v.tahun, v.nama, ...v.months, id);
        req.session.flash = { type: 'success', message: 'Data persediaan berhasil diubah' };
        return res.redirect('/?halaman=persediaan');
      }
      const row = db.prepare('SELECT * FROM persediaan WHERE id_persediaan = ?').get(id);
      if (!row) {
        req.session.flash = { type: 'danger', message: 'Data tidak ditemukan' };
        return res.redirect('/?halaman=persediaan');
      }
      return render('persediaan', {
        aksi,
        mode: 'ubah',
        all: semua(),
        input: formInput({}),
        row,
        kab: kabList(),
        years: yearOptions(db),
        notif: null,
      });
    }
    case 'hapus': {
      if (b.input_hapus) {
        const info = db.prepare('DELETE FROM persediaan WHERE id_persediaan = ?').run(id);
        req.session.flash = info.changes
          ? { type: 'success', message: 'Data persediaan berhasil dihapus' }
          : { type: 'danger', message: 'Data tidak ditemukan' };
        return res.redirect('/?halaman=persediaan');
      }
      const row = db.prepare('SELECT * FROM persediaan WHERE id_persediaan = ?').get(id);
      if (!row) {
        req.session.flash = { type: 'danger', message: 'Data tidak ditemukan' };
        return res.redirect('/?halaman=persediaan');
      }
      return render('persediaan', { aksi, mode: 'hapus', row, notif: null });
    }
    default: {
      return render('persediaan', {
        aksi,
        mode: 'list',
        all: semua(),
        kab: kabList(),
        years: yearOptions(db),
        input: formInput({}),
        notif: null,
      });
    }
  }
};
