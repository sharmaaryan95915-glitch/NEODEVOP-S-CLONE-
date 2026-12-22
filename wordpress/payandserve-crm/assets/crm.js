/* Small enhancements; every form also works without JavaScript. */
(function () {
  'use strict';

  // Mobile menu
  var sidebar = document.getElementById('sidebar');
  var scrim = document.querySelector('.scrim');
  var toggle = document.querySelector('[data-menu-toggle]');
  function setMenu(open) {
    if (!sidebar) return;
    sidebar.classList.toggle('open', open);
    if (scrim) scrim.hidden = !open;
    if (toggle) toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  if (toggle) toggle.addEventListener('click', function () { setMenu(!sidebar.classList.contains('open')); });
  document.querySelectorAll('[data-menu-close]').forEach(function (el) { el.addEventListener('click', function () { setMenu(false); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });

  // Show / hide password
  document.querySelectorAll('[data-toggle-password]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var input = btn.parentNode.querySelector('input');
      var show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      var icons = btn.querySelectorAll('[data-eye]');
      if (icons.length) {
        icons.forEach(function (i) { i.hidden = (i.getAttribute('data-eye') === 'off') !== show; });
        btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      } else {
        btn.textContent = show ? 'Hide' : 'Show';
      }
    });
  });

  // Confirm risky actions
  document.querySelectorAll('[data-confirm]').forEach(function (el) {
    el.addEventListener('click', function (e) { if (!window.confirm(el.getAttribute('data-confirm'))) e.preventDefault(); });
  });

  // Prevent double submits
  document.querySelectorAll('form[method=post]').forEach(function (form) {
    form.addEventListener('submit', function () {
      setTimeout(function () { form.querySelectorAll('button[type=submit]').forEach(function (b) { b.disabled = true; }); }, 0);
    });
  });

  // Star rating: light up stars up to the chosen one
  document.querySelectorAll('.star-input').forEach(function (group) {
    var labels = group.querySelectorAll('label[for^="rating-"]');
    function paint() {
      var checked = group.querySelector('input:checked');
      var n = checked && checked.value ? parseInt(checked.value, 10) : 0;
      labels.forEach(function (l) {
        var v = parseInt(l.getAttribute('for').replace('rating-', ''), 10);
        l.classList.toggle('lit', v > 0 && v <= n);
      });
    }
    group.addEventListener('change', paint);
    paint();
  });

  // Stage: hint text, and the follow-up date (required, optional or hidden)
  document.querySelectorAll('.stage-fields').forEach(function (box) {
    var meta = JSON.parse(box.getAttribute('data-stages') || '{}');
    var select = box.querySelector('[data-stage-select]');
    var follow = box.querySelector('[data-follow-up]');
    if (!select || !follow) return;
    function update() {
      var m = meta[select.value] || {};
      var field = select.closest('.field');
      var hint = field.querySelector('.hint');
      if (hint) hint.textContent = m.hint || '';
      follow.hidden = !!m.closed;
      var fhint = follow.querySelector('.hint');
      if (fhint) fhint.textContent = m.needs_date ? 'Required for ' + m.label + '.' : 'Optional. It shows on the dashboard on that day.';
      var input = follow.querySelector('input');
      if (input) input.required = !!m.needs_date;
    }
    select.addEventListener('change', update);
    update();
  });

  // Add employee: show manager / team only for the roles that use them
  var role = document.querySelector('[data-role-select]');
  if (role) {
    var update = function () {
      document.querySelectorAll('[data-for-role]').forEach(function (el) {
        el.hidden = el.getAttribute('data-for-role').split(' ').indexOf(role.value) === -1;
      });
    };
    role.addEventListener('change', update);
    update();
  }
})();

// Manager assignment: save as soon as a manager is picked (the Save button stays for no-JS use).
(function () {
  document.querySelectorAll('form[data-autosubmit] select').forEach(function (sel) {
    sel.addEventListener('change', function () { sel.form.requestSubmit ? sel.form.requestSubmit() : sel.form.submit(); });
  });
})();
