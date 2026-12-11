/* Runs the Rust simulator (compiled to WebAssembly) off the main thread. */
'use strict';
var ready = WebAssembly.instantiateStreaming
  ? WebAssembly.instantiateStreaming(fetch('qsim.wasm'), {}).catch(function () {
      return fetch('qsim.wasm').then(function (r) { return r.arrayBuffer(); }).then(function (b) { return WebAssembly.instantiate(b, {}); });
    })
  : fetch('qsim.wasm').then(function (r) { return r.arrayBuffer(); }).then(function (b) { return WebAssembly.instantiate(b, {}); });

ready.then(function (m) {
  var x = m.instance.exports;
  self.postMessage({ type: 'ready' });
  self.onmessage = function (e) {
    var q = e.data, bytes = new TextEncoder().encode(q.src);
    var p = x.alloc(bytes.length);
    new Uint8Array(x.memory.buffer, p, bytes.length).set(bytes);
    var t0 = performance.now();
    var out = x.run(p, bytes.length, q.shots, q.seed, q.mode);
    var ms = performance.now() - t0;
    var json = new TextDecoder().decode(new Uint8Array(x.memory.buffer, out, x.out_len()).slice());
    x.dealloc(p, bytes.length);
    var r = JSON.parse(json);
    r.ms = ms;
    self.postMessage({ type: 'result', id: q.id, result: r });
  };
}, function (err) {
  self.postMessage({ type: 'error', message: String(err) });
});
