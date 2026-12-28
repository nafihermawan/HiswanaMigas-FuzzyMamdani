const test = require('node:test');
const assert = require('node:assert/strict');
const { hitungHolt, cariAlphaGamma, validasiHoldout } = require('../lib/holt');

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'];

function row(id, nama_kab, tahun, values) {
  const out = { id_pasokan: id, nama_kab, tahun };
  MONTHS.forEach((m, i) => { out[m] = values[i]; });
  return out;
}

const sleman = [
  row(16, 'sleman', '2016', [946200, 902240, 970400, 909640, 919560, 950200, 1038040, 1014200, 949400, 935440, 1005840, 1042680]),
  row(27, 'sleman', '2017', [985000, 901800, 986080, 915880, 991280, 977480, 985000, 901800, 986080, 915880, 991280, 977480]),
];

test('Holt\'s: inisialisasi bulan pertama (S=Y, T rata-rata selisih)', () => {
  const res = hitungHolt(sleman, 0.2, 0.9);
  assert.equal(res.n, 24);
  assert.equal(res.tahunterakhir, '2017');

  const jan = res.array['2016'][1];
  assert.equal(jan[0], 1);
  assert.equal(jan[1], 946200);
  assert.equal(jan[2], 946200);
  assert.equal(jan[3], ((902240 - 946200) + (909640 - 970400)) / 2);
  assert.equal(jan[4], '');
  assert.equal(jan[5], '');
});

test('Holt\'s: langkah bulan kedua sesuai rumus', () => {
  const res = hitungHolt(sleman, 0.2, 0.9);
  const feb = res.array['2016'][2];
  // At = 0.2*902240 + 0.8*(946200 + (-52360))
  assert.ok(Math.abs(feb[2] - 895520) < 1e-6);
  // Tt = 0.9*(895520 - 946200) + 0.1*(-52360)
  assert.ok(Math.abs(feb[3] - -50848) < 1e-6);
  // Ft = St sebelumnya + bt sebelumnya
  assert.ok(Math.abs(feb[4] - 893840) < 1e-6);
  // Er = aktual - Ft
  assert.ok(Math.abs(feb[5] - 8400) < 1e-6);
});

test('Holt\'s: SSE, MSE, dan MAPE (dibagi jumlah error valid n-1)', () => {
  const res = hitungHolt(sleman, 0.2, 0.9);
  assert.ok(Math.abs(res.sse - 130886919821.64844) < 0.01);
  assert.ok(Math.abs(res.mse - 5690735644.4195) < 0.01);
  assert.ok(Math.abs(res.mse - res.sse / res.n * (res.n / (res.n - 1))) < 0.01);
  assert.ok(Math.abs(res.mape - 6.6172) < 0.001);

  let sumAbs = 0;
  let count = 0;
  for (const [year, months] of Object.entries(res.array)) {
    for (const [month, am] of Object.entries(months)) {
      if (year === '2016' && month === '1') continue;
      sumAbs += Math.abs(am[5] / am[1]);
      count++;
    }
  }
  assert.equal(count, 23);
  assert.ok(Math.abs(res.mape - (sumAbs / count) * 100) < 1e-9);
});

test('Holt\'s: forecast memakai horizon 1..12 dengan tren akhir', () => {
  const res = hitungHolt(sleman, 0.2, 0.9);
  const lastS = res.array['2017'][12][2];
  const lastT = res.array['2017'][12][3];
  for (let h = 1; h <= 12; h++) {
    assert.ok(Math.abs(res.tahunfore[h] - (lastS + lastT * h)) < 1e-9);
  }
  assert.ok(Math.abs(res.tahunfore[1] - 983087.99) < 0.02);
  assert.ok(Math.abs(res.tahunfore[12] - 1143103.13) < 0.02);
});

test('Holt\'s: data linear sempurna menghasilkan error nol dan ramalan tepat', () => {
  const values = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120];
  const res = hitungHolt([row(1, 'a', '2020', values)], 0.5, 0.5);
  assert.equal(res.n, 12);
  assert.equal(res.sse, 0);
  assert.equal(res.mse, 0);
  assert.equal(res.mape, 0);
  for (let h = 1; h <= 12; h++) {
    assert.ok(Math.abs(res.tahunfore[h] - (120 + 10 * h)) < 1e-9);
  }
});

test('Holt\'s: menolak data yang punya bulan nol', () => {
  const values = [10, 0, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120];
  const res = hitungHolt([row(1, 'a', '2020', values)], 0.5, 0.5);
  assert.equal(res.errormonth, 'Bulan - februari Tahun 2020');
});

test('Holt\'s: validasi hold-out melatih tanpa tahun terakhir', () => {
  const res = validasiHoldout(sleman, 0.2, 0.9);
  assert.ok(res);
  assert.equal(res.tahun, '2017');
  assert.equal(res.tahunLatih, '2016');

  const latih = hitungHolt([sleman[0]], 0.2, 0.9);
  let total = 0;
  MONTHS.forEach((m, i) => {
    const aktual = sleman[1][m];
    total += Math.abs((aktual - latih.tahunfore[i + 1]) / aktual);
  });
  assert.ok(Math.abs(res.mape - (total / 12) * 100) < 1e-9);
});

test('Holt\'s: validasi hold-out butuh minimal dua tahun data', () => {
  assert.equal(validasiHoldout([sleman[0]], 0.2, 0.9), null);
});

test('Holt\'s: validasi hold-out data linear sempurna menghasilkan MAPE nol', () => {
  const tahun1 = Array.from({ length: 12 }, (_, i) => 10 * (i + 1));
  const tahun2 = Array.from({ length: 12 }, (_, i) => 10 * (i + 13));
  const res = validasiHoldout([row(1, 'a', '2020', tahun1), row(2, 'a', '2021', tahun2)], 0.5, 0.5);
  assert.ok(res);
  assert.equal(res.tahun, '2021');
  assert.ok(Math.abs(res.mape) < 1e-9);
});

test('Holt\'s: pencarian alpha/gamma terbaik memilih MAPE terkecil', () => {
  const best = cariAlphaGamma(sleman);
  assert.ok(best);
  assert.ok(best.alpha >= 0 && best.alpha <= 1);
  assert.ok(best.gamma >= 0 && best.gamma <= 1);

  const re = hitungHolt(sleman, best.alpha, best.gamma);
  assert.ok(Math.abs(re.mape - best.mape) < 1e-9);

  for (const [alpha, gamma] of [[0.2, 0.9], [0.5, 0.5], [0.1, 0.1], [0.2, 0.2], [0.3, 0.1]]) {
    const other = hitungHolt(sleman, alpha, gamma);
    assert.ok(best.mape <= other.mape + 1e-12, `lebih buruk dari ${alpha}/${gamma}`);
  }
});

test('Holt\'s: pencarian dengan kriteria hold-out memilih MAPE uji terkecil', () => {
  const best = cariAlphaGamma(sleman, { kriteria: 'holdout' });
  assert.ok(best);
  assert.equal(best.kriteria, 'holdout');
  assert.ok(best.holdout);
  assert.equal(best.holdout.tahun, '2017');
  assert.ok(Math.abs(best.skor - best.holdout.mape) < 1e-9);

  for (const [alpha, gamma] of [[0.2, 0.9], [0.5, 0.5], [0.1, 0.1], [0.3, 0.1]]) {
    const uji = validasiHoldout(sleman, alpha, gamma);
    if (uji) assert.ok(best.skor <= uji.mape + 1e-12, `hold-out lebih buruk dari ${alpha}/${gamma}`);
  }
});
