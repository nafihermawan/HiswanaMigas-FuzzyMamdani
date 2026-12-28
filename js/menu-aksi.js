// Menempatkan menu popover (titik tiga dan pilihan filter) di bawah tombolnya,
// atau di atas kalau ruang di bawah tidak cukup.
(function () {
  var MENU = '.menu-aksi, .pilih-isi';
  document.addEventListener('beforetoggle', function (e) {
    var menu = e.target;
    if (e.newState !== 'open' || !menu.matches(MENU)) return;
    var r = document.querySelector('[popovertarget="' + menu.id + '"]').getBoundingClientRect();
    var layar = document.documentElement;
    var keAtas = layar.clientHeight - r.bottom < 120;
    if (menu.matches('.pilih-isi')) {
      menu.style.left = r.left + 'px';
      menu.style.minWidth = r.width + 'px';
    } else {
      menu.style.right = layar.clientWidth - r.right + 'px';
    }
    menu.style.top = keAtas ? 'auto' : r.bottom + 4 + 'px';
    menu.style.bottom = keAtas ? layar.clientHeight - r.top + 4 + 'px' : 'auto';
    menu.style.maxHeight = (keAtas ? r.top : layar.clientHeight - r.bottom) - 16 + 'px';
  }, true);
  function tutup(e) {
    document.querySelectorAll(MENU).forEach(function (menu) {
      if (menu.matches(':popover-open') && !menu.contains(e.target)) menu.hidePopover();
    });
  }
  document.addEventListener('scroll', tutup, true);
  window.addEventListener('resize', function () { tutup({ target: null }); });
})();
