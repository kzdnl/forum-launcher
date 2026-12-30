// A phone keeps the engine of its pages (Android System WebView) as old as its owner leaves it. What the
// launcher's own scripts ask of a newer one stands here, before them all; a newer engine keeps its own.
"use strict";
(() => {
  const give = (of, name, value) => {
    if (typeof of[name] !== "function") Object.defineProperty(of, name, { value, writable: true, configurable: true });
  };
  const at = function (i) {
    i = Math.trunc(i) || 0;
    return this[i < 0 ? this.length + i : i];
  };
  for (const of of [Array.prototype, String.prototype, Object.getPrototypeOf(Uint8Array.prototype)]) give(of, "at", at);
  give(Array.prototype, "findLastIndex", function (test, self) {
    for (let i = this.length - 1; i >= 0; i--) if (test.call(self, this[i], i, this)) return i;
    return -1;
  });
  give(Array.prototype, "findLast", function (test, self) {
    return this[this.findLastIndex(test, self)];
  });
})();
