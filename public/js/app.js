// Friendly mobile-first interactions: theme memory, time-of-day greeting,
// show/hide password, "More" sheet, Daily Log 4-step wizard with localStorage
// autosave & mood emoji picker, gentle confetti celebration, toasts & pull-to-refresh.
(function () {
  var root = document.documentElement;
  var savedTheme = localStorage.getItem('leap-theme');
  if (savedTheme === 'dark' || savedTheme === 'light') {
    root.setAttribute('data-theme', savedTheme);
  }

  function showToast(message, tone) {
    var stack = document.getElementById('toast-stack');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'toast-stack';
      stack.className = 'toast-stack';
      document.body.appendChild(stack);
    }
    var el = document.createElement('div');
    el.className = 'toast ' + (tone || 'info');
    el.setAttribute('role', 'status');
    el.textContent = message;
    stack.appendChild(el);
    setTimeout(function () { el.remove(); }, 3200);
  }

  // Gentle confetti burst on log submission / milestone (respects prefers-reduced-motion)
  function launchConfetti() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var canvas = document.createElement('canvas');
    canvas.id = 'confetti-canvas';
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    document.body.appendChild(canvas);
    var ctx = canvas.getContext('2d');
    var colors = ['#E10600', '#12A594', '#F5A623', '#3B82F6', '#7C6CF0', '#22A06B'];
    var pieces = [];
    for (var i = 0; i < 42; i++) {
      pieces.push({
        x: Math.random() * canvas.width,
        y: -10 - Math.random() * 60,
        r: 4 + Math.random() * 4,
        vx: (Math.random() - 0.5) * 3,
        vy: 2.5 + Math.random() * 3.5,
        color: colors[i % colors.length],
        life: 0,
      });
    }
    var frames = 0;
    function tick() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pieces.forEach(function (p) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.08;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      });
      frames++;
      if (frames < 65) requestAnimationFrame(tick);
      else canvas.remove();
    }
    requestAnimationFrame(tick);
  }

  document.addEventListener('DOMContentLoaded', function () {
    // 1. Light / dark mode toggle
    var toggles = document.querySelectorAll('[data-theme-toggle]');
    function syncThemeLabels() {
      var isDark = root.getAttribute('data-theme') === 'dark';
      toggles.forEach(function (btn) {
        btn.textContent = isDark ? 'Light mode' : 'Dark mode';
        btn.setAttribute('aria-pressed', String(isDark));
      });
    }
    syncThemeLabels();
    toggles.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        localStorage.setItem('leap-theme', next);
        syncThemeLabels();
      });
    });

    // 2. Time-of-day friendly greeting ("Good morning, Leslie")
    var greetEl = document.querySelector('[data-greeting]');
    if (greetEl) {
      var hr = new Date().getHours();
      var prefix = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
      var firstName = greetEl.getAttribute('data-greeting') || '';
      greetEl.textContent = prefix + (firstName ? ', ' + firstName : '');
    }

    // 3. Show / hide password toggle on login & register
    document.querySelectorAll('[data-pw-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = document.getElementById(btn.getAttribute('data-pw-toggle'));
        if (!target) return;
        var show = target.type === 'password';
        target.type = show ? 'text' : 'password';
        btn.textContent = show ? 'Hide' : 'Show';
      });
    });

    // 4. "More" bottom sheet
    var sheet = document.getElementById('more-sheet');
    var backdrop = document.getElementById('sheet-backdrop');
    function closeSheet() {
      if (sheet) sheet.classList.remove('open');
      if (backdrop) backdrop.classList.remove('open');
    }
    document.querySelectorAll('[data-open-more]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (sheet) sheet.classList.add('open');
        if (backdrop) backdrop.classList.add('open');
      });
    });
    if (backdrop) backdrop.addEventListener('click', closeSheet);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });

    // 5. Trigger celebration confetti if a log was just submitted
    if (document.querySelector('[data-celebrate="true"]')) {
      launchConfetti();
    }

    // 6. Daily Log 4-Step Wizard + localStorage draft autosave + Mood picker
    var wizard = document.getElementById('log-wizard');
    if (wizard) {
      var panes = wizard.querySelectorAll('.wizard-pane');
      var pills = wizard.querySelectorAll('.wizard-step-pill');
      var stepLabel = document.getElementById('wizard-step-label');
      var prevBtn = document.getElementById('wizard-prev');
      var nextBtn = document.getElementById('wizard-next');
      var current = 0;

      function renderStep() {
        panes.forEach(function (p, i) { p.classList.toggle('active', i === current); });
        pills.forEach(function (p, i) {
          p.classList.toggle('done', i < current);
          p.classList.toggle('current', i === current);
        });
        if (stepLabel) stepLabel.textContent = 'Step ' + (current + 1) + ' of ' + panes.length;
        if (prevBtn) prevBtn.style.visibility = current === 0 ? 'hidden' : 'visible';
        if (nextBtn) nextBtn.style.display = current === panes.length - 1 ? 'none' : 'inline-flex';
      }
      renderStep();

      if (prevBtn) prevBtn.addEventListener('click', function () { if (current > 0) { current--; renderStep(); } });
      if (nextBtn) nextBtn.addEventListener('click', function () { if (current < panes.length - 1) { current++; renderStep(); } });

      // Mood emoji selection (writes friendly tag into own_performance so DB stays untouched)
      var perfField = document.getElementById('own_performance');
      wizard.querySelectorAll('.mood-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          wizard.querySelectorAll('.mood-btn').forEach(function (b) { b.classList.remove('selected'); });
          btn.classList.add('selected');
          var mood = btn.getAttribute('data-mood');
          if (perfField && !perfField.value.includes(mood)) {
            perfField.value = mood + ' — ' + perfField.value.replace(/^\[Mood:[^\]]+\]\s*—?\s*/, '');
          }
          showToast('Mood noted: ' + btn.textContent.trim(), 'info');
        });
      });

      // LocalStorage draft autosave (only on new entry form)
      var draftKey = wizard.getAttribute('data-draft-key');
      if (draftKey) {
        try {
          var saved = JSON.parse(localStorage.getItem(draftKey) || 'null');
          if (saved) {
            Object.keys(saved).forEach(function (k) {
              var input = wizard.querySelector('[name="' + k + '"]');
              if (input && !input.value) input.value = saved[k];
            });
          }
        } catch (e) { /* ignore corrupt draft */ }

        var timer = null;
        wizard.addEventListener('input', function () {
          clearTimeout(timer);
          timer = setTimeout(function () {
            var data = {};
            wizard.querySelectorAll('input[name], textarea[name]').forEach(function (el) {
              if (el.name !== '_csrf') data[el.name] = el.value;
            });
            localStorage.setItem(draftKey, JSON.stringify(data));
            showToast('Draft saved automatically', 'info');
          }, 900);
        });

        wizard.addEventListener('submit', function () {
          localStorage.removeItem(draftKey);
        });
      }
    }

    // 7. Pull-to-refresh gesture on mobile lists
    var ptr = document.getElementById('ptr-banner');
    if (ptr) {
      var startY = 0;
      window.addEventListener('touchstart', function (e) {
        if (window.scrollY === 0 && e.touches.length === 1) startY = e.touches[0].clientY;
      }, { passive: true });
      window.addEventListener('touchmove', function (e) {
        if (startY && e.touches[0].clientY - startY > 70 && window.scrollY === 0) {
          ptr.classList.add('visible');
        }
      }, { passive: true });
      window.addEventListener('touchend', function () {
        if (ptr.classList.contains('visible')) {
          ptr.textContent = 'Refreshing…';
          window.location.reload();
        }
        startY = 0;
      });
    }
  });
})();
