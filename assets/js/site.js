// Comportamiento 2D del home: menú móvil, aparición al scroll y formulario.
// No depende de la escena 3D: si ésta falla, todo esto sigue funcionando.
(function () {
  'use strict';
  document.documentElement.classList.remove('no-js');

  // ── Menú móvil ──────────────────────────────────────────
  const menuBtn = document.querySelector('.menu-btn');
  const links = document.getElementById('nav-links');
  if (menuBtn && links) {
    const setOpen = (open) => {
      links.classList.toggle('open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    };
    menuBtn.addEventListener('click', () => setOpen(!links.classList.contains('open')));
    links.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && links.classList.contains('open')) { setOpen(false); menuBtn.focus(); }
    });
  }

  // ── Aparición al hacer scroll ───────────────────────────
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    revealEls.forEach((el) => revealObserver.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('in'));
  }

  // ── Formulario de contacto (Web3Forms) ──────────────────
  const FORM_ENDPOINT = 'https://api.web3forms.com/submit';
  const FALLBACK_EMAIL = 'testerorbix@gmail.com';
  const form = document.getElementById('my-form');
  const successBox = document.querySelector('[data-fs-success]');
  const errorBox = document.querySelector('[data-fs-error]');
  const submitBtn = form ? form.querySelector('[data-fs-submit-btn]') : null;
  if (!form || !submitBtn) return;

  const show = (box, text) => {
    if (!box) return;
    if (text) box.textContent = text;
    box.classList.add('fs-visible');
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    successBox && successBox.classList.remove('fs-visible');
    errorBox && errorBox.classList.remove('fs-visible');

    // Honeypot: si un bot lo marcó, fingimos éxito sin enviar nada.
    const honeypot = form.querySelector('[name="botcheck"]');
    if (honeypot && honeypot.checked) { show(successBox); form.reset(); return; }

    const originalText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Enviando…';
    try {
      const response = await fetch(FORM_ENDPOINT, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' },
      });
      const result = await response.json().catch(() => ({}));
      if (response.ok && result.success) {
        show(successBox);
        if (typeof window.gtag === 'function') {
          const tipo = form.querySelector('[name="tipo"]');
          window.gtag('event', 'generate_lead', {
            event_category: 'contact_form',
            event_label: tipo ? tipo.value : 'unknown',
            value: 1,
          });
        }
        form.reset();
      } else {
        console.error('Web3Forms error:', response.status, result);
        show(errorBox, 'Hubo un problema enviando tu mensaje. Intenta de nuevo o escríbenos a ' + FALLBACK_EMAIL + '.');
      }
    } catch (err) {
      console.error('Error de red al enviar el formulario:', err);
      show(errorBox, 'Sin conexión o problema de red. Verifica tu conexión e intenta de nuevo.');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = originalText;
    }
  });
})();
