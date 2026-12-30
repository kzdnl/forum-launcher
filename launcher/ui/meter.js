// Tells how loud a voice is ten times a second. It runs with the sound itself, so it goes on
// while the window is hidden behind the game and its timers sleep.
registerProcessor(
  "meter",
  class extends AudioWorkletProcessor {
    constructor() {
      super();
      this.sum = 0;
      this.count = 0;
    }
    process([input]) {
      const data = input?.[0];
      if (data) for (const x of data) this.sum += x * x;
      this.count += data?.length || 128;
      if (this.count >= sampleRate / 10) {
        this.port.postMessage(Math.sqrt(this.sum / this.count));
        this.sum = this.count = 0;
      }
      return true;
    }
  },
);
