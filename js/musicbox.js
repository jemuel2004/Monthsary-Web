/* ==========================================================================
   🎶 A tiny music box
   An original little waltz-lullaby, "played" by a music box that is built
   right inside the browser, so no audio file is needed.
   It is used for any song whose src is "musicbox" in js/config.js.
   ========================================================================== */
window.MusicBox = (() => {
  'use strict';

  const SR = 22050;          // sample rate (plenty for a music box)
  const BPM = 88;
  const BEAT = 60 / BPM;
  const BAR = BEAT * 3;      // 3/4 waltz
  const LEAD = 0.25;

  // chord name -> [root note (MIDI), third interval]
  const CHORDS = { C: [48, 4], Am: [57, 3], F: [53, 4], G: [55, 4], Em: [52, 3] };
  const PROGRESSION = ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'G', 'Am', 'Em', 'F', 'C', 'F', 'G', 'C', 'C'];

  // melody, bar by bar: [note (MIDI), start beat]
  const MELODY = [
    [[76, 0], [74, 1.5], [72, 2]],
    [[76, 0], [81, 1]],
    [[79, 0], [77, 1.5], [76, 2]],
    [[74, 0], [79, 2]],
    [[76, 0], [74, 1.5], [72, 2]],
    [[76, 0], [81, 1], [83, 2]],
    [[84, 0], [83, 1.5], [81, 2]],
    [[79, 0]],
    [[81, 0], [84, 1], [88, 2]],
    [[86, 0], [84, 1.5], [83, 2]],
    [[81, 0], [84, 1], [81, 2]],
    [[79, 0], [76, 2]],
    [[81, 0], [79, 1.5], [77, 2]],
    [[77, 0], [76, 1], [74, 2]],
    [[72, 0]],
    [[76, 0], [79, 1], [84, 2]]
  ];

  // a music-box tine: a sine fundamental plus quickly fading bright overtones
  // [frequency ratio, loudness, how long it rings]
  const PARTIALS = [[1, 1, 1], [2, .2, .45], [3, .08, .25], [4.2, .05, .15], [6.27, .1, .06]];

  const PASSES = 2;
  const TAIL = 4.8;
  const DURATION = LEAD + (PASSES * 16 - 1) * BAR + 0.8 + TAIL;

  let url = null;
  let promise = null;
  let silent = null;

  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const jitter = s => (Math.random() * 2 - 1) * s;
  const breathe = () => new Promise(r => setTimeout(r, 0));   // let the page keep animating

  function schedule() {
    const notes = [];
    for (let pass = 0; pass < PASSES; pass++) {
      for (let bar = 0; bar < 16; bar++) {
        const start = LEAD + (pass * 16 + bar) * BAR;
        if (pass === PASSES - 1 && bar === 15) {
          // the ending: a slow rolled C major chord that rings out
          [48, 55, 60, 64, 67, 72, 76, 79, 84].forEach((m, k) =>
            notes.push({ t: start + k * 0.09, m, v: k === 0 ? .5 : .42 }));
          continue;
        }
        const [root, third] = CHORDS[PROGRESSION[bar]];
        const pattern = [root, root + 7, root + 12, root + 12 + third, root + 12, root + 7];
        pattern.forEach((m, k) => notes.push({ t: start + k * BEAT / 2, m, v: k === 0 ? .42 : .26 }));
        MELODY[bar].forEach(([m, beat]) => {
          notes.push({ t: start + beat * BEAT, m, v: .8 });
          // the second time around, a soft sparkle an octave higher
          if (pass === 1) notes.push({ t: start + beat * BEAT + .012, m: m + 12, v: .2 });
        });
      }
    }
    // tiny human imperfections
    notes.forEach(n => { n.t = Math.max(0, n.t + jitter(.006)); n.v *= 0.93 + Math.random() * 0.12; });
    return notes;
  }

  // one plucked tine at full volume, made from decaying sine waves
  function synthPitch(m) {
    const f = mtof(m);
    const ring = Math.min(2.6, 2.2 * Math.sqrt(440 / f));
    const n = Math.ceil(ring * 1.6 * SR) + 1;
    const out = new Float32Array(n);
    const attack = Math.round(.003 * SR);
    for (const [ratio, amp, dk] of PARTIALS) {
      const pf = f * ratio;
      if (pf > SR * .45) continue;
      const len = Math.min(n, Math.ceil(Math.max(.06, ring * dk) * 1.6 * SR));
      const decay = Math.pow(1e-4, 1 / len);
      const w = 2 * Math.PI * pf / SR;
      const c = 2 * Math.cos(w);
      let y1 = Math.sin(-w), y2 = Math.sin(-2 * w), g = amp;
      for (let k = 0; k < len; k++) {
        const y = c * y1 - y2;
        y2 = y1;
        y1 = y;
        out[k] += y * g * (k < attack ? k / attack : 1);
        g *= decay;
      }
    }
    return out;
  }

  function encodeWav(samples, sampleRate) {
    const n = samples.length;
    const buffer = new ArrayBuffer(44 + n * 2);
    const view = new DataView(buffer);
    const str = (o, s) => { for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); view.setUint32(4, 36 + n * 2, true); str(8, 'WAVE');
    str(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true); view.setUint16(34, 16, true);
    str(36, 'data'); view.setUint32(40, n * 2, true);
    const pcm = new Int16Array(buffer, 44, n);
    for (let i = 0; i < n; i++) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return buffer;
  }

  async function render() {
    const total = Math.ceil(DURATION * SR);
    const dry = new Float32Array(total);
    const cache = new Map();
    let t0 = performance.now();

    // 1. pluck every note
    for (const note of schedule()) {
      let wave = cache.get(note.m);
      if (!wave) { wave = synthPitch(note.m); cache.set(note.m, wave); }
      const start = Math.round(note.t * SR);
      const end = Math.min(total, start + wave.length);
      for (let s = start, k = 0; s < end; s++, k++) dry[s] += wave[k] * note.v;
      if (performance.now() - t0 > 12) { await breathe(); t0 = performance.now(); }
    }

    // 2. a little room around it (a small Freeverb-style reverb)
    const wet = new Float32Array(total);
    const combs = [557, 593, 641, 677, 709, 751].map(d => ({ b: new Float32Array(d), i: 0, s: 0 }));
    const allpasses = [277, 113].map(d => ({ b: new Float32Array(d), i: 0 }));
    const FEEDBACK = .86, DAMP = .35;
    for (let n = 0; n < total; n++) {
      const x = dry[n] * .2;
      let acc = 0;
      for (let c = 0; c < combs.length; c++) {
        const cb = combs[c];
        const y = cb.b[cb.i];
        cb.s = y * (1 - DAMP) + cb.s * DAMP;
        cb.b[cb.i] = x + cb.s * FEEDBACK;
        if (++cb.i === cb.b.length) cb.i = 0;
        acc += y;
      }
      for (let a = 0; a < allpasses.length; a++) {
        const ap = allpasses[a];
        const bo = ap.b[ap.i];
        const y = bo - acc;
        ap.b[ap.i] = acc + bo * .5;
        if (++ap.i === ap.b.length) ap.i = 0;
        acc = y;
      }
      wet[n] = acc;
      if ((n & 16383) === 0 && performance.now() - t0 > 12) { await breathe(); t0 = performance.now(); }
    }

    // 3. mix, soften the very top, normalise and fade out
    let rd = 0, rw = 0;
    for (let n = 0; n < total; n += 7) { rd += dry[n] * dry[n]; rw += wet[n] * wet[n]; }
    const wetGain = rw > 0 ? .5 * Math.sqrt(rd / rw) : 0;
    const a = 1 - Math.exp(-2 * Math.PI * 6500 / SR);
    let lp = 0, peak = 0;
    for (let n = 0; n < total; n++) {
      lp += a * (dry[n] * .9 + wet[n] * wetGain - lp);
      dry[n] = lp;
      const ab = lp < 0 ? -lp : lp;
      if (ab > peak) peak = ab;
    }
    const gain = peak > 0 ? .9 / peak : 1;
    const fade = Math.floor(SR * .8);
    for (let n = 0; n < total; n++) {
      const fromEnd = total - n;
      dry[n] *= fromEnd < fade ? gain * fromEnd / fade : gain;
    }
    await breathe();
    url = URL.createObjectURL(new Blob([encodeWav(dry, SR)], { type: 'audio/wav' }));
    return url;
  }

  return {
    duration: DURATION,
    /** the finished song's url, or null if it is not ready yet */
    readyUrl: () => url,
    /** builds the song once (well under a second) and resolves with its url */
    getUrl() {
      if (url) return Promise.resolve(url);
      if (!promise) promise = render().catch(err => { promise = null; throw err; });
      return promise;
    },
    /** a tenth of a second of silence, used to wake up audio on phones */
    silentUrl() {
      if (!silent) silent = URL.createObjectURL(new Blob([encodeWav(new Float32Array(2205), SR)], { type: 'audio/wav' }));
      return silent;
    },
    isSilent: src => !!silent && src === silent
  };
})();
