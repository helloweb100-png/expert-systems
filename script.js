/* =========================================================
   Expert System — interacciones y efectos
   Vanilla JS (+ Lenis opcional para el scroll suave).
   ========================================================= */
(() => {
  'use strict';

  /* ======= CONFIGURACIÓN =======
     whatsapp: número del negocio (10 dígitos o con lada 52). Vacío = se ocultan
     el botón flotante y el formulario, y los CTA llevan a «Visítanos». */
  const CONFIG = {
    whatsapp: '',
    timeZone: 'America/Bahia_Banderas',
    // 0 = domingo … 6 = sábado → [abre, cierra] en horas (24 h)
    schedule: { 0: null, 1: [11, 19], 2: [11, 19], 3: [11, 19], 4: [11, 19], 5: [11, 19], 6: [11, 16] }
  };

  const d = document, root = d.documentElement, body = d.body;
  const $ = (s, c = d) => c.querySelector(s);
  const $$ = (s, c = d) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const pad = n => String(n).padStart(2, '0');

  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const DESK = matchMedia('(min-width: 1024px)');
  if (!RM) root.classList.add('fx');

  let vw = innerWidth, vh = innerHeight;
  const inView = r => r.bottom > -40 && r.top < vh + 40;

  /* ---------- Scroll suave (Lenis, solo escritorio con mouse) ---------- */
  let lenis = null;
  if (!RM && FINE && typeof window.Lenis === 'function') {
    try {
      lenis = new window.Lenis({ lerp: 0.085, wheelMultiplier: 0.95, smoothWheel: true });
      root.classList.add('has-lenis');
      lenis.stop();
    } catch (e) { lenis = null; }
  }

  /* ---------- Cargador ---------- */
  const loader = $('#loader');
  const ldPct = $('.loader__pct'), ldLbl = $('.loader__label'), ldBar = $('.loader__bar i');
  const ldLabels = ['Iniciando sistema', 'Verificando componentes', 'Sistema listo'];
  const ldStart = performance.now(), LD_MS = RM ? 250 : 1750;
  let loaderDone = false;
  function loaderTick(now) {
    if (loaderDone) return;
    const k = clamp((now - ldStart) / LD_MS), e = 1 - Math.pow(1 - k, 3);
    if (ldPct) ldPct.textContent = String(Math.round(e * 100)).padStart(3, '0');
    if (ldBar) ldBar.style.transform = `scaleX(${e})`;
    if (ldLbl) ldLbl.textContent = ldLabels[k < 0.45 ? 0 : k < 0.92 ? 1 : 2];
    if (k < 1) requestAnimationFrame(loaderTick); else setTimeout(finishLoader, 160);
  }
  function finishLoader() {
    if (loaderDone) return;
    loaderDone = true;
    if (loader) { loader.classList.add('is-done'); setTimeout(() => loader.remove(), 1300); }
    body.classList.add('is-loaded');
    startReveals();
    if (lenis) lenis.start();
  }
  requestAnimationFrame(loaderTick);
  setTimeout(finishLoader, 2400); // seguridad: nunca más de 2.4 s

  /* ---------- Texto dividido en palabras ---------- */
  function splitWords(el, cls, inner) {
    let i = 0;
    const walk = node => {
      Array.from(node.childNodes).forEach(n => {
        if (n.nodeType === 3) {
          const parts = n.textContent.split(/(\s+)/);
          const frag = d.createDocumentFragment();
          parts.forEach(p => {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(d.createTextNode(' ')); return; }
            const w = d.createElement('span');
            w.className = cls;
            if (inner) { const s = d.createElement('span'); s.textContent = p; s.style.setProperty('--i', i); w.appendChild(s); }
            else w.textContent = p;
            i++;
            frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
    return i;
  }
  if (!RM) $$('[data-split]').forEach(el => { el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim()); splitWords(el, 'wd', true); });

  /* ---------- Revelado al entrar en pantalla ---------- */
  let pending = [];
  function startReveals() {
    const all = $$('[data-reveal],[data-split],.work');
    if (RM || !('IntersectionObserver' in window)) { all.forEach(el => el.classList.add('in')); return; }
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    }), { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    all.forEach(el => io.observe(el));
    pending = all;
    setTimeout(sweepReveals, 2500);
  }
  // Respaldo por geometría: muestra lo que ya esté en pantalla aunque el observador no se dispare
  function sweepReveals() {
    if (!pending.length) return;
    pending = pending.filter(el => {
      if (el.classList.contains('in')) return false;
      const r = el.getBoundingClientRect();
      if (r.top < vh * 0.94 && r.bottom > 0 && (r.width || r.height)) { el.classList.add('in'); return false; }
      return true;
    });
  }
  $$('.work').forEach((w, k) => w.style.setProperty('--d', (k % 4) * 0.08 + 's'));

  /* ---------- Encabezado ---------- */
  const hdr = $('#hdr'), hdrProg = $('.hdr__progress');
  const toneEls = $$('[data-tone]');
  const navLinks = $$('.nav a');
  const navTargets = navLinks.map(a => $(a.getAttribute('href'))).filter(Boolean);
  let lastY = scrollY, menuOpen = false;
  function updateHeader(y) {
    hdr.classList.toggle('is-scrolled', y > 24);
    const dy = y - lastY;
    if (!menuOpen) {
      if (dy > 4 && y > 500) hdr.classList.add('is-hidden');
      else if (dy < -4 || y < 200) hdr.classList.remove('is-hidden');
    }
    lastY = y;
    const max = root.scrollHeight - vh;
    hdrProg.style.transform = `scaleX(${max > 0 ? clamp(y / max) : 0})`;
    const probe = (hdr.offsetHeight || 64) / 2;
    let dark = false;
    for (const el of toneEls) {
      if (el.dataset.tone !== 'dark') continue;
      const r = el.getBoundingClientRect();
      if (r.top <= probe && r.bottom >= probe) { dark = true; break; }
    }
    hdr.classList.toggle('is-dark', dark || menuOpen);
    // enlace activo
    let active = null;
    navTargets.forEach(t => { const r = t.getBoundingClientRect(); if (r.top <= vh * 0.4 && r.bottom > vh * 0.4) active = t; });
    navLinks.forEach(a => a.classList.toggle('is-active', active && a.getAttribute('href') === '#' + active.id));
  }

  /* ---------- Menú móvil ---------- */
  const burger = $('.burger'), menu = $('#menu');
  function setMenu(open) {
    menuOpen = open;
    menu.classList.toggle('is-open', open);
    menu.setAttribute('aria-hidden', String(!open));
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    hdr.classList.toggle('menu-open', open);
    hdr.classList.toggle('is-dark', open);
    hdr.classList.remove('is-hidden');
    root.classList.toggle('no-scroll', open);
    if (lenis) open ? lenis.stop() : lenis.start();
  }
  const closeMenu = () => { if (menuOpen) setMenu(false); };
  burger.addEventListener('click', () => setMenu(!menuOpen));
  d.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
  DESK.addEventListener('change', closeMenu);

  /* ---------- Anclas internas ---------- */
  d.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const t = d.getElementById(id.slice(1));
    if (!t) return;
    e.preventDefault();
    const wasOpen = menuOpen;
    closeMenu();
    let top = t.getBoundingClientRect().top + scrollY - (id === '#inicio' ? 0 : (hdr.offsetHeight - 1));
    if (t.dataset.land && root.classList.contains('fx')) top = t.offsetTop + (t.offsetHeight - vh) * parseFloat(t.dataset.land);
    if (id === '#inicio') top = 0;
    const go = () => {
      if (lenis) lenis.scrollTo(top, { duration: 1.6 });
      else window.scrollTo({ top, behavior: RM ? 'auto' : 'smooth' });
    };
    wasOpen ? setTimeout(go, 350) : go();
    if (history.replaceState) history.replaceState(null, '', id);
  });

  /* ---------- HERO: carrusel de especialidades ---------- */
  const hero = $('.hero');
  let heroVisible = true;
  const slides = $$('.hero .slide'), bars = $$('.hero__bars i');
  const capTxt = $('[data-cap-txt]'), capIdx = $('[data-cap-idx]'), specTag = $('[data-spec-tag]'), specN = $('[data-spec-n]');
  const SLIDE_MS = 5200;
  root.style.setProperty('--slide', SLIDE_MS + 'ms');
  let si = 0, slideTimer = null;
  function swapText(el, txt) {
    if (!el) return;
    el.classList.add('is-swap');
    setTimeout(() => { el.textContent = txt; el.classList.remove('is-swap'); }, 280);
  }
  function showSlide(n) {
    slides[si].classList.remove('is-on');
    si = (n + slides.length) % slides.length;
    slides[si].classList.add('is-on');
    bars.forEach((b, k) => { b.classList.remove('is-on'); b.classList.toggle('is-done', k < si); });
    void bars[si].offsetWidth;
    bars[si].classList.add('is-on');
    swapText(capTxt, slides[si].dataset.cap);
    swapText(specTag, slides[si].dataset.tag);
    if (capIdx) capIdx.textContent = 'FIG. ' + pad(si + 1);
    if (specN) specN.textContent = pad(si + 1);
  }
  if (!RM && slides.length > 1) {
    slideTimer = setInterval(() => { if (heroVisible && !d.hidden) showSlide(si + 1); }, SLIDE_MS);
  } else if (bars[0]) { bars[0].classList.remove('is-on'); bars[0].classList.add('is-done'); }

  /* ---------- HERO: palabra que rota ---------- */
  const rotor = $('.rotor');
  let setRotorW = () => {};
  if (rotor && !RM) {
    rotor.appendChild(rotor.firstElementChild.cloneNode(true));
    const items = $$('span', rotor);
    let ri = 0;
    setRotorW = () => { rotor.style.width = items[ri].offsetWidth + 'px'; };
    const go = instant => {
      items.forEach(s => { s.style.transition = instant ? 'none' : ''; s.style.transform = `translateY(${-ri * 100}%)`; });
      setRotorW();
    };
    setRotorW();
    setInterval(() => {
      if (d.hidden || !heroVisible) return;
      ri++; go(false);
      if (ri === items.length - 1) setTimeout(() => { ri = 0; go(true); }, 900);
    }, 2400);
  }

  /* ---------- HERO: campo de circuitos (canvas) ---------- */
  function Field(canvas) {
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0, dpr = 1, cell = 28, traces = [], pulses = [], cache = null, running = false, last = 0;
    const mouse = { x: -9999, y: -9999 };
    function build() {
      const nd = Math.min(window.devicePixelRatio || 1, 2), nw = canvas.offsetWidth, nh = canvas.offsetHeight;
      if (!nw || !nh) return;
      if (cache && nw === w && Math.abs(nh - h) < 80 && nd === dpr) return; // sin cambio real de tamaño
      dpr = nd; w = nw; h = nh;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      cell = w < 640 ? 22 : 28;
      const cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
      traces = [];
      const n = Math.min(48, Math.round((w * h) / 15000));
      for (let k = 0; k < n * 2 && traces.length < n; k++) {
        let x = Math.floor(Math.random() * cols), y = Math.floor(Math.random() * rows), horiz = Math.random() < 0.5;
        const pts = [[x, y]], segs = 2 + Math.floor(Math.random() * 3);
        for (let s = 0; s < segs; s++) {
          const len = (2 + Math.floor(Math.random() * 7)) * (Math.random() < 0.5 ? -1 : 1);
          if (horiz) x = clamp(x + len, 0, cols); else y = clamp(y + len, 0, rows);
          pts.push([x, y]); horiz = !horiz;
        }
        const P = pts.map(([a, b]) => [a * cell, b * cell]);
        const segL = []; let L = 0;
        for (let s = 1; s < P.length; s++) { const l = Math.abs(P[s][0] - P[s - 1][0]) + Math.abs(P[s][1] - P[s - 1][1]); segL.push(l); L += l; }
        if (L >= cell * 3) traces.push({ P, segL, L });
      }
      cache = d.createElement('canvas');
      cache.width = canvas.width; cache.height = canvas.height;
      const c = cache.getContext('2d');
      c.scale(dpr, dpr);
      c.fillStyle = 'rgba(233,241,241,.12)';
      for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) c.fillRect(i * cell - 0.5, j * cell - 0.5, 1, 1);
      c.lineWidth = 1;
      traces.forEach(t => {
        c.strokeStyle = 'rgba(233,241,241,.07)';
        c.beginPath();
        t.P.forEach(([a, b], i) => (i ? c.lineTo(a + 0.5, b + 0.5) : c.moveTo(a + 0.5, b + 0.5)));
        c.stroke();
        const [sx, sy] = t.P[0], [ex, ey] = t.P[t.P.length - 1];
        c.strokeStyle = 'rgba(233,241,241,.18)'; c.strokeRect(sx - 2.5, sy - 2.5, 5, 5);
        c.fillStyle = 'rgba(62,175,184,.5)'; c.fillRect(ex - 2, ey - 2, 4, 4);
      });
      pulses = [];
      for (let k = 0; k < Math.min(16, traces.length); k++) pulses.push(newPulse(Math.random()));
      draw(0);
    }
    function newPulse(frac) {
      const t = traces[Math.floor(Math.random() * traces.length)];
      return { t, d: (frac || 0) * t.L - (frac ? 0 : Math.random() * 120), v: 55 + Math.random() * 95 };
    }
    function pointAt(t, dist) {
      let acc = 0;
      for (let s = 0; s < t.segL.length; s++) {
        if (dist <= acc + t.segL[s]) {
          const k = (dist - acc) / t.segL[s], a = t.P[s], b = t.P[s + 1];
          return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
        }
        acc += t.segL[s];
      }
      return t.P[t.P.length - 1];
    }
    function draw(dt) {
      if (!cache) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(cache, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (mouse.x > -999) {
        const R = 160;
        const c0 = Math.floor((mouse.x - R) / cell), c1 = Math.ceil((mouse.x + R) / cell);
        const r0 = Math.floor((mouse.y - R) / cell), r1 = Math.ceil((mouse.y + R) / cell);
        for (let i = c0; i <= c1; i++) for (let j = r0; j <= r1; j++) {
          const x = i * cell, y = j * cell, dd = Math.hypot(x - mouse.x, y - mouse.y);
          if (dd < R) { const a = 1 - dd / R, s = 1 + a * 2.4; ctx.fillStyle = `rgba(69,243,255,${(a * 0.8).toFixed(3)})`; ctx.fillRect(x - s / 2, y - s / 2, s, s); }
        }
      }
      if (RM) return;
      ctx.lineWidth = 1.5;
      pulses.forEach((p, k) => {
        p.d += p.v * dt;
        if (p.d > p.t.L + 50) { pulses[k] = newPulse(0); return; }
        if (p.d < 0) return;
        const tail = 48, steps = 8;
        ctx.beginPath();
        for (let s = 0; s <= steps; s++) {
          const pt = pointAt(p.t, clamp(p.d - tail * (s / steps), 0, p.t.L));
          s ? ctx.lineTo(pt[0] + 0.5, pt[1] + 0.5) : ctx.moveTo(pt[0] + 0.5, pt[1] + 0.5);
        }
        ctx.strokeStyle = 'rgba(62,175,184,.55)';
        ctx.stroke();
        if (p.d <= p.t.L) {
          const hd = pointAt(p.t, p.d);
          ctx.fillStyle = 'rgba(62,175,184,.16)'; ctx.fillRect(hd[0] - 6, hd[1] - 6, 12, 12);
          ctx.fillStyle = 'rgba(69,243,255,.95)'; ctx.fillRect(hd[0] - 2, hd[1] - 2, 4, 4);
        }
      });
    }
    function frame(now) {
      if (!running) return;
      const dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      draw(dt);
      requestAnimationFrame(frame);
    }
    return {
      build,
      start() { if (running || RM) return; running = true; last = 0; requestAnimationFrame(frame); },
      stop() { running = false; },
      mouse(x, y) { mouse.x = x; mouse.y = y; if (RM) draw(0); }
    };
  }
  const canvas = $('.hero__field');
  const field = canvas && canvas.getContext ? Field(canvas) : null;
  if (field) {
    field.build();
    field.start();
    if (FINE) {
      hero.addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); field.mouse(e.clientX - r.left, e.clientY - r.top); }, { passive: true });
      hero.addEventListener('pointerleave', () => field.mouse(-9999, -9999));
    }
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([en]) => {
      heroVisible = en.isIntersecting;
      if (field) heroVisible && !d.hidden ? field.start() : field.stop();
    }).observe(hero);
  }
  d.addEventListener('visibilitychange', () => { if (!field) return; d.hidden ? field.stop() : heroVisible && field.start(); });

  /* ---------- Texto que se ilumina (Enfoque) ---------- */
  const mText = $('[data-words]');
  let mWords = [], mCount = -1;
  if (mText && !RM) { splitWords(mText, 'mw', false); mWords = $$('.mw', mText); }

  /* ---------- Ticker con inercia del scroll ---------- */
  const tTrack = $('.ticker__track');
  let tX = 0, tW = 0, scrollDir = 1;
  const measureTicker = () => { if (tTrack) tW = tTrack.firstElementChild.offsetWidth; };

  /* ---------- Servicios: imagen que sigue al cursor ---------- */
  const capFloat = $('.cap-float'), capImg = capFloat && $('img', capFloat);
  let cfOn = false, cfX = 0, cfY = 0, mX = vw / 2, mY = vh / 2;
  if (capFloat && FINE && !RM) {
    $$('.cap').forEach(li => {
      li.addEventListener('mouseenter', () => {
        if (!DESK.matches) return;
        const src = li.dataset.img;
        if (src && capImg.getAttribute('src') !== src) capImg.src = src;
        if (!cfOn) { cfX = mX; cfY = mY; }
        cfOn = true; capFloat.classList.add('on');
      });
      li.addEventListener('mouseleave', () => { cfOn = false; capFloat.classList.remove('on'); });
    });
  }
  // precarga discreta de las vistas previas
  if (capFloat && FINE) setTimeout(() => $$('.cap').forEach(li => { const i = new Image(); i.src = li.dataset.img; }), 3500);

  /* ---------- Contadores ---------- */
  const counters = $$('[data-count]');
  if (!RM && 'IntersectionObserver' in window) {
    counters.forEach(el => { el.textContent = '0'; });
    const cio = new IntersectionObserver(es => es.forEach(en => {
      if (!en.isIntersecting) return;
      cio.unobserve(en.target);
      const el = en.target, to = +el.dataset.count, t0 = performance.now();
      const tick = now => {
        const k = clamp((now - t0) / 1500);
        el.textContent = Math.round(to * (1 - Math.pow(1 - k, 4)));
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }), { threshold: 0.6 });
    counters.forEach(el => cio.observe(el));
  }

  /* ---------- Secciones con scroll guiado ---------- */
  const expand = $('.expand');
  const strip = $('.strip'), stripTrack = $('.strip__track');
  const method = $('.method'), device = $('.device'), steps = $$('.step');
  const layerName = $('[data-layer-name]'), layerN = $('[data-layer-n]');
  const LAYERS = [['Equipo completo', '01 / 04'], ['Capa por capa', '02 / 04'], ['Placa lógica', '03 / 04'], ['Pruebas finales', '04 / 04']];
  let curStep = -1, pmx = 0, pmy = 0, smx = 0, smy = 0;
  const domo = $('.domo'), domoFrame = $('.domo__frame'), lights = $$('.lt'), sws = $$('.domo__panel li'), dTime = $('[data-time]');
  let isNight = false, lastMin = -1;
  const fw = $('.ftr__word'), fwSpan = fw && $('span', fw);

  function fitWord() {
    if (!fw || !fwSpan) return;
    fw.style.fontSize = '100px';
    const w = fwSpan.offsetWidth, target = fw.clientWidth;
    if (w > 0 && target > 0) fw.style.fontSize = (100 * target / w * 0.995).toFixed(2) + 'px';
  }

  function setDomo(p) {
    const n = smooth(0.06, 0.74, p);
    const bg = smooth(0.4, 0.6, n);
    domo.style.setProperty('--n', n.toFixed(3));
    domo.style.setProperty('--bg', bg.toFixed(3));
    const night = bg > 0.5;
    if (night !== isNight) { isNight = night; domo.dataset.tone = night ? 'dark' : 'light'; }
    lights.forEach(l => l.classList.toggle('on', n >= parseFloat(l.dataset.at)));
    sws.forEach(s => s.classList.toggle('on', n >= parseFloat(s.dataset.at)));
    const min = Math.min(22 * 60 + 30, 17 * 60 + 30 + Math.round(p * 300 / 5) * 5);
    if (min !== lastMin && dTime) { lastMin = min; dTime.textContent = pad(Math.floor(min / 60)) + ':' + pad(min % 60); }
  }
  if (RM && domo) { // sin movimiento: se muestra la escena nocturna fija dentro de una sección clara
    domo.style.setProperty('--n', '.78');
    lights.forEach(l => l.classList.add('on'));
    sws.forEach(s => s.classList.add('on'));
    if (dTime) dTime.textContent = '21:30';
  }

  function scrollScenes(now) {
    const fx = root.classList.contains('fx');
    const y = scrollY;

    // Hero: parallax de salida
    if (fx && hero) {
      const hp = clamp(y / (hero.offsetHeight || vh));
      if (hp < 1.01) hero.style.setProperty('--hp', hp.toFixed(4));
    }

    // Enfoque: palabras que se iluminan
    if (mWords.length) {
      const r = mText.getBoundingClientRect();
      if (inView(r)) {
        const p = clamp((vh * 0.82 - r.top) / (r.height + vh * 0.2));
        const c = Math.round(p * mWords.length * 1.05);
        if (c !== mCount) { mCount = c; mWords.forEach((w, k) => w.classList.toggle('on', k < c)); }
      }
    }

    // Redes: imagen que se abre a pantalla completa
    if (fx && expand) {
      const r = expand.getBoundingClientRect();
      if (inView(r)) {
        const p = clamp(-r.top / (r.height - vh));
        const e = smooth(0, 0.55, p), o = smooth(0.58, 0.8, p);
        expand.style.setProperty('--e', e.toFixed(4));
        expand.style.setProperty('--o', o.toFixed(4));
        expand.classList.toggle('is-on', o > 0.5);
      }
    }

    // Redes: tira horizontal ligada al scroll (escritorio)
    if (fx && strip && DESK.matches) {
      const r = strip.getBoundingClientRect();
      if (inView(r)) {
        const t = clamp((vh - r.top) / (vh + r.height));
        const max = Math.max(0, stripTrack.scrollWidth - strip.clientWidth + 40);
        stripTrack.style.transform = `translate3d(${(-t * max).toFixed(1)}px,0,0)`;
      }
    } else if (stripTrack && stripTrack.style.transform) stripTrack.style.transform = '';

    // Método: dispositivo 3D que se despieza
    if (method) {
      const r = method.getBoundingClientRect();
      if (inView(r)) {
        smx = lerp(smx, pmx, 0.06); smy = lerp(smy, pmy, 0.06);
        const rz = RM ? 0 : Math.sin(now / 2600) * 4 + smx * 7;
        const rx = RM ? 0 : Math.cos(now / 3100) * 2 + smy * -5;
        device.style.setProperty('--rz', rz.toFixed(2) + 'deg');
        device.style.setProperty('--rx', rx.toFixed(2) + 'deg');
        if (fx) {
          const p = clamp(-r.top / (r.height - vh));
          const e = smooth(0.16, 0.38, p) * (1 - smooth(0.72, 0.9, p));
          const step = p < 0.22 ? 0 : p < 0.48 ? 1 : p < 0.74 ? 2 : 3;
          method.style.setProperty('--e', e.toFixed(4));
          method.style.setProperty('--mp', p.toFixed(4));
          if (step !== curStep) {
            curStep = step;
            method.classList.remove('s0', 's1', 's2', 's3');
            method.classList.add('s' + step);
            steps.forEach((s, k) => s.classList.toggle('is-on', k === step));
            if (layerName) layerName.textContent = LAYERS[step][0];
            if (layerN) layerN.textContent = LAYERS[step][1];
          }
          method.classList.toggle('is-done', p > 0.88);
        }
      }
    }

    // Domótica: del día a la noche
    if (fx && domo) {
      const r = domo.getBoundingClientRect();
      if (inView(r)) {
        let p;
        if (DESK.matches) p = clamp(-r.top / (r.height - vh));
        else { const fr = domoFrame.getBoundingClientRect(); p = clamp((vh * 0.85 - fr.top) / (vh * 0.75)); }
        setDomo(p);
      }
    }

    // Pie: palabra que se llena
    if (fw) {
      const r = fw.getBoundingClientRect();
      if (fx && inView(r)) fw.style.setProperty('--f', clamp((vh - r.top) / (r.height + vh * 0.35)).toFixed(4));
    }
  }

  /* ---------- Cursor y botones magnéticos ---------- */
  const cursor = $('.cursor');
  let cX = -100, cY = -100, cursorShown = false;
  d.addEventListener('pointermove', e => {
    mX = e.clientX; mY = e.clientY;
    pmx = (e.clientX / vw) * 2 - 1; pmy = (e.clientY / vh) * 2 - 1;
    if (cursor && FINE && !RM && !cursorShown) { cursorShown = true; cX = mX; cY = mY; cursor.classList.add('is-on'); }
  }, { passive: true });
  if (cursor && FINE && !RM) {
    d.addEventListener('pointerover', e => {
      const t = e.target;
      if (!(t instanceof Element)) return;
      const view = !!t.closest('.work__btn');
      cursor.classList.toggle('is-view', view);
      cursor.classList.toggle('is-link', !view && !!t.closest('a, button, summary, select, input, textarea, label, .cap__row'));
    });
    root.addEventListener('pointerleave', () => { cursor.classList.remove('is-on'); cursorShown = false; });
    $$('.btn').forEach(b => {
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${((e.clientX - r.left - r.width / 2) * 0.12).toFixed(1)}px, ${((e.clientY - r.top - r.height / 2) * 0.22).toFixed(1)}px)`;
      });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; });
    });
  }

  /* ---------- Bucle principal ---------- */
  let prevT = performance.now(), lastScroll = -1, vel = 0, sweepTick = 0;
  function loop(now) {
    if (lenis) lenis.raf(now);
    const dt = Math.min(0.05, (now - prevT) / 1000 || 0.016);
    prevT = now;
    const y = scrollY;
    const dy = lastScroll < 0 ? 0 : y - lastScroll;
    if (dy) scrollDir = dy > 0 ? 1 : -1;
    vel = lerp(vel, dy / Math.max(dt, 0.001), 0.12);
    if (y !== lastScroll) { updateHeader(y); lastScroll = y; if (++sweepTick % 8 === 0) sweepReveals(); }
    scrollScenes(now);

    // ticker
    if (tTrack && tW && root.classList.contains('fx')) {
      const r = tTrack.getBoundingClientRect();
      if (inView(r)) {
        const speed = 42 * scrollDir + clamp(vel, -2400, 2400) * 0.22;
        tX -= speed * dt;
        if (tX <= -tW) tX += tW;
        if (tX > 0) tX -= tW;
        const sk = clamp(vel * -0.0012, -4, 4);
        tTrack.style.transform = `translate3d(${tX.toFixed(2)}px,0,0) skewX(${sk.toFixed(2)}deg)`;
      }
    }
    // imagen flotante de servicios
    if (capFloat && (cfOn || capFloat.classList.contains('on'))) {
      cfX = lerp(cfX, mX, 0.14); cfY = lerp(cfY, mY, 0.14);
      const flip = mX > vw - 340 ? -310 : 32;
      const rot = clamp((mX - cfX) * 0.04, -6, 6);
      capFloat.style.transform = `translate3d(${(cfX + flip).toFixed(1)}px, ${(cfY - 175).toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
    }
    // cursor
    if (cursorShown) {
      cX = lerp(cX, mX, 0.22); cY = lerp(cY, mY, 0.22);
      cursor.style.transform = `translate3d(${cX.toFixed(1)}px, ${cY.toFixed(1)}px, 0)`;
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  /* ---------- Licencias: luz que sigue al cursor ---------- */
  $$('.tile').forEach(t => t.addEventListener('pointermove', e => {
    const r = t.getBoundingClientRect();
    t.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    t.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }));

  /* ---------- Trabajos: filtros (FLIP) ---------- */
  const works = $$('.work'), filters = $$('.filter');
  // precarga la galería al acercarse (las imágenes recortadas por la animación no se cargan solas)
  const worksSec = $('#trabajos');
  if (worksSec && 'IntersectionObserver' in window) {
    const pio = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return;
      pio.disconnect();
      $$('img[loading="lazy"]', worksSec).forEach(img => { img.loading = 'eager'; });
    }, { rootMargin: '900px 0px' });
    pio.observe(worksSec);
  }
  filters.forEach(b => b.addEventListener('click', () => {
    const f = b.dataset.filter;
    filters.forEach(x => { const on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', String(on)); });
    const first = new Map(works.map(w => [w, w.getBoundingClientRect()]));
    works.forEach(w => w.classList.toggle('is-hidden', !(f === 'all' || w.dataset.cat === f)));
    works.forEach(w => {
      w.classList.add('in');
      if (w.classList.contains('is-hidden') || RM || !w.animate) return;
      const a = first.get(w), z = w.getBoundingClientRect();
      if (!a.width) { w.animate([{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.2,.7,.1,1)' }); return; }
      w.animate([
        { transformOrigin: '0 0', transform: `translate(${a.left - z.left}px, ${a.top - z.top}px) scale(${a.width / z.width}, ${a.height / z.height})` },
        { transformOrigin: '0 0', transform: 'none' }
      ], { duration: 750, easing: 'cubic-bezier(.2,.7,.1,1)' });
    });
  }));

  /* ---------- Visor de imágenes ---------- */
  const lb = $('.lb');
  if (lb) {
    const lbImg = $('img', lb), lbCat = $('.lb__cat', lb), lbTxt = $('.lb__txt', lb), lbN = $('.lb__n', lb);
    let li = 0;
    const visible = () => works.filter(w => !w.classList.contains('is-hidden'));
    const show = () => {
      const list = visible();
      li = (li + list.length) % list.length;
      const w = list[li], img = $('img', w), cap = $('figcaption', w);
      lbImg.src = img.getAttribute('src'); lbImg.alt = img.alt;
      lbCat.textContent = $('span', cap).textContent;
      lbTxt.textContent = cap.lastChild.textContent.trim();
      lbN.textContent = pad(li + 1) + ' / ' + pad(list.length);
      if (!RM && lbImg.animate) lbImg.animate([{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.2,.7,.1,1)' });
    };
    const open = w => {
      li = visible().indexOf(w); show();
      if (typeof lb.showModal === 'function') lb.showModal(); else lb.setAttribute('open', '');
      if (lenis) lenis.stop();
    };
    const close = () => { if (typeof lb.close === 'function') lb.close(); else { lb.removeAttribute('open'); if (lenis) lenis.start(); } };
    works.forEach(w => $('.work__btn', w).addEventListener('click', () => open(w)));
    $('.lb__close', lb).addEventListener('click', close);
    $('.lb__prev', lb).addEventListener('click', () => { li--; show(); });
    $('.lb__next', lb).addEventListener('click', () => { li++; show(); });
    lb.addEventListener('click', e => { if (e.target === lb) close(); });
    lb.addEventListener('close', () => { if (lenis) lenis.start(); });
    lb.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') { li++; show(); }
      if (e.key === 'ArrowLeft') { li--; show(); }
    });
    let tx0 = null;
    lb.addEventListener('touchstart', e => { tx0 = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', e => {
      if (tx0 === null) return;
      const dx = e.changedTouches[0].clientX - tx0;
      if (Math.abs(dx) > 50) { li += dx < 0 ? 1 : -1; show(); }
      tx0 = null;
    });
  }

  /* ---------- Preguntas: acordeón animado ---------- */
  $$('.qa').forEach(det => {
    const sum = $('summary', det), ans = $('.qa__a', det);
    sum.addEventListener('click', e => {
      if (RM || !ans.animate) return;
      e.preventDefault();
      if (det.open) {
        det.classList.add('is-closing');
        const a = ans.animate([{ height: ans.offsetHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.2,.7,.1,1)' });
        a.onfinish = () => { det.open = false; det.classList.remove('is-closing'); };
      } else {
        det.open = true;
        ans.animate([{ height: '0px', opacity: 0 }, { height: ans.offsetHeight + 'px', opacity: 1 }], { duration: 560, easing: 'cubic-bezier(.2,.7,.1,1)' });
      }
    });
  });

  /* ---------- Horario en vivo (zona horaria del taller) ---------- */
  const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  function nowParts() {
    try {
      const f = new Intl.DateTimeFormat('en-US', { timeZone: CONFIG.timeZone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
      const p = {};
      f.formatToParts(new Date()).forEach(x => { p[x.type] = x.value; });
      const map = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      return { day: map[p.weekday], h: (+p.hour) % 24, m: +p.minute };
    } catch (e) {
      const t = new Date(Date.now() - 6 * 3600e3);
      return { day: t.getUTCDay(), h: t.getUTCHours(), m: t.getUTCMinutes() };
    }
  }
  function updateStatus() {
    const { day, h, m } = nowParts(), t = h + m / 60, today = CONFIG.schedule[day];
    let open = false, text = '';
    if (today && t >= today[0] && t < today[1]) { open = true; text = `Abierto ahora · cierra a las ${today[1]}:00`; }
    else if (today && t < today[0]) text = `Cerrado · abre hoy a las ${today[0]}:00`;
    else {
      for (let k = 1; k <= 7; k++) {
        const dd = (day + k) % 7, s = CONFIG.schedule[dd];
        if (s) { text = `Cerrado · abre ${k === 1 ? 'mañana' : 'el ' + DAYS[dd]} a las ${s[0]}:00`; break; }
      }
    }
    $$('[data-status]').forEach(el => { el.textContent = text; el.classList.toggle('is-open', open); el.classList.toggle('is-closed', !open); });
    $$('.hours tr').forEach(tr => tr.classList.toggle('is-today', +tr.dataset.days === day));
    const clock = $('[data-clock]');
    if (clock) clock.textContent = pad(h) + ':' + pad(m);
  }
  updateStatus();
  setInterval(updateStatus, 30000);
  const yearEl = $('[data-year]');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- WhatsApp ---------- */
  const raw = String(CONFIG.whatsapp || '').replace(/\D/g, '');
  const waNum = raw.length === 10 ? '52' + raw : raw;
  const hasWA = waNum.length >= 11;
  const waLink = msg => `https://wa.me/${waNum}?text=${encodeURIComponent(msg)}`;
  if (hasWA) {
    root.classList.add('has-wa');
    $$('a[data-wa]').forEach(a => {
      a.href = waLink(a.dataset.wa);
      a.target = '_blank';
      a.rel = 'noopener';
      if (a.dataset.waLabel && a.firstChild && a.firstChild.nodeType === 3) a.firstChild.textContent = a.dataset.waLabel;
    });
    const form = $('.form');
    if (form) form.addEventListener('submit', e => {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      const name = form.nombre.value.trim(), svc = form.servicio.value, msg = form.mensaje.value.trim();
      window.open(waLink(`Hola Expert System, soy ${name}.\nNecesito: ${svc}.\n${msg}`), '_blank', 'noopener');
    });
  }

  /* ---------- Medidas y redimensionado ---------- */
  function measure() {
    vw = innerWidth; vh = innerHeight;
    measureTicker();
    setRotorW();
    fitWord();
    if (field) field.build();
  }
  let rT = null, lastW = innerWidth;
  addEventListener('resize', () => {
    clearTimeout(rT);
    rT = setTimeout(() => {
      const wChanged = innerWidth !== lastW;
      lastW = innerWidth;
      vw = innerWidth; vh = innerHeight;
      if (wChanged) measure();
    }, 160);
  });
  const ready = () => { measure(); if (lenis) lenis.resize(); };
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(ready); else ready();
  addEventListener('load', ready);
})();
