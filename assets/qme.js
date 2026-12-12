/* Quantum Market Events interactive showcase.
   Everything runs locally in the browser on the precomputed dataset shipped
   with the page (assets/qme-data.json). No external calls are made. */
(function () {
  'use strict';
  var root = document.querySelector('[data-qme]');
  if (!root) return;
  var cfg = JSON.parse(root.querySelector('script[type="application/json"]').textContent);
  var T = cfg.t, LANG = cfg.lang;
  var DEC = LANG === 'es' ? ',' : '.';
  function fmt(x, d) {
    var s = Number(x).toFixed(d === undefined ? 2 : d);
    return DEC === ',' ? s.replace('.', ',') : s;
  }
  function pct(x, d) { return fmt(x, d === undefined ? 1 : d) + (LANG === 'es' ? ' %' : '%'); }

  var COLORS = { IONQ: '#D3EFAB', RGTI: '#72E5FF', QBTS: '#FFB86B', QUBT: '#FF9B8A', ARQQ: '#C4A7FF', QTUM: '#7EE2C0', QQQ: '#A6A6A6' };
  var TICKERS = ['IONQ', 'RGTI', 'QBTS', 'QUBT', 'ARQQ', 'QTUM', 'QQQ'];

  function setupCanvas(cv) {
    var dpr = window.devicePixelRatio || 1;
    var w = cv.clientWidth || 760, h = cv.clientHeight || 320;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    var ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.font = '11px "JetBrains Mono", monospace';
    return { ctx: ctx, w: w, h: h };
  }
  function axes(ctx, w, h, pad, ymin, ymax, yfmt, xlabels) {
    ctx.strokeStyle = 'rgba(255,255,255,.13)'; ctx.fillStyle = '#6b6b6b'; ctx.lineWidth = 1;
    ctx.strokeRect(pad.l, pad.t, w - pad.l - pad.r, h - pad.t - pad.b);
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (var i = 0; i <= 4; i++) {
      var y = ymin + (ymax - ymin) * i / 4;
      var py = pad.t + (h - pad.t - pad.b) * (1 - i / 4);
      ctx.fillText(yfmt(y), pad.l - 8, py);
      ctx.strokeStyle = 'rgba(255,255,255,.06)';
      ctx.beginPath(); ctx.moveTo(pad.l, py); ctx.lineTo(w - pad.r, py); ctx.stroke();
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    xlabels.forEach(function (lb) { ctx.fillText(lb[1], lb[0], h - pad.b + 8); });
  }
  function quantile(sorted, q) {
    var i = (sorted.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i);
    return lo === hi ? sorted[lo] : sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
  }
  function gauss() {
    var u = 0, v = 0;
    while (!u) u = Math.random();
    while (!v) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  fetch(cfg.dataUrl).then(function (r) { if (!r.ok) throw new Error('data'); return r.json(); }).then(function (D) {
    [initPrices, initMC, initBenchmark, initNLP].forEach(function (fn) {
      try { fn(D); } catch (e) { /* one widget failing must not blank the others */ }
    });
  }).catch(function () {
    root.querySelectorAll('.qme__fallback').forEach(function (el) { el.style.display = ''; });
  });

  /* ---------- 1. Price & drawdown explorer ---------- */
  function initPrices(D) {
    var box = root.querySelector('[data-qme-prices]');
    var cv = box.querySelector('canvas'), modeEl = box.querySelector('[data-mode]');
    var state = { IONQ: true, RGTI: true, QBTS: false, QUBT: false, ARQQ: false, QTUM: true, QQQ: true };
    var mode = 'norm';
    box.querySelectorAll('[data-ticker]').forEach(function (b) {
      b.addEventListener('click', function () {
        var tk = b.getAttribute('data-ticker'); state[tk] = !state[tk];
        b.setAttribute('aria-pressed', state[tk] ? 'true' : 'false'); draw();
      });
    });
    modeEl.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        mode = b.getAttribute('data-v');
        modeEl.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        draw();
      });
    });
    function draw() {
      var s = setupCanvas(cv), ctx = s.ctx, w = s.w, h = s.h;
      var pad = { l: 52, r: 12, t: 10, b: 28 };
      var dates = D.price_series_weekly.dates;
      var series = mode === 'norm' ? D.price_series_weekly.normalized_100 : D.price_series_weekly.drawdown_pct;
      var ymin = Infinity, ymax = -Infinity, active = [];
      TICKERS.forEach(function (tk) {
        if (!state[tk]) return; active.push(tk);
        series[tk].forEach(function (v) { if (v !== null && v !== undefined) { ymin = Math.min(ymin, v); ymax = Math.max(ymax, v); } });
      });
      if (!active.length) { ctx.fillStyle = '#6b6b6b'; ctx.textAlign = 'center'; ctx.fillText(T.pick, w / 2, h / 2); return; }
      if (mode === 'norm') { ymin = Math.min(ymin, 100); ymax = Math.max(ymax, 100); }
      if (mode === 'dd') { ymax = Math.max(ymax, 0); }
      var span = (ymax - ymin) || 1; ymin -= span * 0.06; ymax += span * 0.06;
      var xlabels = [];
      dates.forEach(function (d, i) { if (d.slice(5) === '01-01' || i === 0 || i === dates.length - 1) xlabels.push([pad.l + (w - pad.l - pad.r) * i / (dates.length - 1), d.slice(0, 4)]); });
      axes(ctx, w, h, pad, ymin, ymax, function (y) { return mode === 'norm' ? Math.round(y) : Math.round(y) + '%'; }, xlabels);
      var X = function (i) { return pad.l + (w - pad.l - pad.r) * i / (dates.length - 1); };
      var Y = function (v) { return pad.t + (h - pad.t - pad.b) * (1 - (v - ymin) / (ymax - ymin)); };
      if (mode === 'norm') { ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(pad.l, Y(100)); ctx.lineTo(w - pad.r, Y(100)); ctx.stroke(); ctx.setLineDash([]); }
      active.forEach(function (tk) {
        ctx.strokeStyle = COLORS[tk]; ctx.lineWidth = tk === 'QQQ' ? 1.4 : 1.8; ctx.beginPath();
        var started = false;
        series[tk].forEach(function (v, i) {
          if (v === null || v === undefined) { started = false; return; }
          if (!started) { ctx.moveTo(X(i), Y(v)); started = true; } else ctx.lineTo(X(i), Y(v));
        });
        ctx.stroke();
      });
      var lg = box.querySelector('[data-legend]');
      lg.innerHTML = active.map(function (tk) {
        var vals = series[tk].filter(function (v) { return v !== null && v !== undefined; });
        var last = vals[vals.length - 1];
        return '<span class="qme__lg"><i style="background:' + COLORS[tk] + '"></i>' + tk + ' ' + (mode === 'norm' ? Math.round(last) : fmt(last, 0) + '%') + '</span>';
      }).join('');
    }
    var t; var ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(function () { clearTimeout(t); t = setTimeout(draw, 120); }) : null;
    if (ro) ro.observe(cv); draw();
  }

  /* ---------- 2. Monte Carlo volatility simulator ---------- */
  function initMC(D) {
    var box = root.querySelector('[data-qme-mc]');
    var cv = box.querySelector('canvas');
    var ticker = 'IONQ';
    var horEl = box.querySelector('[data-horizon]'), horOut = box.querySelector('[data-horizon-out]');
    var volEl = box.querySelector('[data-volmult]'), volOut = box.querySelector('[data-volmult-out]');
    var res = box.querySelector('[data-mc-res]');
    function syncLabels() {
      horOut.textContent = horEl.value + ' ' + T.days;
      volOut.textContent = fmt(parseFloat(volEl.value), 1) + '×';
    }
    function run() {
      syncLabels();
      var cal = D.monte_carlo_calibration[ticker];
      var H = parseInt(horEl.value, 10), mult = parseFloat(volEl.value);
      var sig = cal.annualized_vol * mult, mu = cal.annualized_drift;
      var dt = 1 / 252, sd = sig * Math.sqrt(dt), drift = (mu - 0.5 * sig * sig) * dt + 0.5 * sig * sig * dt; /* log drift = mu*dt */
      drift = mu * dt;
      var N = 1000, finals = [], band = [];
      for (var d = 0; d <= H; d++) band.push([]);
      for (var n = 0; n < N; n++) {
        var p = 1; band[0].push(p);
        for (var d2 = 1; d2 <= H; d2++) { p *= Math.exp(drift + sd * gauss()); band[d2].push(p); }
        finals.push(p);
      }
      finals.sort(function (a, b) { return a - b; });
      var p5 = quantile(finals, 0.05), p50 = quantile(finals, 0.5), p95 = quantile(finals, 0.95);
      var ploss = finals.filter(function (v) { return v < 1; }).length / N * 100;
      var p30 = finals.filter(function (v) { return v <= 0.7; }).length / N * 100;
      res.innerHTML =
        '<div><dt>' + T.mcP50 + '</dt><dd>' + fmt(p50 * cal.last_price, 2) + '</dd></div>' +
        '<div><dt>' + T.mcRange + '</dt><dd>' + fmt(p5 * cal.last_price, 2) + ' – ' + fmt(p95 * cal.last_price, 2) + '</dd></div>' +
        '<div><dt>' + T.mcPloss + '</dt><dd>' + pct(ploss, 0) + '</dd></div>' +
        '<div><dt>' + T.mcP30 + '</dt><dd>' + pct(p30, 0) + '</dd></div>';
      box.querySelector('[data-mc-cal]').textContent =
        ticker + ' · ' + T.mcLast + ' ' + fmt(cal.last_price, 2) + ' (' + cal.last_date + ') · σ ' + pct(cal.annualized_vol * 100, 0) + ' · ' + T.mcDrift + ' ' + pct(cal.annualized_drift * 100, 1);
      drawFan(band, H);
    }
    function drawFan(band, H) {
      var s = setupCanvas(cv), ctx = s.ctx, w = s.w, h = s.h;
      var pad = { l: 52, r: 12, t: 10, b: 28 };
      var lo = [], mid = [], hi = [];
      band.forEach(function (col) {
        var c = col.slice().sort(function (a, b) { return a - b; });
        lo.push(quantile(c, 0.05)); mid.push(quantile(c, 0.5)); hi.push(quantile(c, 0.95));
      });
      var ymin = Math.min.apply(null, lo), ymax = Math.max.apply(null, hi);
      ymin = Math.min(ymin, 1); ymax = Math.max(ymax, 1);
      var span = (ymax - ymin) || 1; ymin -= span * 0.08; ymax += span * 0.08;
      axes(ctx, w, h, pad, ymin, ymax, function (y) { return fmt(y, 1) + '×'; }, [[pad.l, '0'], [w - pad.r, H + 'd']]);
      var X = function (i) { return pad.l + (w - pad.l - pad.r) * i / H; };
      var Y = function (v) { return pad.t + (h - pad.t - pad.b) * (1 - (v - ymin) / (ymax - ymin)); };
      ctx.fillStyle = 'rgba(211,239,171,.16)'; ctx.beginPath();
      hi.forEach(function (v, i) { i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v)); });
      for (var i = H; i >= 0; i--) ctx.lineTo(X(i), Y(lo[i]));
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#D3EFAB'; ctx.lineWidth = 1.8; ctx.beginPath();
      mid.forEach(function (v, i) { i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v)); }); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.setLineDash([4, 4]); ctx.beginPath();
      ctx.moveTo(pad.l, Y(1)); ctx.lineTo(w - pad.r, Y(1)); ctx.stroke(); ctx.setLineDash([]);
    }
    box.querySelectorAll('[data-ticker]').forEach(function (b) {
      b.addEventListener('click', function () {
        ticker = b.getAttribute('data-ticker');
        box.querySelectorAll('[data-ticker]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        run();
      });
    });
    [horEl, volEl].forEach(function (el) { el.addEventListener('input', run); });
    var t; var ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(function () { clearTimeout(t); t = setTimeout(run, 200); }) : null;
    if (ro) ro.observe(cv); run();
  }

  /* ---------- 3. Anti-overfitting benchmark explorer ---------- */
  function initBenchmark(D) {
    var box = root.querySelector('[data-qme-bm]');
    var cv = box.querySelector('canvas');
    var table = box.querySelector('[data-bm-table]'), nlpBox = box.querySelector('[data-bm-nlp]');
    var task = 'vol_spike_next_day';
    var NAMES = { MajorityBaseline: 'Majority', LogisticL2: 'Logistic L2', LogisticElasticNet: 'Elastic Net', RandomForestReg: 'Random Forest', HistGradientBoostingReg: 'Hist. GB', SoftVotingEnsemble: 'Soft Voting' };
    function draw() {
      var rows = D.model_benchmark.filter(function (r) { return r.task === task; });
      var s = setupCanvas(cv), ctx = s.ctx, w = s.w, h = s.h;
      var pad = { l: 44, r: 12, t: 12, b: 34 };
      var ymin = 0.3, ymax = 0.8;
      axes(ctx, w, h, pad, ymin, ymax, function (y) { return fmt(y, 1); }, []);
      var Y = function (v) { return pad.t + (h - pad.t - pad.b) * (1 - (v - ymin) / (ymax - ymin)); };
      ctx.strokeStyle = 'rgba(114,229,255,.55)'; ctx.setLineDash([4, 4]); ctx.beginPath();
      ctx.moveTo(pad.l, Y(0.5)); ctx.lineTo(w - pad.r, Y(0.5)); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#72E5FF'; ctx.textAlign = 'left'; ctx.fillText('0.5 ' + T.bmChance, pad.l + 6, Y(0.5) - 8);
      var slot = (w - pad.l - pad.r) / rows.length, bw = Math.min(16, slot * 0.28);
      rows.forEach(function (r, i) {
        var cx = pad.l + slot * i + slot / 2;
        ctx.fillStyle = 'rgba(166,166,166,.85)';
        ctx.fillRect(cx - bw - 2, Y(r.wf_roc_auc), bw, (h - pad.b) - Y(r.wf_roc_auc));
        ctx.fillStyle = '#D3EFAB';
        ctx.fillRect(cx + 2, Y(r.holdout_roc_auc), bw, (h - pad.b) - Y(r.holdout_roc_auc));
        ctx.fillStyle = '#a6a6a6'; ctx.textAlign = 'center';
        ctx.fillText(fmt(r.wf_roc_auc, 2), cx - bw / 2 - 2, Y(r.wf_roc_auc) - 5);
        ctx.fillStyle = '#D3EFAB';
        ctx.fillText(fmt(r.holdout_roc_auc, 2), cx + bw / 2 + 2, Y(r.holdout_roc_auc) - 5);
        ctx.fillStyle = '#6b6b6b';
        ctx.save(); ctx.translate(cx, h - pad.b + 12); ctx.rotate(-0.32); ctx.textAlign = 'right';
        ctx.fillText(NAMES[r.model] || r.model, 0, 0); ctx.restore();
      });
      table.innerHTML = '<table><thead><tr><th>' + T.bmModel + '</th><th>' + T.bmWF + '</th><th>' + T.bmHO + '</th><th>' + T.bmGap + '</th></tr></thead><tbody>' +
        rows.map(function (r) {
          var gap = r.overfit_gap_auc, gc = gap > 0.05 ? ' class="qme__bad"' : '';
          return '<tr><td>' + (NAMES[r.model] || r.model) + '</td><td class="mono">' + fmt(r.wf_roc_auc, 3) + '</td><td class="mono">' + fmt(r.holdout_roc_auc, 3) + '</td><td class="mono"' + gc + '>' + fmt(gap, 3) + '</td></tr>';
        }).join('') + '</tbody></table>';
      var abl = D.nlp_ablation.filter(function (r) { return r.task === task; });
      nlpBox.innerHTML = abl.length ?
        '<p class="qme__subh">' + T.bmNlpH + '</p>' + abl.map(function (r) {
          return '<div class="qme__abl"><span>' + (r.feature_set === 'market_only' ? T.bmMarket : T.bmMarketNlp) + ' (' + r.n_features + ')</span><b class="mono">' + fmt(r.holdout_roc_auc, 3) + ' AUC</b></div>';
        }).join('') : '';
    }
    box.querySelectorAll('[data-task]').forEach(function (b) {
      b.addEventListener('click', function () {
        task = b.getAttribute('data-task');
        box.querySelectorAll('[data-task]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        draw();
      });
    });
    var t; var ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(function () { clearTimeout(t); t = setTimeout(draw, 120); }) : null;
    if (ro) ro.observe(cv); draw();
  }

  /* ---------- 4. Live headline NLP scorer ---------- */
  function initNLP(D) {
    var box = root.querySelector('[data-qme-nlp]');
    if (!box) return;
    var M = D.nlp_client_model;
    var ta = box.querySelector('textarea'), out = box.querySelector('[data-nlp-out]');
    var negSet = {}; M.negation_words.forEach(function (w) { negSet[w] = 1; });
    function weight(tok) {
      var cands = [tok, tok.replace(/s$/, ''), tok.replace(/es$/, ''), tok.replace(/ed$/, ''), tok.replace(/d$/, ''), tok.replace(/ing$/, '')];
      for (var i = 0; i < cands.length; i++) {
        if (M.positive_weights[cands[i]]) return M.positive_weights[cands[i]];
        if (M.negative_weights[cands[i]]) return -M.negative_weights[cands[i]];
      }
      return 0;
    }
    function score(text) {
      var toks = text.toLowerCase().replace(/[’‘]/g, "'").match(/[a-z']+/g) || [];
      var raw = 0, hits = [];
      toks.forEach(function (tok, i) {
        var w = weight(tok.replace(/'/g, ''));
        if (!w) return;
        var negated = toks.slice(Math.max(0, i - 3), i).some(function (x) { return negSet[x] || negSet[x.replace(/'/g, '')]; });
        if (negated) w = -w;
        raw += w; hits.push({ tok: tok, w: w });
      });
      return { raw: raw, hits: hits };
    }
    function bucketFor(label) {
      return D.nlp_impact.buckets.filter(function (b) { return b.sentiment_label === label; })[0];
    }
    function render() {
      var text = ta.value.trim();
      if (!text) { out.innerHTML = '<p class="qme__muted">' + T.nlpHint + '</p>'; return; }
      var r = score(text);
      var label = r.raw >= 0.8 ? 'positive' : r.raw <= -0.8 ? 'negative' : 'neutral';
      var labelTxt = label === 'positive' ? T.nlpPos : label === 'negative' ? T.nlpNeg : T.nlpNeu;
      var b = bucketFor(label);
      var norm = Math.tanh(r.raw / 3);
      out.innerHTML =
        '<div class="qme__score qme__score--' + label + '"><span class="qme__score-n mono">' + fmt(norm, 2) + '</span>' +
        '<span class="qme__score-l">' + labelTxt + '</span></div>' +
        (b ? '<dl class="qme__impact">' +
          '<div><dt>' + T.nlpD0 + '</dt><dd class="mono">' + (b.mean_excess_d0_pct >= 0 ? '+' : '') + fmt(b.mean_excess_d0_pct, 2) + '%</dd></div>' +
          '<div><dt>' + T.nlpSwing + '</dt><dd class="mono">' + fmt(b.mean_abs_move_d0_pct, 2) + '%</dd></div>' +
          '<div><dt>' + T.nlpN + '</dt><dd class="mono">' + b.n_articles + '</dd></div></dl>' : '') +
        (r.hits.length ? '<p class="qme__hits mono">' + r.hits.map(function (h) { return '<span class="' + (h.w > 0 ? 'qme__hitp' : 'qme__hitn') + '">' + h.tok + ' ' + fmt(h.w, 1) + '</span>'; }).join(' ') + '</p>' : '');
    }
    var samples = box.querySelector('[data-nlp-samples]');
    samples.innerHTML = M.sample_headlines.map(function (s, i) {
      return '<button type="button" class="chip" data-i="' + i + '">' + s.ticker + ': ' + s.headline + '</button>';
    }).join('');
    samples.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        ta.value = M.sample_headlines[+b.getAttribute('data-i')].headline; render();
      });
    });
    var t; ta.addEventListener('input', function () { clearTimeout(t); t = setTimeout(render, 180); });
    render();
  }
})();
