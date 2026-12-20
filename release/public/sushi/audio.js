'use strict';
(function (root) {
  // Schedule beats on the audio clock, ahead of the next paint. All times are seconds.
  class Kit {
    constructor() {
      this.voices = new Set();
      this.next = null;
      this.enabled = true;
    }
    get outputDelay() {
      const seconds = this.context?.outputLatency;
      return Number.isFinite(seconds) ? Math.min(200, Math.max(0, Math.round(seconds * 1000))) : 0;
    }
    wake() {
      if (!this.enabled) return;
      try {
        const Context = root.AudioContext || root.webkitAudioContext;
        if (Context) this.context ??= new Context({ latencyHint: 'interactive' });
        if (this.context?.state === 'suspended') this.context.resume().catch(() => {});
      } catch { /* visuals still work when the device has no audio */ }
    }
    clear() {
      this.next = null;
      for (const voice of this.voices) {
        voice.stop();
        voice.disconnect();
      }
      this.voices.clear();
    }
    tone(pitch, duration = .1, volume = .044, delay = 0, type = 'sine', endPitch = pitch) {
      const audio = this.context;
      if (!this.enabled || audio?.state !== 'running') return;
      const time = audio.currentTime + Math.max(0, delay);
      const voice = audio.createOscillator(), gain = audio.createGain();
      voice.type = type;
      voice.frequency.setValueAtTime(pitch, time);
      if (endPitch !== pitch) voice.frequency.exponentialRampToValueAtTime(endPitch, time + duration * .65);
      gain.gain.setValueAtTime(.0001, time);
      gain.gain.exponentialRampToValueAtTime(volume, time + .003);
      gain.gain.exponentialRampToValueAtTime(.0001, time + duration);
      voice.connect(gain).connect(audio.destination);
      voice.onended = () => {
        voice.disconnect();
        gain.disconnect();
        this.voices.delete(voice);
      };
      this.voices.add(voice);
      voice.start(time);
      voice.stop(time + duration + .01);
    }
    melody(notes) { notes.forEach((n, i) => this.tone(n, .19, .06, i * .078)); }
    schedule(time, period, lead, hot, market = -1) {
      if (!this.enabled || this.context?.state !== 'running') return;
      const cursor = time + lead / 1000;
      // Skip missed beats after a stall rather than playing a burst.
      this.next = Math.max(this.next ?? 0, Math.ceil((cursor - .05) / period));
      while (this.next * period <= cursor + .145) {
        const n = this.next++;
        const delay = Math.max(0, n * period - cursor);
        const down = n % 4 === 0;
        this.tone(down ? 950 : 740, .074, down ? .065 : .05, delay, 'triangle', 450);
        this.tone(down ? 238 : 182, .135, down ? .09 : .06, delay, 'sine', 84);
        if (hot) {
          const rootNote = [392, 440, 523.25, 349.23, 392][market + 1];
          const melody = [1, 1.25, 1.5, 2, 1.5, 1.25, 1.5, 1.125];
          this.tone(rootNote * melody[n % 8], .21, .032, delay);
        }
      }
    }
    feedback(out) {
      if (out.tap.grade === 'repeat') this.tone(255, .1, .047, 0, 'triangle', 146);
      else if (!out.tap.hit) this.tone(out.tap.ms < 0 ? 349 : 294, .115, .05, 0, 'triangle');
      else if (out.entered) this.melody([523, 659, 784, 1047, 1319]);
      else if (out.hits === 2) this.melody(out.tap.center ? [784, 988, 1319] : [659, 784, 988]);
      else if (out.tap.center) this.melody([784, 1175]);
      else this.tone(659, .15, .065);
    }
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = Kit;
  else root.SushiKit = Kit;
})(globalThis);
