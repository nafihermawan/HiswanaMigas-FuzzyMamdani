const db = require('../lib/db');
const { getAksi, numberFormat } = require('../lib/helpers');
const { hitungFuzzy } = require('../lib/fuzzy');
const { hitungHolt, cariAlphaGamma } = require('../lib/holt');

const BATAS = [
  { nama: 'permintaan', kolom: ['A1', 'A2', 'A3'], urutan: 'Rendah, Sedang, Tinggi' },
  { nama: 'persediaan', kolom: ['B1', 'B2', 'B3'], urutan: 'Sedikit, Sedang, Banyak' },
  { nama: 'pasokan', kolom: ['C1', 'C2', 'C3'], urutan: 'Sedikit, Sedang, Banyak' },
];
const KOLOM = [...BATAS.flatMap((g) => g.kolom), 'X', 'Y'];
const BULAN = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'];

// Angka ditulis dengan format Indonesia: titik untuk ribuan, koma untuk desimal (500.000 atau 1.250,5).
// Titik yang bukan pemisah ribuan tetap dibaca sebagai desimal (12.5).
function bacaAngka(teks) {
  const t = /^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(teks) ? teks.replaceAll('.', '') : teks;
  return Number(t.replace(',', '.'));
}

function tulisAngka(n) {
  const desimal = (String(n).split('.')[1] || '').length;
  return numberFormat(n, Math.min(desimal, 10));
}

function periksa(isian, v) {
  const kosong = KOLOM.filter((k) => isian[k] === '');
  if (kosong.length) return { pesan: 'Masih ada kolom yang kosong.', salah: kosong };

  const bukanAngka = KOLOM.filter((k) => !Number.isFinite(v[k]));
  if (bukanAngka.length) return { pesan: 'Semua kolom harus berisi angka.', salah: bukanAngka };

  const terbalik = BATAS.filter(({ kolom: [a, b, c] }) => !(v[a] < v[b] && v[b] < v[c]));
  if (terbalik.length) {
    return {
      pesan: terbalik.map((g) => `Batas ${g.nama} harus berurutan dari kecil ke besar: ${g.urutan}.`).join(' '),
      salah: terbalik.flatMap((g) => g.kolom),
    };
  }
  return null;
}

function persentil(sorted, p) {
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return Math.round(sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo));
}

function tigaBatas(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const out = [persentil(sorted, 0.1), persentil(sorted, 0.5), persentil(sorted, 0.9)];
  for (let i = 1; i < out.length; i++) {
    if (!(out[i - 1] < out[i])) out[i] = out[i - 1] + 1;
  }
  return out;
}

function saranDariData(kabupaten) {
  const rowsPasokan = db.prepare('SELECT * FROM pasokan WHERE nama_kab = ? ORDER BY tahun ASC').all(kabupaten);
  const rowsPersediaan = db.prepare('SELECT * FROM persediaan WHERE nama_kab = ? ORDER BY tahun ASC').all(kabupaten);
  if (!rowsPasokan.length || !rowsPersediaan.length) return null;

  const permintaan = [];
  for (const r of rowsPasokan) for (const m of BULAN) permintaan.push(Number(r[m]) || 0);
  const persediaan = [];
  for (const r of rowsPersediaan) for (const m of BULAN) persediaan.push(Number(r[m]) || 0);
  if (!permintaan.some((v) => v > 0) || !persediaan.some((v) => v > 0)) return null;

  const [A1, A2, A3] = tigaBatas(permintaan);
  const [B1, B2, B3] = tigaBatas(persediaan);

  const tahunAwal = String(rowsPasokan[0].tahun);
  const tahunAkhir = String(rowsPasokan[rowsPasokan.length - 1].tahun);

  const best = cariAlphaGamma(rowsPasokan);
  const holt = best ? hitungHolt(rowsPasokan, best.alpha, best.gamma) : null;
  const ramalan = [];
  if (holt && !holt.errormonth) {
    for (let h = 1; h <= 12; h++) ramalan.push(holt.tahunfore[h]);
  }
  const [C1, C2, C3] = ramalan.length ? tigaBatas(ramalan) : tigaBatas(permintaan);

  const tahunTarget = Number(tahunAkhir) + 1;
  const rataRamalan = ramalan.length
    ? Math.round(ramalan.reduce((s, v) => s + v, 0) / ramalan.length)
    : null;

  const terakhirP = rowsPasokan[rowsPasokan.length - 1];
  const terakhirB = rowsPersediaan[rowsPersediaan.length - 1];
  const X = rataRamalan ?? (Number(terakhirP.des) || A2);
  const Y = Number(terakhirB.des) || B2;

  const pesan = ramalan.length
    ? `Parameter diisi dari data ${kabupaten} ${tahunAwal}–${tahunAkhir} dan ramalan Holt's ${tahunTarget} (alpha ${best.alpha}, gamma ${best.gamma}): X = rata-rata ramalan permintaan bulanan ${tahunTarget}, Y = persediaan Desember ${tahunAkhir}, C = rentang ramalan bulanan, A/B = persentil 10/50/90 data bulanan.`
    : `Parameter diisi dari data ${kabupaten} ${tahunAwal}–${tahunAkhir}. Klik Proses untuk menghitung pasokan.`;

  return {
    isian: {
      A1: tulisAngka(A1), A2: tulisAngka(A2), A3: tulisAngka(A3),
      B1: tulisAngka(B1), B2: tulisAngka(B2), B3: tulisAngka(B3),
      C1: tulisAngka(C1), C2: tulisAngka(C2), C3: tulisAngka(C3),
      X: tulisAngka(X), Y: tulisAngka(Y),
    },
    pesan,
  };
}

