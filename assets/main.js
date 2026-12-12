(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const lang = document.documentElement.lang || 'en';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const nf = (d) => new Intl.NumberFormat(lang, { minimumFractionDigits: d, maximumFractionDigits: d });

  /* progress bar + nav border */
  const bar = $('#progress'), nav = $('#nav');
  const onScroll = () => {
    const h = document.documentElement.scrollHeight - innerHeight;
    if (bar) bar.style.transform = `scaleX(${h > 0 ? Math.min(1, scrollY / h) : 0})`;
    if (nav) nav.classList.toggle('is-scrolled', scrollY > 8);
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* count-up numbers */
  const countUp = (el) => {
    const to = parseFloat(el.dataset.to), d = +el.dataset.dec || 0, f = nf(d);
    if (reduce) { el.textContent = f.format(to); return; }
    const t0 = performance.now(), dur = 1600;
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4);
      el.textContent = f.format(to * e);
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  /* reveal on scroll */
  const photo = $('.photo');
  const targets = $$('[data-reveal], .timeline li');
  if (reduce || !('IntersectionObserver' in window)) {
    targets.forEach(el => { el.classList.add('in'); $$('[data-to]', el).forEach(countUp); });
    if (photo) photo.classList.add('in');
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        $$('[data-to]', e.target).forEach(countUp);
        io.unobserve(e.target);
      });
    }, { threshold: 0, rootMargin: '0px 0px -8% 0px' });
    targets.forEach(el => io.observe(el));
    /* safety net: nothing may stay invisible if the observer never fires */
    setTimeout(() => {
      io.disconnect();
      targets.forEach(el => {
        if (!el.classList.contains('in')) { el.classList.add('in'); $$('[data-to]', el).forEach(countUp); }
      });
      if (photo) photo.classList.add('in');
    }, 3000);
    /* clip-path hides the element from IntersectionObserver, so watch its wrapper */
    if (photo) {
      const po = new IntersectionObserver((en) => { if (en[0].isIntersecting) { photo.classList.add('in'); po.disconnect(); } }, { threshold: 0.2 });
      po.observe(photo.parentElement);
    }
  }

  /* about: hovering the whale skeleton lights it up */
  const hit = $('.whale__hit');
  if (photo && hit) {
    const on = () => photo.classList.add('is-whale'), off = () => photo.classList.remove('is-whale');
    hit.addEventListener('pointerenter', on);
    hit.addEventListener('pointerleave', off);
    hit.addEventListener('pointercancel', off);
  }

  /* about: interactive Bloch-sphere SM quantum emblem */
  const stage = $('#emblemStage');
  if (stage) {
    const eqEl = $('#emblemEq'), merEl = $('#emblemMer'), latEl = $('#emblemLat');
    const vecEl = $('#emblemVec'), dropEl = $('#emblemDrop'), eqVecEl = $('#emblemEqVec');
    const nodeEl = $('#emblemNode'), haloEl = $('#emblemHalo');
    const eqDotEl = $('#emblemEqDot'), eqGlowEl = $('#emblemEqGlow');
    const stateEl = $('#emblemState'), hintEl = $('.emblem__hint');
    if (hintEl && !fine && hintEl.dataset.touch) hintEl.textContent = hintEl.dataset.touch;
    const CX = 160, CY = 160, R = 118, PI = Math.PI;
    const presets = [
      [0.34 * PI, 0.25 * PI],
      [0.50 * PI, 0.00 * PI],
      [0.50 * PI, 0.50 * PI],
      [0.14 * PI, 0.85 * PI],
      [0.78 * PI, 1.35 * PI],
    ];
    let presetIdx = 0;
    let theta = presets[0][0], phi = presets[0][1], alpha = 0.36;
    let tTheta = theta, tPhi = phi, tAlpha = alpha;
    let hovering = false, visible = true, rafId = null, lastTs = 0;
    const f2 = nf(2);

    const renderEmblem = () => {
      const ca = Math.cos(alpha), sa = Math.sin(alpha);
      const st = Math.sin(theta), ct = Math.cos(theta);
      const cp = Math.cos(phi), sp = Math.sin(phi);
      const x = st * cp, y = st * sp, z = ct;

      const px = CX + R * x;
      const py = CY - R * (z * ca - y * sa);
      const ex = CX + R * x;
      const ey = CY + R * y * sa;

      if (eqEl) eqEl.setAttribute('ry', (R * sa).toFixed(2));
      if (latEl) {
        const rl = Math.max(0.5, R * st);
        latEl.setAttribute('cy', (CY - R * ct * ca).toFixed(2));
        latEl.setAttribute('rx', rl.toFixed(2));
        latEl.setAttribute('ry', (rl * sa).toFixed(2));
      }
      if (merEl) {
        let d = '';
        const steps = 48;
        for (let i = 0; i <= steps; i++) {
          const u = (i / steps) * PI * 2;
          const su = Math.sin(u), cu = Math.cos(u);
          const mx = CX + R * (su * cp);
          const my = CY - R * (cu * ca - su * sp * sa);
          d += (i ? 'L' : 'M') + mx.toFixed(1) + ',' + my.toFixed(1);
        }
        merEl.setAttribute('d', d + 'Z');
      }
      const setLine = (el, x1, y1, x2, y2) => {
        if (!el) return;
        el.setAttribute('x1', x1.toFixed(1)); el.setAttribute('y1', y1.toFixed(1));
        el.setAttribute('x2', x2.toFixed(1)); el.setAttribute('y2', y2.toFixed(1));
      };
      const setPos = (el, cx, cy) => {
        if (!el) return;
        el.setAttribute('cx', cx.toFixed(1)); el.setAttribute('cy', cy.toFixed(1));
      };
      setLine(vecEl, CX, CY, px, py);
      setLine(dropEl, px, py, ex, ey);
      setLine(eqVecEl, CX, CY, ex, ey);
      setPos(nodeEl, px, py); setPos(haloEl, px, py);
      setPos(eqDotEl, ex, ey); setPos(eqGlowEl, ex, ey);

      if (stateEl) {
        const thPi = theta / PI;
        const phPi = (((phi % (2 * PI)) + 2 * PI) % (2 * PI)) / PI;
        stateEl.innerHTML = `<b>|SM⟩</b> · θ ${f2.format(thPi)}π · φ ${f2.format(phPi)}π`;
      }
    };

    const step = (ts) => {
      if (!visible) { rafId = null; return; }
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;
      if (!hovering) {
        tPhi = (tPhi + dt * 0.42) % (2 * PI);
        tTheta = presets[presetIdx][0] + 0.07 * PI * Math.sin(ts * 0.00075);
        tAlpha = 0.36;
      }
      theta += (tTheta - theta) * 0.1;
      phi += Math.atan2(Math.sin(tPhi - phi), Math.cos(tPhi - phi)) * 0.1;
      alpha += (tAlpha - alpha) * 0.1;
      renderEmblem();
      rafId = requestAnimationFrame(step);
    };

    const startEmblem = () => {
      if (reduce || rafId || !visible) return;
      lastTs = 0;
      rafId = requestAnimationFrame(step);
    };

    renderEmblem();
    if (!reduce) {
      if ('IntersectionObserver' in window) {
        new IntersectionObserver((en) => {
          visible = en[0].isIntersecting;
          if (visible) startEmblem();
          else if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
        }, { threshold: 0.05 }).observe(stage);
      } else {
        startEmblem();
      }
    }

    if (fine && !reduce) {
      stage.addEventListener('pointerenter', () => { hovering = true; startEmblem(); });
      stage.addEventListener('pointermove', (e) => {
        const r = stage.getBoundingClientRect();
        const nx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
        const ny = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
        tTheta = Math.max(0.12 * PI, Math.min(0.88 * PI, (0.5 + ny * 0.38) * PI));
        tPhi = Math.atan2(ny, nx) + PI;
        tAlpha = 0.36 - ny * 0.14;
      });
      stage.addEventListener('pointerleave', () => { hovering = false; });
    }

    const cycleState = () => {
      presetIdx = (presetIdx + 1) % presets.length;
      tTheta = presets[presetIdx][0];
      tPhi = presets[presetIdx][1];
      if (reduce) { theta = tTheta; phi = tPhi; renderEmblem(); }
      stage.classList.add('is-pulse');
      setTimeout(() => stage.classList.remove('is-pulse'), 450);
    };
    stage.addEventListener('click', cycleState);
    stage.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cycleState(); }
    });
  }

  /* timeline lines fill with scroll */
  const tls = $$('.timeline');
  if (tls.length) {
    const upd = () => {
      tls.forEach(tl => {
        const r = tl.getBoundingClientRect();
        const p = Math.min(1, Math.max(0, (innerHeight * 0.65 - r.top) / r.height));
        tl.style.setProperty('--p', reduce ? 1 : p.toFixed(4));
      });
    };
    addEventListener('scroll', upd, { passive: true }); upd();
  }

  /* magnetic pills */
  if (fine && !reduce) {
    $$('.pill').forEach(b => {
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) * 0.18, y = (e.clientY - r.top - r.height / 2) * 0.28;
        b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; });
    });
  }

  /* work list: swipe left on touch devices to slide open the right figure drawer */
  const works = $$('.work');
  if (works.length && !fine) {
    works.forEach(w => {
      let sx = 0, sy = 0, swiped = false;
      w.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1) return;
        sx = e.touches[0].clientX; sy = e.touches[0].clientY; swiped = false;
      }, { passive: true });
      w.addEventListener('touchend', (e) => {
        if (!e.changedTouches.length) return;
        const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
        if (Math.abs(dx) > 32 && Math.abs(dx) > Math.abs(dy) * 1.3) {
          swiped = true;
          works.forEach(other => { if (other !== w) other.classList.remove('is-open'); });
          w.classList.toggle('is-open', dx < 0);
        }
      }, { passive: true });
      w.addEventListener('click', (e) => { if (swiped) { e.preventDefault(); swiped = false; } });
    });
  }

  /* all projects: theme filter */
  const chips = $$('button.chip[data-filter]');
  if (chips.length) {
    const items = $$('.rows > li');
    chips.forEach(c => c.addEventListener('click', () => {
      const f = c.dataset.filter;
      chips.forEach(x => x.setAttribute('aria-pressed', String(x === c)));
      items.forEach(li => {
        const show = f === 'all' || li.dataset.themes.split(' ').includes(f);
        li.classList.toggle('is-hidden', !show);
        $('a', li).tabIndex = show ? 0 : -1;
      });
    }));
  }

  /* hero: Monte Carlo paths */
  const cv = $('#paths');
  if (!cv) return;
  const hero = $('.hero'), readout = $('#readout');
  const tpl = readout ? readout.dataset.tpl : '{n}';
  const ctx = cv.getContext('2d');
  const N = 300, T = 120, BARRIER = 0.62, Y_MIN = -1.0, Y_MAX = 1.0;

  let s = 20261204;
  const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const Z = new Float32Array(N * T);
  for (let i = 0; i < Z.length; i += 2) {
    const u = Math.max(rnd(), 1e-9), v = rnd(), r = Math.sqrt(-2 * Math.log(u));
    Z[i] = r * Math.cos(2 * Math.PI * v);
    if (i + 1 < Z.length) Z[i + 1] = r * Math.sin(2 * Math.PI * v);
  }
  const P = new Float32Array(N * (T + 1)), med = new Float32Array(T + 1), col = new Float32Array(N);
  let W = 0, H = 0;
  const resize = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  let sigma = 0.038, target = 0.038, revealT = 0, t0 = null, running = false, drawn = false;
  const compute = () => {
    for (let i = 0; i < N; i++) {
      let x = 0; P[i * (T + 1)] = 0;
      for (let t = 1; t <= T; t++) { x += -0.0015 + sigma * Z[i * T + t - 1]; P[i * (T + 1) + t] = x; }
    }
    for (let t = 0; t <= T; t++) {
      for (let i = 0; i < N; i++) col[i] = P[i * (T + 1) + t];
      const a = Array.from(col).sort((p, q) => p - q);
      med[t] = (a[N / 2 - 1] + a[N / 2]) / 2;
    }
  };
  const X = (t) => (t / T) * W;
  const Yp = (v) => H - ((v - Y_MIN) / (Y_MAX - Y_MIN)) * H;
  const poly = (i, tv) => {
    ctx.beginPath();
    for (let t = 0; t <= tv; t++) { const x = X(t), y = Yp(P[i * (T + 1) + t]); t ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
  };
  const fmt = (n, d) => nf(d).format(n);
  const draw = () => {
    ctx.clearRect(0, 0, W, H);
    const tv = Math.max(1, Math.min(T, Math.floor(revealT)));
    ctx.setLineDash([5, 6]); ctx.strokeStyle = 'rgba(211,239,171,.55)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, Yp(BARRIER)); ctx.lineTo(W, Yp(BARRIER)); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255,255,255,.09)'; ctx.lineWidth = 1;
    const hits = [];
    for (let i = 0; i < N; i++) {
      let hit = false;
      for (let t = 0; t <= tv; t++) if (P[i * (T + 1) + t] >= BARRIER) { hit = true; break; }
      if (hit) { hits.push(i); continue; }
      poly(i, tv);
    }
    ctx.strokeStyle = 'rgba(211,239,171,.8)'; ctx.lineWidth = 1.1;
    hits.forEach(i => poly(i, tv));
    ctx.beginPath();
    for (let t = 0; t <= tv; t++) { const x = X(t), y = Yp(med[t]); t ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.8; ctx.stroke();
    if (readout) readout.innerHTML = tpl.replace('{n}', N).replace('{s}', fmt(sigma, 3))
      .replace('{k}', '<b>' + hits.length + '</b>').replace('{p}', fmt(hits.length / N * 100, 1));
  };
  const frame = (now) => {
    if (t0 === null) t0 = now;
    const p = reduce ? 1 : Math.min(1, (now - t0) / 3400);
    revealT = T * (1 - Math.pow(1 - p, 3));
    const prevS = sigma;
    sigma += (target - sigma) * 0.08;
    if (Math.abs(target - sigma) < 1e-4) sigma = target;
    if (sigma !== prevS || !drawn) compute();
    draw(); drawn = true;
    if (p < 1 || sigma !== target) requestAnimationFrame(frame); else running = false;
  };
  const kick = () => { if (!running) { running = true; requestAnimationFrame(frame); } };
  resize(); compute();
  new ResizeObserver(() => { resize(); drawn = false; kick(); }).observe(cv);
  kick();
  if (!reduce && fine && hero) {
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      const k = Math.min(1, Math.max(0, 1 - (e.clientY - r.top) / r.height));
      target = 0.012 + k * 0.07; kick();
    });
    hero.addEventListener('pointerleave', () => { target = 0.038; kick(); });
  }
})();
