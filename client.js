// Tarayıcı betiği (build.mjs bunu dist/site.js olarak yazar; başına renderTalks fonksiyonu eklenir).
// initSite() birden fazla kez çağrılabilir (yalnızca önizleme sayfası içeriği değiştirince gerekir).
function initSite() {
  'use strict';
  var html = document.documentElement;

  // ---------- Mobil menü (klavye ve ekran okuyucu uyumlu) ----------
  var btn = document.getElementById('menu-btn');
  var nav = document.getElementById('site-nav');
  var setOpen = function (open) {
    var b = document.getElementById('menu-btn'), n = document.getElementById('site-nav');
    if (!b || !n) return;
    b.setAttribute('aria-expanded', open ? 'true' : 'false');
    n.classList.toggle('open', open);
    var label = b.querySelector('.menu-label');
    if (label) label.textContent = open ? b.getAttribute('data-close') : b.getAttribute('data-open');
  };
  if (btn && nav) {
    btn.addEventListener('click', function () { setOpen(btn.getAttribute('aria-expanded') !== 'true'); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false); });
  }
  if (!window.__siteDocListeners) {
    window.__siteDocListeners = true;
    document.addEventListener('keydown', function (e) {
      var b = document.getElementById('menu-btn');
      if (e.key === 'Escape' && b && b.getAttribute('aria-expanded') === 'true') { setOpen(false); b.focus(); }
    });
    document.addEventListener('click', function (e) {
      var b = document.getElementById('menu-btn');
      if (b && b.getAttribute('aria-expanded') === 'true' && !e.target.closest('.site-header')) setOpen(false);
    });
    var wide = window.matchMedia('(min-width: 961px)');
    var onWide = function () { if (wide.matches) setOpen(false); };
    if (wide.addEventListener) wide.addEventListener('change', onWide); else wide.addListener(onWide);
  }

  // ---------- Etkinlikler: build'den sonra tarih geçtiyse bölümleri yeniden sınıflandır ----------
  var dataEl = document.getElementById('talks-data');
  var roots = document.querySelectorAll('[data-talks]');
  if (dataEl && roots.length && typeof renderTalks === 'function') {
    try {
      var d = JSON.parse(dataEl.textContent);
      var today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date());
      Array.prototype.forEach.call(roots, function (root) {
        var r = renderTalks(d.talks, d.ui, today, root.getAttribute('data-talks'));
        if (r.signature !== root.getAttribute('data-sig')) {
          root.innerHTML = r.html;
          root.setAttribute('data-sig', r.signature);
        }
      });
    } catch (err) { /* build'in ürettiği HTML olduğu gibi kalır */ }
  }

  // ---------- Kaydırınca görünme animasyonu ----------
  var els = Array.prototype.slice.call(document.querySelectorAll('.reveal:not(.in)'));
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (els.length && !reduce && 'IntersectionObserver' in window) {
    html.classList.add('reveal-ready');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting || e.boundingClientRect.top < 0) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    els.forEach(function (el) { io.observe(el); });
  }

  // ---------- İletişim formu (Doğrudan Gmail yeni mesaj sekmesi) ----------
  var form = document.getElementById('contact-form');
  var statusEl = document.getElementById('form-status');
  if (form && statusEl) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var nameInput = document.getElementById('cf-name');
      var emailInput = document.getElementById('cf-email');
      var msgInput = document.getElementById('cf-message');
      var name = nameInput ? nameInput.value.trim() : '';
      var email = emailInput ? emailInput.value.trim() : '';
      var msg = msgInput ? msgInput.value.trim() : '';
      var target = form.getAttribute('data-email') || 'cereneryilmaz34@gmail.com';
      var isEn = (document.documentElement.lang || 'tr').toLowerCase().indexOf('en') === 0;

      if (!name || !email || !msg) {
        statusEl.textContent = isEn
          ? 'Please fill in all fields before sending.'
          : 'Lütfen göndermeden önce tüm alanları doldurun.';
        return;
      }

      var subject = encodeURIComponent((isEn ? 'Website inquiry from ' : 'Web sitesi mesajı: ') + name);
      var body = encodeURIComponent(
        (isEn ? 'Name: ' : 'Ad Soyad: ') + name + '\n'
        + (isEn ? 'Email: ' : 'E-posta: ') + email + '\n\n'
        + msg
      );

      var isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
      var gmailUrl = 'https://mail.google.com/mail/?view=cm&fs=1'
        + '&to=' + encodeURIComponent(target)
        + '&su=' + subject
        + '&body=' + body;
      var mailtoUrl = 'mailto:' + encodeURIComponent(target)
        + '?subject=' + subject
        + '&body=' + body;

      if (isMobile) {
        statusEl.textContent = isEn
          ? 'Opening your mail app...'
          : 'E-posta uygulaması açılıyor...';
        window.location.href = mailtoUrl;
      } else {
        statusEl.textContent = isEn
          ? 'Opening Gmail compose in a new tab...'
          : 'Gmail yeni mesaj penceresi yeni sekmede açılıyor...';
        window.open(gmailUrl, '_blank', 'noopener,noreferrer');
      }
    });
  }
}
// ---------- Footer üstü E-posta butonu (Mobil: uygulama, Masaüstü: Gmail web) ----------
  var emailBtns = document.querySelectorAll('.js-email-btn');
  if (emailBtns.length) {
    var isMobileDevice = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
    Array.prototype.forEach.call(emailBtns, function (el) {
      el.addEventListener('click', function (e) {
        if (!isMobileDevice) return; // Masaüstünde normal Gmail yeni sekme linki çalışsın
        var target = el.getAttribute('data-email');
        if (!target) return;
        e.preventDefault();
        window.location.href = 'mailto:' + encodeURIComponent(target);
      });
    });
  }
initSite();
