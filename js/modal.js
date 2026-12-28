// Modal berbasis <dialog>. Tombol pembuka: data-buka-modal="id". Tombol penutup: data-tutup-modal.
// data-isi (JSON) pada tombol pembuka mengisi form di dalam modal.
// Dialog dengan atribut data-langsung-buka terbuka saat halaman dimuat (mis. setelah gagal validasi).
(function () {
  // Mengisi form dari data baris yang diklik. Pilihan select dicocokkan tanpa membedakan huruf besar-kecil.
  function isiForm(form, isi, aksi) {
    form.action = aksi;
    Object.keys(isi).forEach(function (nama) {
      var el = form.elements[nama], nilai = String(isi[nama]);
      if (el.tagName === 'SELECT') {
        var cocok = Array.prototype.find.call(el.options, function (o) { return o.value.toLowerCase() === nilai.toLowerCase(); });
        if (!cocok) el.add(cocok = new Option(nilai, nilai));
        cocok.selected = true;
      } else {
        el.value = nilai;
      }
    });
  }

  document.addEventListener('click', function (e) {
    var buka = e.target.closest('[data-buka-modal]');
    if (buka) {
      e.preventDefault();
      var modal = document.getElementById(buka.dataset.bukaModal);
      if (buka.dataset.isi) isiForm(modal.querySelector('form'), JSON.parse(buka.dataset.isi), buka.href);
      var menu = buka.closest('[popover]');
      if (menu) menu.hidePopover();
      modal.showModal();
      return;
    }
    var tutup = e.target.closest('[data-tutup-modal]');
    if (tutup) tutup.closest('dialog').close();
  });
  document.querySelectorAll('dialog.modal-data').forEach(function (d) {
    d.addEventListener('close', function () {
      var pesan = d.querySelector('.notif');
      if (pesan) pesan.remove();
      d.querySelectorAll('[aria-invalid]').forEach(function (el) { el.removeAttribute('aria-invalid'); });
      // Supaya memuat ulang halaman tidak membuka modal lagi.
      history.replaceState(null, '', d.dataset.urlTutup);
    });
    if (d.hasAttribute('data-langsung-buka')) d.showModal();
  });
})();
