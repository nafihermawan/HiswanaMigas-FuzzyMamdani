// Semua pesan error tampil sebagai popup.
// 1. Pesan dari server: elemen .notif.gagal di halaman dipindah ke popup (data-tetap: tetap ada juga di halaman).
// 2. Kolom wajib yang kosong: menggantikan balon bawaan browser.
// Dimuat setelah modal.js, supaya popup berada di atas modal input yang sedang terbuka.
(function () {
  var fokus = null;
  var popup = document.createElement('dialog');
  popup.className = 'popup-galat';
  popup.setAttribute('role', 'alertdialog');
  popup.setAttribute('aria-labelledby', 'popup-galat-judul');
  popup.setAttribute('aria-describedby', 'popup-galat-isi');
  popup.innerHTML = '<span class="tanda" aria-hidden="true">!</span><h2 id="popup-galat-judul"></h2>'
    + '<div id="popup-galat-isi"></div><button type="button" class="tombol utama" autofocus>Mengerti</button>';
  document.body.appendChild(popup);
  popup.querySelector('button').addEventListener('click', function () { popup.close(); });
  popup.addEventListener('close', function () { if (fokus) fokus.focus(); });

  function tampilkan(pesan, kolom) {
    // "Gagal menyimpan: ..." dipisah menjadi judul dan isi.
    var judul = 'Periksa kembali';
    pesan = pesan.map(function (p) {
      var bagian = p.match(/^(Gagal [^:]+): ([\s\S]+)$/);
      if (!bagian) return p;
      judul = bagian[1];
      return bagian[2].charAt(0).toUpperCase() + bagian[2].slice(1);
    });
    popup.querySelector('h2').textContent = judul;
    popup.querySelector('#popup-galat-isi').replaceChildren.apply(popup.querySelector('#popup-galat-isi'), pesan.map(function (p) {
      var el = document.createElement('p');
      el.textContent = /[.!?]$/.test(p) ? p : p + '.';
      return el;
    }));
    fokus = kolom || null;
    if (!popup.open) popup.showModal();
  }

  function namaKolom(el) {
    var label = el.labels && el.labels[0] ? el.labels[0].textContent.trim() : el.name;
    var grup = el.closest('fieldset');
    var legend = grup && grup.querySelector('legend');
    return legend ? legend.textContent.trim() + ' (' + label + ')' : label;
  }

  function gabung(daftar) {
    var nama = daftar.map(namaKolom);
    var akhir = nama.pop();
    return nama.length ? nama.join(', ') + ' dan ' + akhir : akhir;
  }

  var salah = [];
  document.addEventListener('invalid', function (e) {
    e.preventDefault();
    e.target.setAttribute('aria-invalid', 'true');
    salah.push(e.target);
    if (salah.length > 1) return;
    // Browser mengirim satu event per kolom. Tunggu semuanya, lalu tampilkan satu popup.
    setTimeout(function () {
      var kosong = salah.filter(function (el) { return el.validity.valueMissing; });
      var lain = salah.filter(function (el) { return !el.validity.valueMissing; });
      var pesan = [];
      if (kosong.length === 1) pesan.push(namaKolom(kosong[0]) + ' wajib diisi.');
      if (kosong.length > 1 && kosong.length <= 3) pesan.push(gabung(kosong) + ' wajib diisi.');
      if (kosong.length > 3) pesan.push('Masih ada ' + kosong.length + ' kolom yang kosong.');
      if (lain.length) pesan.push('Isi dengan angka bulat tanpa titik atau koma: ' + gabung(lain) + '.');
      tampilkan(pesan, salah[0]);
      salah = [];
    });
  }, true);
  document.addEventListener('input', function (e) { e.target.removeAttribute('aria-invalid'); });

  var dariServer = Array.from(document.querySelectorAll('.notif.gagal'));
  if (dariServer.length) {
    var modal = document.querySelector('dialog.modal-data[open]');
    var kolom = document.querySelector('[aria-invalid]')
      || (modal || document.querySelector('.app-body')).querySelector('[autofocus]');
    tampilkan(dariServer.map(function (el) { return el.textContent.trim(); }), kolom);
    dariServer.forEach(function (el) { if (!el.hasAttribute('data-tetap')) el.remove(); });
  }
})();
