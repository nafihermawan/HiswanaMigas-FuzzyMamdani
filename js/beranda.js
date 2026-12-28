// Grafik permintaan per bulan di Beranda: tahun terbaru dibanding tahun sebelumnya.
(function () {
  var src = document.getElementById('tren-data');
  if (!src) return;
  var data = JSON.parse(src.textContent);
  var box = document.getElementById('tren');
  var svg = box.querySelector('svg');
  var tip = box.querySelector('.tip');
  var pilih = document.getElementById('tren-kab');
  var BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var WARNA = ['var(--ungu-terang)', 'var(--biru)'];
  var H = 280, KIRI = 48, KANAN = 12, ATAS = 12, BAWAH = 28;
  var aktif = null, geo = null;

  function angka(n) { return Number(n).toLocaleString('id-ID'); }
  function ringkas(n) {
    if (n >= 1e6) return (n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' jt';
    if (n >= 1e3) return (n / 1e3).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' rb';
    return angka(n);
  }
  function el(name, attrs, parent, text) {
    var e = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    parent.appendChild(e);
    return e;
  }
  function html(name, text, parent) {
    var e = document.createElement(name);
    e.textContent = text;
    parent.appendChild(e);
    return e;
  }
  function seri() {
    var g = data.groups[pilih.value];
    return data.years.map(function (y, i) {
      return { tahun: y, warna: WARNA[i], nilai: g.values[y] };
    }).filter(function (s) { return s.nilai; });
  }

  function gambar() {
    var W = svg.clientWidth;
    if (!W) return;
    var s = seri();
    svg.textContent = '';
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    var semua = [].concat.apply([], s.map(function (d) { return d.nilai; }));
    if (!semua.length) { geo = null; return; }
    var min = Math.min.apply(null, semua), max = Math.max.apply(null, semua);
    var kasar = ((max - min) || max || 1) / 4;
    var pangkat = Math.pow(10, Math.floor(Math.log10(kasar)));
    var langkah = [1, 2, 2.5, 5, 10].filter(function (m) { return m * pangkat >= kasar; })[0] * pangkat;
    var lo = Math.floor(min / langkah) * langkah, hi = Math.ceil(max / langkah) * langkah;
    if (hi === lo) hi = lo + langkah;
    function x(i) { return KIRI + 6 + i * (W - KIRI - KANAN - 6) / 11; }
    function y(v) { return ATAS + (hi - v) / (hi - lo) * (H - ATAS - BAWAH); }

    for (var v = lo; v <= hi + langkah / 2; v += langkah) {
      el('line', { x1: KIRI, x2: W, y1: y(v), y2: y(v), stroke: 'var(--garis)' }, svg);
      el('text', { x: KIRI - 8, y: y(v) + 4, 'text-anchor': 'end' }, svg, ringkas(v));
    }
    BULAN.forEach(function (b, i) {
      if (W < 440 && i % 2) return;
      el('text', { x: x(i), y: H - 6, 'text-anchor': 'middle' }, svg, b);
    });
    s.slice().reverse().forEach(function (d) {
      el('polyline', {
        points: d.nilai.map(function (n, i) { return x(i) + ',' + y(n); }).join(' '),
        fill: 'none', stroke: d.warna, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round',
      }, svg);
    });
    geo = { x: x, y: y, s: s, W: W, layer: el('g', {}, svg) };
    sorot(aktif);
  }

  function sorot(i) {
    aktif = i;
    if (!geo) return;
    geo.layer.textContent = '';
    tip.hidden = i === null;
    if (i === null) return;
    el('line', { x1: geo.x(i), x2: geo.x(i), y1: ATAS, y2: H - BAWAH, stroke: 'var(--teks-2)' }, geo.layer);
    tip.textContent = '';
    html('div', BULAN[i], tip);
    geo.s.forEach(function (d) {
      el('circle', { cx: geo.x(i), cy: geo.y(d.nilai[i]), r: 5, fill: d.warna, stroke: '#fff', 'stroke-width': 2 }, geo.layer);
      var r = html('div', '', tip);
      r.style.setProperty('--c', d.warna);
      html('b', angka(d.nilai[i]), r);
      r.appendChild(document.createTextNode(d.tahun));
    });
    var px = svg.getBoundingClientRect().left - box.getBoundingClientRect().left + geo.x(i);
    tip.style.left = (i > 5 ? px - tip.offsetWidth - 12 : px + 12) + 'px';
  }

  function perbarui() {
    var s = seri();
    var leg = box.querySelector('.legenda');
    leg.textContent = '';
    s.forEach(function (d) { html('span', d.tahun, leg).style.setProperty('--c', d.warna); });

    var t = document.getElementById('tren-tabel');
    t.textContent = '';
    var hr = t.createTHead().insertRow();
    html('th', 'Bulan', hr);
    s.forEach(function (d) { html('th', d.tahun, hr).className = 'angka'; });
    var tb = t.createTBody();
    BULAN.forEach(function (b, i) {
      var r = tb.insertRow();
      html('td', b, r);
      s.forEach(function (d) { html('td', angka(d.nilai[i]), r).className = 'angka'; });
    });
    aktif = null;
    tip.hidden = true;
    gambar();
  }

  function dariPointer(e) {
    if (!geo) return;
    var px = e.clientX - svg.getBoundingClientRect().left;
    var i = Math.round((px - geo.x(0)) / (geo.x(1) - geo.x(0)));
    sorot(Math.max(0, Math.min(11, i)));
  }
  svg.addEventListener('pointermove', dariPointer);
  svg.addEventListener('pointerdown', dariPointer);
  svg.addEventListener('pointerleave', function () { sorot(null); });
  svg.addEventListener('blur', function () { sorot(null); });
  svg.addEventListener('keydown', function (e) {
    var arah = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!arah) return;
    e.preventDefault();
    sorot(aktif === null ? (arah > 0 ? 0 : 11) : Math.max(0, Math.min(11, aktif + arah)));
  });
  pilih.addEventListener('change', perbarui);
  window.addEventListener('resize', gambar);
  if (window.ResizeObserver) new ResizeObserver(gambar).observe(box);
  perbarui();
})();
