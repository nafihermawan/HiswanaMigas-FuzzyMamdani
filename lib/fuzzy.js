const { round } = require('./helpers');

function hitungFuzzy(v) {
  const { A1, A2, A3, B1, B2, B3, C1, C2, C3, X, Y } = v;

  const permrendah = X <= A1 ? 1 : X < A2 ? round((A2 - X) / (A2 - A1), 3) : 0;
  const permsedang = X <= A1 || X >= A3 ? 0
    : X <= A2 ? round((X - A1) / (A2 - A1), 3)
    : round((A3 - X) / (A3 - A2), 3);
  const permtinggi = X <= A2 ? 0 : X < A3 ? round((X - A2) / (A3 - A2), 3) : 1;

  const persrendah = Y <= B1 ? 1 : Y < B2 ? round((B2 - Y) / (B2 - B1), 3) : 0;
  const perssedang = Y <= B1 || Y >= B3 ? 0
    : Y <= B2 ? round((Y - B1) / (B2 - B1), 3)
    : round((B3 - Y) / (B3 - B2), 3);
  const perstinggi = Y <= B2 ? 0 : Y < B3 ? round((Y - B2) / (B3 - B2), 3) : 1;

  const P1 = Math.min(permrendah, persrendah);
  const P2 = Math.min(permrendah, perssedang);
  const P3 = Math.min(permrendah, perstinggi);
  const P4 = Math.min(permsedang, persrendah);
  const P5 = Math.min(permsedang, perssedang);
  const P6 = Math.min(permsedang, perstinggi);
  const P7 = Math.min(permtinggi, persrendah);
  const P8 = Math.min(permtinggi, perssedang);
  const P9 = Math.min(permtinggi, perstinggi);

  const strengthSedikit = Math.max(P1, P2, P3, P6);
  const strengthSedang = Math.max(P4, P5, P9);
  const strengthBanyak = Math.max(P7, P8);

  const muSedikit = (z) => {
    if (z <= C1) return 1;
    if (z >= C2) return 0;
    return (C2 - z) / (C2 - C1);
  };
  const muSedang = (z) => {
    if (z <= C1 || z >= C3) return 0;
    if (z <= C2) return (z - C1) / (C2 - C1);
    return (C3 - z) / (C3 - C2);
  };
  const muBanyak = (z) => {
    if (z <= C2) return 0;
    if (z >= C3) return 1;
    return (z - C2) / (C3 - C2);
  };
  const outSets = [];
  if (strengthSedikit > 0) {
    const plateauEnd = C2 - strengthSedikit * (C2 - C1);
    outSets.push({
      points: [[C1, strengthSedikit], [plateauEnd, strengthSedikit], [C2, 0], [C3, 0]],
      value: (z) => Math.min(strengthSedikit, muSedikit(z)),
    });
  }
  if (strengthSedang > 0) {
    const plateauStart = C1 + strengthSedang * (C2 - C1);
    const plateauEnd = C3 - strengthSedang * (C3 - C2);
    outSets.push({
      points: [[C1, 0], [plateauStart, strengthSedang], [plateauEnd, strengthSedang], [C3, 0]],
      value: (z) => Math.min(strengthSedang, muSedang(z)),
    });
  }
  if (strengthBanyak > 0) {
    const plateauStart = C2 + strengthBanyak * (C3 - C2);
    outSets.push({
      points: [[C1, 0], [C2, 0], [plateauStart, strengthBanyak], [C3, strengthBanyak]],
      value: (z) => Math.min(strengthBanyak, muBanyak(z)),
    });
  }

  const aggregate = (z) => outSets.reduce((acc, set) => Math.max(acc, set.value(z)), 0);

  const knots = [C1, C3];
  const segments = [];
  for (const set of outSets) {
    for (const [z] of set.points) knots.push(z);
    for (let i = 0; i < set.points.length - 1; i++) {
      const [z0, v0] = set.points[i];
      const [z1, v1] = set.points[i + 1];
      if (z1 > z0) segments.push({ z0, z1, v0, v1, slope: (v1 - v0) / (z1 - z0) });
    }
  }
  for (let i = 0; i < segments.length; i++) {
    for (let j = i + 1; j < segments.length; j++) {
      const a = segments[i];
      const b = segments[j];
      const slopeDiff = a.slope - b.slope;
      if (Math.abs(slopeDiff) < 1e-12) continue;
      const z = ((b.v0 - b.slope * b.z0) - (a.v0 - a.slope * a.z0)) / slopeDiff;
      const lo = Math.max(a.z0, b.z0);
      const hi = Math.min(a.z1, b.z1);
      if (z > lo && z < hi) knots.push(z);
    }
  }

  knots.sort((a, b) => a - b);
  const uniqueKnots = knots.filter((z, i) => i === 0 || z - knots[i - 1] > 1e-9);

  let numerator = 0;
  let denominator = 0;
  for (let i = 0; i < uniqueKnots.length - 1; i++) {
    const a = uniqueKnots[i];
    const b = uniqueKnots[i + 1];
    if (b - a < 1e-12) continue;
    const mid = (a + b) / 2;
    const ma = aggregate(a);
    const mm = aggregate(mid);
    const mb = aggregate(b);
    denominator += ((b - a) * (ma + mb)) / 2;
    numerator += ((b - a) * (a * ma + 4 * mid * mm + b * mb)) / 6;
  }

  const z = denominator > 0 ? numerator / denominator : null;

  const aturan = [
    { kode: 'P1', teks: 'Permintaan Rendah + Persediaan Sedikit → Pasokan Sedikit', nilai: P1 },
    { kode: 'P2', teks: 'Permintaan Rendah + Persediaan Sedang → Pasokan Sedikit', nilai: P2 },
    { kode: 'P3', teks: 'Permintaan Rendah + Persediaan Banyak → Pasokan Sedikit', nilai: P3 },
    { kode: 'P4', teks: 'Permintaan Sedang + Persediaan Sedikit → Pasokan Sedang', nilai: P4 },
    { kode: 'P5', teks: 'Permintaan Sedang + Persediaan Sedang → Pasokan Sedang', nilai: P5 },
    { kode: 'P6', teks: 'Permintaan Sedang + Persediaan Banyak → Pasokan Sedikit', nilai: P6 },
    { kode: 'P7', teks: 'Permintaan Tinggi + Persediaan Sedikit → Pasokan Banyak', nilai: P7 },
    { kode: 'P8', teks: 'Permintaan Tinggi + Persediaan Sedang → Pasokan Banyak', nilai: P8 },
    { kode: 'P9', teks: 'Permintaan Tinggi + Persediaan Banyak → Pasokan Sedang', nilai: P9 },
  ];

  return { permrendah, permsedang, permtinggi, persrendah, perssedang, perstinggi, z, aturan };
}

module.exports = { hitungFuzzy };
