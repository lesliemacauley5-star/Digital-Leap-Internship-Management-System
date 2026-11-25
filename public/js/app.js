// Minimal client-side interactions: light/dark theme toggle + mobile sidebar drawer.
(function () {
  var root = document.documentElement;
  var saved = localStorage.getItem('leap-theme');
  if (saved === 'dark' || saved === 'light') {
    root.setAttribute('data-theme', saved);
  }

  document.addEventListener('DOMContentLoaded', function () {
    var toggles = document.querySelectorAll('[data-theme-toggle]');
    function syncLabels() {
      var isDark = root.getAttribute('data-theme') === 'dark';
      toggles.forEach(function (btn) {
        btn.textContent = isDark ? 'Light mode' : 'Dark mode';
        btn.setAttribute('aria-pressed', String(isDark));
      });
    }
    syncLabels();

    toggles.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        localStorage.setItem('leap-theme', next);
        syncLabels();
      });
    });

    var menuBtn = document.querySelector('[data-menu-toggle]');
    var sidebar = document.querySelector('.sidebar');
    if (menuBtn && sidebar) {
      menuBtn.addEventListener('click', function () {
        sidebar.classList.toggle('open');
      });
    }
  });
})();
