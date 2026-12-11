/* Quantum playground for the rust-quantum-simulator page: UI around qsim-worker.js. */
(function () {
  'use strict';
  var H = 'OPENQASM 2.0;\ninclude "qelib1.inc";\n';
  function ghz(n) {
    var s = H + 'qreg q[' + n + '];\ncreg c[' + n + '];\nh q[0];\n';
    for (var i = 0; i < n - 1; i++) s += 'cx q[' + i + '],q[' + (i + 1) + '];\n';
    return s + 'measure q -> c;\n';
  }
  var PRESETS = {
    bell: { shots: 1000, src: H + 'qreg q[2];\ncreg c[2];\nh q[0];\ncx q[0],q[1];\nmeasure q -> c;\n' },
    ghz: { shots: 1000, src: ghz(5) },
    teleport: { shots: 10000, src: H + 'qreg q[3];\ncreg c[3];\nry(1.1) q[0];\nh q[1];\ncx q[1],q[2];\ncx q[0],q[1];\nh q[0];\ncx q[1],q[2];\ncz q[0],q[2];\nmeasure q -> c;\n' },
    grover: { shots: 1000, src: H + 'qreg q[2];\ncreg c[2];\nh q;\ncz q[0],q[1];\nh q;\nx q;\ncz q[0],q[1];\nx q;\nh q;\nmeasure q -> c;\n' },
    ghz1000: { shots: 100, src: ghz(1000) }
  };

  function init(box) {
    var cfg = JSON.parse(box.querySelector('script[type="application/json"]').textContent);
    var T = cfg.t, es = cfg.lang === 'es', loc = es ? 'es-ES' : 'en-US';
    var $ = function (s) { return box.querySelector(s); };
    var code = $('textarea'), shots = $('[name=shots]'), mode = $('[name=mode]'), run = $('[data-run]');
    var out = $('.qsim__out'), stats = $('.qsim__stats');
    var presets = box.querySelectorAll('[data-preset]');
    var worker = null, ready = false, busy = false, seq = 0;

    function num(x, dp) { return x.toLocaleString(loc, { minimumFractionDigits: dp, maximumFractionDigits: dp, useGrouping: 'always' }); }
    function pct(x) { return es ? num(x * 100, 1) + ' %' : num(x * 100, 1) + '%'; }
    function short(s) { return s.length > 24 ? s.slice(0, 10) + '…' + s.slice(-10) : s; }
    function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

    function setBusy(b) {
      busy = b;
      run.disabled = b || !ready;
      run.textContent = b ? T.running : T.run;
      box.classList.toggle('is-busy', b);
    }
    function fail(msg) { stats.textContent = ''; out.innerHTML = '<p class="qsim__err">' + esc(msg) + '</p>'; }

    function show(r) {
      if (!r.ok) {
        if (r.code === 'parse') {
          var m = es ? r.error.replace(/^line (\d+):/, 'línea $1:') : r.error;
          return fail(T.e_parse + ' ' + m);
        }
        return fail(T['e_' + r.code] || r.error);
      }
      var engine = r.engine === 'stabilizer' ? T.stab : T.sv;
      stats.textContent = T.stats.replace('{q}', num(r.qubits, 0)).replace('{g}', num(r.gates, 0))
        .replace('{engine}', engine).replace('{ms}', num(r.ms, r.ms < 10 ? 1 : 0));
      var max = r.counts.length ? r.counts[0][1] : 1;
      var h = '<div class="qsim__col"><p class="qsim__h mono">' + T.counts +
        (r.distinct > r.counts.length ? ' · ' + num(r.distinct, 0) + ' ' + T.distinct : '') + '</p><ol class="qsim__bars">';
      r.counts.forEach(function (kv) {
        h += '<li><code title="' + esc(kv[0]) + '">' + esc(short(kv[0])) + '</code><span class="qsim__bar"><i style="transform:scaleX(' +
          (kv[1] / max).toFixed(4) + ')"></i></span><b>' + pct(kv[1] / r.shots) + '</b></li>';
      });
      h += '</ol></div>';
      if (r.amps) {
        h += '<div class="qsim__col"><p class="qsim__h mono">' + T.amps + '</p><ol class="qsim__amps">';
        r.amps.forEach(function (a, i) {
          var p = a[0] * a[0] + a[1] * a[1];
          if (p < 1e-10) return;
          var lbl = i.toString(2).padStart(r.qubits, '0');
          var re = num(a[0], 3).replace('-', '−'), im = num(Math.abs(a[1]), 3);
          h += '<li><code>|' + lbl + '⟩</code><span>' + re + (a[1] < 0 ? ' − ' : ' + ') + im + 'i</span><b>' + pct(p) + '</b></li>';
        });
        h += '</ol></div>';
      }
      out.innerHTML = h;
    }

    function exec() {
      if (!ready || busy) return;
      setBusy(true);
      var id = ++seq;
      worker.onmessage = function (e) {
        if (e.data.type === 'result' && e.data.id === id) { setBusy(false); show(e.data.result); }
      };
      worker.postMessage({ id: id, src: code.value, shots: +shots.value, seed: 7, mode: +mode.value });
    }
    function pick(key, go) {
      var p = PRESETS[key];
      code.value = p.src;
      shots.value = String(p.shots);
      mode.value = '0';
      presets.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.preset === key ? 'true' : 'false'); });
      if (go) exec();
    }
    presets.forEach(function (b) { b.addEventListener('click', function () { pick(b.dataset.preset, true); }); });
    code.addEventListener('input', function () { presets.forEach(function (b) { b.setAttribute('aria-pressed', 'false'); }); });
    code.addEventListener('keydown', function (e) { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); exec(); } });
    run.addEventListener('click', exec);

    pick('bell', false);
    setBusy(false);
    stats.textContent = T.loading;
    if (typeof Worker === 'undefined' || typeof WebAssembly === 'undefined') return fail(T.e_load);
    try { worker = new Worker(cfg.worker); } catch (err) { return fail(T.e_load); }
    worker.onmessage = function (e) {
      if (e.data.type === 'ready') { ready = true; setBusy(false); stats.textContent = ''; exec(); }
      else if (e.data.type === 'error') { fail(T.e_load); }
    };
    worker.onerror = function () { setBusy(false); fail(T.e_load); };
  }
  document.querySelectorAll('[data-qsim]').forEach(init);
})();