function isianKosong() {
  return Object.fromEntries(KOLOM.map((k) => [k, '']));
}

function simpanHasilFuzzy(req, res, b) {
  const balik = (type, message) => {
    req.session.flash = { type, message };
    return res.redirect('/?halaman=fuzzy');
  };
  const kabupaten = String(b.kabupaten ?? '').trim();
  if (!kabupaten) return balik('danger', 'Gagal menyimpan: kabupaten wajib dipilih.');
  const adaKab = db.prepare('SELECT 1 AS ok FROM kab WHERE kabupaten = ?').get(kabupaten);
  if (!adaKab) return balik('danger', 'Gagal menyimpan: kabupaten tidak ditemukan.');
  const isianSimpan = Object.fromEntries(KOLOM.map((k) => [k, String(b[k] ?? '').trim()]));
  const v = Object.fromEntries(KOLOM.map((k) => [k, isianSimpan[k] === '' ? NaN : bacaAngka(isianSimpan[k])]));
  const galat = periksa(isianSimpan, v);
  if (galat) return balik('danger', 'Gagal menyimpan: ' + galat.pesan);
  const hasil = hitungFuzzy(v);
  if (hasil.z === null || Number.isNaN(hasil.z)) {
    return balik('danger', 'Gagal menyimpan: hasil tidak bisa dihitung.');
  }
  const kolom = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3', 'X', 'Y'];
  const nilai = kolom.map((k) => v[k]);
  db.prepare(['INSERT INTO hasil_fuzzy (kabupaten,', kolom.join(', '), ', z)', 'VALUES (?,', kolom.map(() => '?').join(', '), ', ?)'].join(' '))
    .run(kabupaten, ...nilai, hasil.z);
  req.session.flash = { type: 'success', message: 'Hasil Fuzzy berhasil disimpan' };
  return res.redirect('/?halaman=hasilfuzzy');
}

module.exports = function fuzzy(req, res, render) {
  const aksi = getAksi(req);
  const b = req.body || {};
  const kab = db.prepare('SELECT kabupaten FROM kab ORDER BY id_kabupaten').all();

  if (aksi === 'simpan' && req.method === 'POST') {
    return simpanHasilFuzzy(req, res, b);
  }

  if (aksi === 'saran' && req.method === 'POST') {
    const kabupaten = String(b.saran_kabupaten ?? '').trim();
    const saran = kabupaten ? saranDariData(kabupaten) : null;
    if (!saran) {
      return render('fuzzy', {
        aksi,
        isian: isianKosong(),
        galat: { pesan: 'Data permintaan/persediaan untuk kabupaten tersebut tidak ditemukan.', salah: [] },
        hasil: null,
        kab,
        saranKabupaten: kabupaten,
        saran: null,
      });
    }
    return render('fuzzy', {
      aksi,
      isian: saran.isian,
      galat: null,
      hasil: null,
      kab,
      saranKabupaten: kabupaten,
      saran,
    });
  }

  const saranKabupaten = String(b.saran_kabupaten ?? '').trim();
  const isian = Object.fromEntries(KOLOM.map((k) => [k, String(b[k] ?? '').trim()]));

  if (aksi !== 'hitung' || req.method !== 'POST') {
    return render('fuzzy', { aksi, isian, galat: null, hasil: null, kab, saranKabupaten, saran: null });
  }

  const v = Object.fromEntries(KOLOM.map((k) => [k, isian[k] === '' ? NaN : bacaAngka(isian[k])]));
  for (const k of KOLOM) if (Number.isFinite(v[k])) isian[k] = tulisAngka(v[k]);

  const galat = periksa(isian, v);
  return render('fuzzy', {
    aksi,
    isian,
    galat,
    hasil: galat ? null : hitungFuzzy(v),
    kab,
    saranKabupaten,
    saran: null,
  });
};
