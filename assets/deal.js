/* Deal calculator for the acquisition-teardown page.
   A JavaScript port of teardown.scenario.apply / required_uniform_cut and
   teardown.finance.deal_cash_flows / irr (same formulas, same defaults). */
(function (root) {
  'use strict';
  var TAX = 0.25, YEARS = 7, RAMP = 2, EXIT = 12, TARGET = 7;

  function npv(r, cf) { var s = 0; for (var t = 0; t < cf.length; t++) s += cf[t] / Math.pow(1 + r, t); return s; }
  function dnpv(r, cf) { var s = 0; for (var t = 0; t < cf.length; t++) s += -t * cf[t] / Math.pow(1 + r, t + 1); return s; }

  // Safeguarded Newton, as in finance.irr: Newton steps inside the bracket, bisection otherwise.
  function irr(cf) {
    var low = -0.99, high = 10, tol = 1e-10;
    var fl = npv(low, cf), fh = npv(high, cf);
    if (fl === 0) return low;
    if (fh === 0) return high;
    if ((fl > 0) === (fh > 0)) return null;
    var x = (low + high) / 2;
    for (var i = 0; i < 200; i++) {
      var fx = npv(x, cf);
      if (Math.abs(fx) < tol) return x;
      if ((fx > 0) === (fl > 0)) { low = x; fl = fx; } else { high = x; }
      var d = dnpv(x, cf), nw = d ? x - fx / d : null;
      x = (nw !== null && low < nw && nw < high) ? nw : (low + high) / 2;
      if (high - low < tol) return x;
    }
    return x;
  }

  function dealFlows(price, start, target) {
    var f = [-price];
    for (var t = 1; t <= YEARS; t++) {
      var share = RAMP > 0 ? Math.min(t / RAMP, 1) : 1;
      f.push(start + (target - start) * share);
    }
    f[f.length - 1] += Math.max(f[f.length - 1], 0) * EXIT;
    return f;
  }

  // cut: equal share removed from R&D, S&M, G&A; rc: revenue change; pf: price paid / headline price.
  function model(d, cut, rc, pf) {
    var ev = d.ev + d.equity * (pf - 1);
    var rev = d.revenue * (1 + rc);
    var gp = rev * Math.min(d.gross_profit / d.revenue, 1);
    var op = gp - d.opex * (1 - cut);
    var fcf = (op > 0 ? op * (1 - TAX) : op) + d.addback;
    var need = 1 - (gp - (ev / TARGET - d.addback) / (1 - TAX)) / d.opex;
    return {
      ev: ev, revenue: rev, margin: op / rev, fcf: fcf,
      payback: fcf > 0 && ev > 0 ? ev / fcf : null,
      irr: irr(dealFlows(ev, d.fcf_base, fcf)),
      need: need > 1 ? null : Math.max(need, 0)
    };
  }

  root.DealModel = { model: model, irr: irr, dealFlows: dealFlows };
  if (typeof document === 'undefined') return;

  function init(box) {
    var cfg = JSON.parse(box.querySelector('script[type="application/json"]').textContent);
    var T = cfg.t, es = cfg.lang === 'es', deals = cfg.deals;
    var loc = es ? 'es-ES' : 'en-US';
    function num(x, dp) { return x.toLocaleString(loc, { minimumFractionDigits: dp, maximumFractionDigits: dp, useGrouping: 'always' }); }
    function pct(x, dp) { return es ? num(x * 100, dp) + ' %' : num(x * 100, dp) + '%'; }
    function money(x) {
      var m = x / 1e6, s = (m < 0 ? '−' : ''), a = Math.abs(m);
      var v = num(a, a >= 100 ? 0 : 1);
      return es ? s + v + ' M$' : s + '$' + v + 'M';
    }
    function yrs(x) { return num(x, 1) + ' ' + T.years; }

    var cur = 0, $ = function (s) { return box.querySelector(s); };
    var sl = { cut: $('[name=cut]'), rev: $('[name=rev]'), price: $('[name=price]') };
    var tabs = box.querySelectorAll('[data-deal]');

    function render() {
      var d = deals[cur];
      var cut = +sl.cut.value / 100, rc = +sl.rev.value / 100, pf = +sl.price.value / 100;
      var r = model(d, cut, rc, pf);
      $('[data-o=cut]').textContent = pct(cut, 0);
      $('[data-o=rev]').textContent = (rc > 0 ? '+' : '') + pct(rc, 0);
      $('[data-o=price]').textContent = money(d.equity * pf) + (pf === 1 ? ' · ' + T.headline : '');
      $('[data-o=base]').textContent = T.base + ' FY' + d.year + ' · ' + money(d.revenue) + ' ' + T.revenue;
      $('[data-o=ev]').textContent = money(r.ev);
      $('[data-o=margin]').textContent = pct(r.margin, 1);
      $('[data-o=fcf]').textContent = money(r.fcf);
      $('[data-o=payback]').textContent = r.payback === null ? T.never : yrs(r.payback);
      $('[data-o=irr]').textContent = r.irr === null ? T.noirr : pct(r.irr, 1);
      $('[data-o=need]').textContent = r.need === null ? T.unreachable : (r.need === 0 ? T.none : pct(r.need, 0));
      var max = 25, w = r.payback === null ? 0 : Math.min(r.payback / max, 1);
      var bar = $('.calc__fill');
      bar.style.transform = 'scaleX(' + w + ')';
      bar.classList.toggle('is-good', r.payback !== null && r.payback <= TARGET);
      box.classList.toggle('is-neg', r.margin < 0);
    }
    function select(i) {
      cur = i;
      tabs.forEach(function (b, j) { b.setAttribute('aria-pressed', j === i ? 'true' : 'false'); });
      render();
    }
    tabs.forEach(function (b, i) { b.addEventListener('click', function () { select(i); }); });
    Object.keys(sl).forEach(function (k) { sl[k].addEventListener('input', render); });
    $('[data-reset]').addEventListener('click', function () {
      Object.keys(sl).forEach(function (k) { sl[k].value = sl[k].defaultValue; });
      render();
    });
    $('.calc__mark').style.left = (TARGET / 25 * 100) + '%';
    select(0);
  }
  document.querySelectorAll('[data-calc]').forEach(init);
})(typeof window !== 'undefined' ? window : globalThis);
