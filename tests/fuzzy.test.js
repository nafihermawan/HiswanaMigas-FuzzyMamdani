const test = require('node:test');
const assert = require('node:assert/strict');
const { hitungFuzzy } = require('../lib/fuzzy');

const BASE = { A1: 100, A2: 300, A3: 500, B1: 50, B2: 150, B3: 250, C1: 100, C2: 200, C3: 300 };

test('Fuzzy: fungsi keanggotaan naik untuk Tinggi dan Banyak', () => {
  const res = hitungFuzzy({ ...BASE, X: 350, Y: 120 });
  assert.equal(res.permrendah, 0);
  assert.equal(res.permsedang, 0.75);
  assert.equal(res.permtinggi, 0.25);
  assert.equal(res.persrendah, 0.3);
  assert.equal(res.perssedang, 0.7);
  assert.equal(res.perstinggi, 0);
});

test('Fuzzy: nilai batas atas menghasilkan keanggotaan penuh', () => {
  assert.equal(hitungFuzzy({ ...BASE, X: 500, Y: 250 }).permtinggi, 1);
  assert.equal(hitungFuzzy({ ...BASE, X: 500, Y: 250 }).perstinggi, 1);
  assert.equal(hitungFuzzy({ ...BASE, X: 600, Y: 300 }).permtinggi, 1);
  assert.equal(hitungFuzzy({ ...BASE, X: 600, Y: 300 }).perstinggi, 1);
});

test('Fuzzy: mengembalikan 9 aturan dengan kekuatan rule', () => {
  const res = hitungFuzzy({ ...BASE, X: 200, Y: 100 });
  assert.equal(res.aturan.length, 9);
  assert.equal(res.aturan[0].kode, 'P1');
  assert.ok(Math.abs(res.aturan[0].nilai - 0.5) < 1e-9);
  assert.ok(Math.abs(res.aturan[3].nilai - 0.5) < 1e-9);
  assert.equal(res.aturan[8].nilai, 0);
});

test('Fuzzy: centroid pada himpunan segitiga utuh', () => {
  // Semua rendah: output "Sedikit" utuh, centroid = (2*C1 + C2) / 3
  const low = hitungFuzzy({ ...BASE, X: 100, Y: 50 });
  assert.ok(Math.abs(low.z - (2 * BASE.C1 + BASE.C2) / 3) < 1e-6);
  // Semua sedang: output "Sedang" utuh, centroid = C2
  const mid = hitungFuzzy({ ...BASE, X: 300, Y: 150 });
  assert.ok(Math.abs(mid.z - BASE.C2) < 1e-6);
  // Semua tinggi: rule "Tinggi + Banyak" -> "Sedang" utuh, centroid = C2
  const high = hitungFuzzy({ ...BASE, X: 500, Y: 250 });
  assert.ok(Math.abs(high.z - BASE.C2) < 1e-6);
});

test('Fuzzy: hasil sama dengan referensi Mamdani numerik', () => {
  const reference = (v, steps = 20000) => {
    const { A1, A2, A3, B1, B2, B3, C1, C2, C3, X, Y } = v;
    const up = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
    const down = (x, a, b) => Math.max(0, Math.min(1, (b - x) / (b - a)));
    const tri = (x, a, b, c) => (x <= a || x >= c ? 0 : x <= b ? (x - a) / (b - a) : (c - x) / (c - b));
    const r3 = (x) => Math.round(x * 1000) / 1000;
    const mR = r3(down(X, A1, A2));
    const mS = r3(tri(X, A1, A2, A3));
    const mT = r3(up(X, A2, A3));
    const pS = r3(down(Y, B1, B2));
    const pSed = r3(tri(Y, B1, B2, B3));
    const pB = r3(up(Y, B2, B3));
    const st = {
      sedikit: Math.max(Math.min(mR, pS), Math.min(mR, pSed), Math.min(mR, pB), Math.min(mS, pB)),
      sedang: Math.max(Math.min(mS, pS), Math.min(mS, pSed), Math.min(mT, pB)),
      banyak: Math.max(Math.min(mT, pS), Math.min(mT, pSed)),
    };
    const mu = (z) => Math.max(
      Math.min(st.sedikit, down(z, C1, C2)),
      Math.min(st.sedang, tri(z, C1, C2, C3)),
      Math.min(st.banyak, up(z, C2, C3)),
    );
    let num = 0;
    let den = 0;
    for (let i = 0; i < steps; i++) {
      const z = C1 + ((C3 - C1) * (i + 0.5)) / steps;
      const m = mu(z);
      num += z * m;
      den += m;
    }
    return den ? num / den : null;
  };

  const samples = [
    [200, 100], [500, 250], [350, 120], [600, 300], [100, 50],
    [150, 200], [450, 220], [250, 60], [0, 400], [300, 150],
  ];
  for (const [X, Y] of samples) {
    const input = { ...BASE, X, Y };
    const got = hitungFuzzy(input);
    assert.ok(Math.abs(got.z - reference(input)) < 0.02, `X=${X} Y=${Y}`);
  }
});

test('Fuzzy: centroid selalu di dalam domain output', () => {
  let seed = 42;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = 0; i < 100; i++) {
    const pts = () => {
      const a = [Math.floor(rnd() * 500) + 1, Math.floor(rnd() * 500) + 1, Math.floor(rnd() * 500) + 1]
        .sort((x, y) => x - y);
      return a[0] < a[1] && a[1] < a[2] ? a : null;
    };
    const A = pts();
    const B = pts();
    const C = pts();
    if (!A || !B || !C) continue;
    const res = hitungFuzzy({
      A1: A[0], A2: A[1], A3: A[2],
      B1: B[0], B2: B[1], B3: B[2],
      C1: C[0], C2: C[1], C3: C[2],
      X: rnd() * 700, Y: rnd() * 700,
    });
    assert.ok(Number.isFinite(res.z));
    assert.ok(res.z >= C[0] && res.z <= C[2]);
  }
});
