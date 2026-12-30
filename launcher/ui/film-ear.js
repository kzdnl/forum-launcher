// Hears the microphone while the player speaks over a film. It runs with the sound itself, so nothing is
// lost while the page draws the film. Each twentieth of a second it says how loud it is, and once it is
// told to, gives the sound as well.
registerProcessor(
  'film-ear',
  class extends AudioWorkletProcessor {
    constructor() {
      super();
      Object.assign(this, { on: false, data: new Float32Array(sampleRate / 20), n: 0, top: 0 });
      this.port.onmessage = ev => {
        this.on = ev.data;
        this.n = this.top = 0;
      };
    }
    process([input]) {
      const side = input?.[0], n = side?.length || 128;
      for (let i = 0; i < n; i++) {
        const v = side ? side[i] : 0;
        this.data[this.n++] = v;
        this.top = Math.max(this.top, Math.abs(v));
        if (this.n < this.data.length) continue;
        this.port.postMessage({ top: this.top, sound: this.on ? this.data.slice() : null });
        this.n = this.top = 0;
      }
      return true;
    }
  },
);
