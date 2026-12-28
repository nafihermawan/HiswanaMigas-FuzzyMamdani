// Hasil Double Exponensial: klik baris untuk membuka atau menutup rincian per bulan.
$(function () {
  if (!document.getElementById('tabel')) return;
  var tabel = $('#tabel').DataTable();
  $('#tabel tbody').on('click', 'tr[data-rincian]', function (e) {
    if ($(e.target).closest('.titik-tiga, .menu-aksi').length) return;
    var baris = tabel.row(this);
    var buka = !baris.child.isShown();
    if (buka) {
      baris.child(document.getElementById(this.dataset.rincian).innerHTML, 'rincian').show();
    } else {
      baris.child.hide();
    }
    $(this).toggleClass('terbuka', buka).find('.buka').attr('aria-expanded', buka);
  });
});
