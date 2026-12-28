const db = require('../lib/db');
const { getAksi, numberFormat, round, yearOptions } = require('../lib/helpers');
const { hitungHolt, cariAlphaGamma, validasiHoldout } = require('../lib/holt');

const SEMUA = '__semua__';

function ambilRows(kabupaten, awal, akhir) {
  return db.prepare(
    'SELECT * FROM pasokan WHERE tahun <= ? AND tahun >= ? AND nama_kab = ? ORDER BY tahun ASC'
  ).all(akhir, awal, kabupaten);
}

function simpanHasil(record, awal, akhir) {
  db.prepare(
    `INSERT INTO hasil_eponensial
      (kabupaten, tahun, tahunawal, tahunakhir, jan, feb, mar, apr, mei, jun, jul, agu, sep, okt, nov, des, sse, mse, alpha, gamma, mape)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    record.kabupaten,
    Number(record.tahunterakhir) + 1,
    Number(awal),
    Number(akhir),
    record.tahunfore[1], record.tahunfore[2], record.tahunfore[3], record.tahunfore[4],
    record.tahunfore[5], record.tahunfore[6], record.tahunfore[7], record.tahunfore[8],
    record.tahunfore[9], record.tahunfore[10], record.tahunfore[11], record.tahunfore[12],
    Number(record.sse), Number(record.mse), record.alpha, record.gamma, Number(record.mape)
  );
}

function hitungSatu(kabupaten, rows, alpha, gamma) {
  const res = hitungHolt(rows, alpha, gamma);
  return { kabupaten, alpha, gamma, ...res, validasi: validasiHoldout(rows, alpha, gamma) };
}

function exponen(req, res, render) {
  const aksi = getAksi(req);
  const b = req.body || {};

  if (aksi === 'hitung') {
    const awal = String(b.input_mulai ?? '').trim();
    const akhir = String(b.input_akhir ?? '').trim();
    const kabupaten = String(b.input_kabupaten ?? '').trim();
    const alphaRaw = String(b.input_alpha ?? '').trim().replace(',', '.');
    const gammaRaw = String(b.input_gamma ?? '').trim().replace(',', '.');
    const alpha = Number(alphaRaw);
    const gamma = Number(gammaRaw);
    const isCari = Boolean(b.input_cari);
    const kriteria = b.input_kriteria === 'holdout' ? 'holdout' : 'mape';

    if (!b.input_hitung && !isCari) {
      return res.redirect('/?halaman=exponen');
    }

    const kab = db.prepare('SELECT * FROM kab').all();
    // Error tetap menampilkan form dengan isian terakhir, supaya tidak perlu diketik ulang.
    const gagal = (galat) => render('exponen', {
      aksi, mode: 'form', galat, kab, years: yearOptions(db), awal, akhir, kabupaten, alphaRaw, gammaRaw, kriteria,
    });

    if (!/^\d{4}$/.test(awal) || !/^\d{4}$/.test(akhir)) {
      return gagal('Tahun awal dan tahun akhir tidak valid.');
    }

    if (Number(awal) > Number(akhir)) {
      return gagal('Tahun awal tidak boleh lebih besar dari tahun akhir.');
    }

    if (!isCari && (alphaRaw === '' || gammaRaw === '' || !Number.isFinite(alpha) || !Number.isFinite(gamma)
      || alpha < 0 || alpha > 1 || gamma < 0 || gamma > 1)) {
      return gagal('Alpha dan Gamma harus diisi angka 0 sampai 1.');
    }

    if (kabupaten === SEMUA) {
      const daftar = [];
      const dilewati = [];
      for (const k of kab) {
        const rows = ambilRows(k.kabupaten, awal, akhir);
        if (!rows.length) {
          dilewati.push(`${k.kabupaten} (data tidak ditemukan)`);
          continue;
        }
        const probe = hitungHolt(rows, 0.5, 0.5);
        if (probe.errormonth) {
          dilewati.push(`${k.kabupaten} (data ${probe.errormonth.replace('Bulan - ', '')} kosong)`);
          continue;
        }
        let pAlpha = alpha;
        let pGamma = gamma;
        if (isCari) {
          const best = cariAlphaGamma(rows, { kriteria });
          if (!best) {
            dilewati.push(`${k.kabupaten} (alpha/gamma tidak ditemukan)`);
            continue;
          }
          pAlpha = best.alpha;
          pGamma = best.gamma;
        }
        daftar.push(hitungSatu(k.kabupaten, rows, pAlpha, pGamma));
      }

      if (!daftar.length) {
        return gagal('Data tidak ditemukan untuk semua kabupaten pada rentang tahun tersebut');
      }

      let notif = null;
      if (b.input_save) {
        let tersimpan = 0;
        try {
          for (const r of daftar) {
            simpanHasil(r, awal, akhir);
            tersimpan++;
          }
          notif = `Semua hasil perhitungan berhasil disimpan (${tersimpan} kabupaten)`;
        } catch (err) {
          notif = `Hasil perhitungan gagal disimpan (${tersimpan} kabupaten tersimpan)`;
        }
      }

      return render('exponen', {
        aksi,
        mode: 'result-all',
        daftar,
        dilewati,
        kab,
        years: yearOptions(db),
        awal,
        akhir,
        kabupaten,
        alphaRaw,
        gammaRaw,
        isCari,
        kriteria,
        notif,
        round,
      });
    }

    const rows = ambilRows(kabupaten, awal, akhir);
    if (!rows.length) {
      return gagal(`Data permintaan ${kabupaten} untuk ${awal}–${akhir} tidak ditemukan.`);
    }

    const probe = hitungHolt(rows, 0.5, 0.5);
    if (probe.errormonth) {
      return gagal(`Data permintaan ${kabupaten} belum lengkap: ${probe.errormonth.replace('Bulan - ', '')}.`);
    }

    if (isCari) {
      const best = cariAlphaGamma(rows, { kriteria });
      if (!best) {
        return gagal('Tidak menemukan kombinasi alpha dan gamma yang valid');
      }

      const totalBulan = rows.length * 12;
      const pembanding = [];
      const tambahPembanding = (label, a, g) => {
        if (pembanding.some((p) => p.alpha === a && p.gamma === g)) return;
        const r = hitungHolt(rows, a, g);
        if (r.errormonth) return;
        const uji = validasiHoldout(rows, a, g);
        pembanding.push({ label, alpha: a, gamma: g, mape: r.mape, uji: uji ? uji.mape : null, dipilih: a === best.alpha && g === best.gamma });
      };
      tambahPembanding('Terpilih', best.alpha, best.gamma);
      tambahPembanding('Umum: 0,2 / 0,2', 0.2, 0.2);
      tambahPembanding('Umum: 0,5 / 0,5', 0.5, 0.5);
      tambahPembanding('Umum: 0,1 / 0,1', 0.1, 0.1);
      tambahPembanding('Alpha digeser -0,1', Number(Math.max(0, best.alpha - 0.1).toFixed(2)), best.gamma);
      tambahPembanding('Alpha digeser +0,1', Number(Math.min(1, best.alpha + 0.1).toFixed(2)), best.gamma);
      tambahPembanding('Gamma digeser -0,1', best.alpha, Number(Math.max(0, best.gamma - 0.1).toFixed(2)));
      tambahPembanding('Gamma digeser +0,1', best.alpha, Number(Math.min(1, best.gamma + 0.1).toFixed(2)));

      const artiAlpha = best.alpha < 0.3 ? 'Kecil: level dihaluskan dan mengikuti rata-rata beberapa bulan terakhir.'
        : best.alpha < 0.5 ? 'Sedang: level cukup cepat mengikuti perubahan data.'
        : 'Besar: level sangat responsif terhadap data bulan terakhir.';
      const artiGamma = best.gamma < 0.15 ? 'Kecil: tren sangat halus, sehingga naik-turun bulanan tidak dianggap tren.'
        : best.gamma < 0.35 ? 'Sedang: tren mengikuti perubahan secara bertahap.'
        : 'Besar: tren cepat berubah mengikuti bulan-bulan terakhir.';

      const pakaiHoldout = best.kriteria === 'holdout' && best.holdout;
      const skorTampil = pakaiHoldout ? best.holdout.mape : best.mape;
      const labelSkor = pakaiHoldout ? 'MAPE uji' : 'MAPE data';

      const alasan = {
        kriteria: `Kombinasi ini dipilih karena ${labelSkor} paling kecil, yaitu ${numberFormat(skorTampil, 2)}%. MAPE adalah rata-rata persentase selisih ramalan terhadap data aktual.`,
        nilai: [
          { nama: 'Alpha', nilai: best.alpha, arti: artiAlpha },
          { nama: 'Gamma', nilai: best.gamma, arti: artiGamma },
        ],
        metode: `Sistem menguji kombinasi Alpha dan Gamma dari 0 sampai 1 (langkah 0,05), lalu memperhalus di sekitar nilai terbaik (langkah 0,01). Data ${awal}–${akhir} berisi ${totalBulan} bulan, dan ${totalBulan - 1} ramalan dinilai.`,
        validasi: validasiHoldout(rows, best.alpha, best.gamma),
        pembanding,
      };

      return render('exponen', {
        aksi,
        mode: 'form',
        kab,
        years: yearOptions(db),
        awal,
        akhir,
        kabupaten,
        alphaRaw: String(best.alpha),
        gammaRaw: String(best.gamma),
        kriteria,
        alasan,
        notif: 'Alpha dan Gamma terbaik sudah diisi. Klik Proses untuk melihat hasil peramalan.',
      });
    }

    const result = hitungSatu(kabupaten, rows, alpha, gamma);
    const { array, n, sse, mse, mape, tahunfore, tahunterakhir } = result;
    let notif = null;
    const validasi = result.validasi;

    if (b.input_save) {
      try {
        simpanHasil(result, awal, akhir);
        notif = 'Hasil perhitungan berhasil disimpan';
      } catch (err) {
        notif = 'Hasil perhitungan gagal disimpan';
      }
    }

    return render('exponen', {
      aksi,
      mode: 'result',
      result: { array, n, sse, mse, mape, tahunfore, tahunterakhir },
      kab,
      years: yearOptions(db),
      awal,
      akhir,
      kabupaten,
      alphaRaw,
      gammaRaw,
      kriteria,
      notif,
      validasi,
      round,
    });
  }

  const kab = db.prepare('SELECT * FROM kab').all();
  const { terakhir } = db.prepare('SELECT MAX(tahun) AS terakhir FROM pasokan').get();
  return render('exponen', {
    aksi,
    mode: 'form',
    kab,
    years: yearOptions(db),
    awal: req.query.input_awal || '',
    akhir: req.query.input_akhir || terakhir || '',
    kabupaten: req.query.Kabupaten || '',
    kriteria: 'mape',
    alphaRaw: req.query.alpha || '',
    gammaRaw: req.query.gamma || '',
  });
}

module.exports = exponen;
