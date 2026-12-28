const NAMABULAN = {
  1: 'Januari', 2: 'februari', 3: 'Maret', 4: 'April', 5: 'Mei', 6: 'Juni',
  7: 'Juli', 8: 'Agustus', 9: 'september', 10: 'Oktober', 11: 'Nopember', 12: 'Desember',
};

function sum(arr) {
  return arr.reduce((acc, v) => acc + Number(v), 0);
}

function hitungHolt(rows, alpha, gamma) {
  const data = rows.map((r) => [
    r.id_pasokan, r.nama_kab, r.tahun,
    r.jan, r.feb, r.mar, r.apr, r.mei, r.jun, r.jul, r.agu, r.sep, r.okt, r.nov, r.des,
  ]);

  const array = {};
  const years = [];
  let n = 0;
  let errormonth = '';
  const tahunterakhir = data[data.length - 1][2];

  for (const d of data) {
    years.push(d[2]);
    array[d[2]] = {};
    for (let m = 1; m <= 12; m++) {
      array[d[2]][m] = [n + m, d[2 + m], '', '', '', '', '', '', '', '', ''];
    }
    n += 12;
    for (let e = 3; e <= 14; e++) {
      if (d[e] == 0 || d[e] <= 0 || !d[e]) {
        errormonth = 'Bulan - ' + NAMABULAN[e - 2] + ' Tahun ' + d[2];
        break;
      }
    }
  }

  if (errormonth !== '') return { errormonth };

  const avoedbavall = [];
  let sse = 0;
  const minYear = Math.min(...years.map(Number));

  for (const ark of Object.keys(array)) {
    const ar = array[ark];
    if (Number(ark) === minYear) {
      let j = 1;
      for (let m = 1; m <= 12; m++) {
        const sbr = ar[m];
        let At = '';
        let Tt = '';
        let Ft = '';
        let Er = '';
        if (m === 1) {
          At = sbr[1];
          Tt = ((ar[2][1] - ar[1][1]) + (ar[4][1] - ar[3][1])) / 2;
        } else {
          At = alpha * ar[j][1] + (1 - alpha) * (ar[j - 1][2] + ar[j - 1][3]);
          Tt = gamma * (At - ar[j - 1][2]) + (1 - gamma) * ar[j - 1][3];
          Ft = ar[j - 1][2] + ar[j - 1][3];
          Er = sbr[1] - Ft;
          avoedbavall.push(Math.abs(Er / sbr[1]));
        }
        ar[m][2] = At;
        ar[m][3] = Tt;
        ar[m][4] = Ft;
        ar[m][5] = Er;
        sse += Er * Er;
        j++;
      }
    } else {
      const prev = array[String(Number(ark) - 1)];
      let j = 1;
      for (let m = 1; m <= 12; m++) {
        const sbr = ar[m];
        let At = '';
        let Tt = '';
        let Ft = '';
        let Er = '';
        if (m === 1) {
          At = alpha * ar[j][1] + (1 - alpha) * (prev[12][2] + prev[12][3]);
          Tt = gamma * (At - prev[12][2]) + (1 - gamma) * prev[12][3];
          Ft = prev[12][2] + prev[12][3];
          Er = sbr[1] - Ft;
          avoedbavall.push(Math.abs(Er / sbr[1]));
        } else {
          At = alpha * ar[j][1] + (1 - alpha) * (ar[j - 1][2] + ar[j - 1][3]);
          Tt = gamma * (At - ar[j - 1][2]) + (1 - gamma) * ar[j - 1][3];
          Ft = ar[j - 1][2] + ar[j - 1][3];
          Er = sbr[1] - Ft;
          avoedbavall.push(Math.abs(Er / sbr[1]));
        }
        ar[m][2] = At;
        ar[m][3] = Tt;
        ar[m][4] = Ft;
        ar[m][5] = Er;
        sse += Er * Er;
        j++;
      }
    }
  }

  const errorCount = avoedbavall.length;
  const mse = sse / errorCount;
  const mape = (sum(avoedbavall) / errorCount) * 100;

  const tahunfore = {};
  for (let ab = 1; ab <= 12; ab++) {
    tahunfore[ab] = array[tahunterakhir][12][2] + array[tahunterakhir][12][3] * ab;
  }

  return { array, n, sse, mse, mape, tahunfore, tahunterakhir, errormonth };
}

function cariAlphaGamma(rows, opsi = {}) {
  const step = typeof opsi === 'number' ? opsi : (opsi.step || 0.05);
  let kriteria = opsi.kriteria === 'holdout' ? 'holdout' : 'mape';
  if (kriteria === 'holdout' && rows.length < 2) kriteria = 'mape';

  let best = null;

  const consider = (alpha, gamma) => {
    const res = hitungHolt(rows, alpha, gamma);
    if (res.errormonth) return;
    let skor = res.mape;
    if (kriteria === 'holdout') {
      const uji = validasiHoldout(rows, alpha, gamma);
      if (!uji) return;
      skor = uji.mape;
    }
    if (!best || skor < best.skor) {
      best = { alpha, gamma, skor, mape: res.mape, sse: res.sse, mse: res.mse };
    }
  };

  const n = Math.round(1 / step);
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= n; j++) {
      consider(Number((i * step).toFixed(2)), Number((j * step).toFixed(2)));
    }
  }
  if (!best) return null;

  const centerAlpha = best.alpha;
  const centerGamma = best.gamma;
  const fine = 0.01;
  for (let da = -4; da <= 4; da++) {
    for (let dg = -4; dg <= 4; dg++) {
      const alpha = Number(Math.min(1, Math.max(0, centerAlpha + da * fine)).toFixed(2));
      const gamma = Number(Math.min(1, Math.max(0, centerGamma + dg * fine)).toFixed(2));
      consider(alpha, gamma);
    }
  }

  return { ...best, kriteria, holdout: validasiHoldout(rows, best.alpha, best.gamma) };
}

function validasiHoldout(rows, alpha, gamma) {
  if (rows.length < 2) return null;

  const latih = rows.slice(0, -1);
  const uji = rows[rows.length - 1];
  const hasilLatih = hitungHolt(latih, alpha, gamma);
  if (hasilLatih.errormonth) return null;
  if (Number(uji.tahun) !== Number(hasilLatih.tahunterakhir) + 1) return null;

  const BULAN = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'];
  let sse = 0;
  let totalPersen = 0;
  for (let i = 0; i < 12; i++) {
    const aktual = Number(uji[BULAN[i]]);
    if (!(aktual > 0)) return null;
    const ramalan = hasilLatih.tahunfore[i + 1];
    const err = aktual - ramalan;
    sse += err * err;
    totalPersen += Math.abs(err / aktual);
  }

  return {
    tahun: String(uji.tahun),
    tahunLatih: String(hasilLatih.tahunterakhir),
    mape: (totalPersen / 12) * 100,
    mse: sse / 12,
  };
}

module.exports = { hitungHolt, cariAlphaGamma, validasiHoldout };
