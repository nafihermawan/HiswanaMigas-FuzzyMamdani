// Filter kabupaten dan tahun (bisa pilih lebih dari satu) untuk tabel Data Permintaan dan Data Persediaan.
// Pilihan diingat selama tab terbuka, supaya tidak hilang setelah menyimpan perubahan.
$(function () {
  var kotak = document.getElementById('saring');
  if (!kotak) return;
  var tabel = $('#tabel').DataTable();
  var filter = Array.from(kotak.querySelectorAll('.pilih'));
  var reset = kotak.querySelector('.reset');
  var kunci = 'saring-ganda-' + kotak.dataset.halaman;

  document.querySelector('.tabel-atas').appendChild(kotak);
  kotak.hidden = false;

  function centang(f) { return Array.from(f.querySelectorAll('input')); }
  function terpilih(f) {
    return centang(f).filter(function (c) { return c.checked; }).map(function (c) { return c.value; });
  }

  function terapkan() {
    var nilai = filter.map(terpilih);
    filter.forEach(function (f, i) {
      var v = nilai[i];
      var pola = v.length ? '^\\s*(' + v.map($.fn.dataTable.util.escapeRegex).join('|') + ')\\s*$' : '';
      tabel.column(Number(f.dataset.kolom)).search(pola, true, false, true);
      f.querySelector('.pilih-nilai').textContent = !v.length ? 'Semua' : v.length <= 2 ? v.join(', ') : v.length + ' dipilih';
    });
    tabel.draw();
    reset.hidden = !nilai.some(function (v) { return v.length; });
    sessionStorage.setItem(kunci, JSON.stringify(nilai));
  }

  var simpanan = JSON.parse(sessionStorage.getItem(kunci) || '[]');
  filter.forEach(function (f, i) {
    centang(f).forEach(function (c) { c.checked = (simpanan[i] || []).includes(c.value); });
    f.addEventListener('change', terapkan);
  });
  reset.addEventListener('click', function () {
    filter.forEach(function (f) { centang(f).forEach(function (c) { c.checked = false; }); });
    terapkan();
    filter[0].querySelector('button').focus();
  });
  // Data baru harus langsung terlihat, jadi filter dilepas saat input data dikirim.
  document.querySelector('#modal-input form').addEventListener('submit', function () { sessionStorage.removeItem(kunci); });
  terapkan();
});
