/**
 * The notification chime, synthesised rather than shipped as an audio file so
 * the site stays a pile of static text. Two sine partials an octave apart per
 * note, two notes a fifth apart (G5 -> D6), each with a plucked exponential
 * decay — a bell is a struck body, so the attack is immediate and only the
 * tail is long.
 *
 * Shared by the bar's bell and the award toasts.
 *
 * The context is created on the click that plays the first chime: browsers
 * refuse to start one without a gesture, and a suspended context would stay
 * silent for the rest of the page's life.
 */
let audioCtx: AudioContext | null = null;

export function playRing() {
  // Without a click or a key yet, the browser keeps a new context suspended
  // for good; an award earned on load stays quiet instead.
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  audioCtx ??= new AudioContext();
  const ctx = audioCtx;
  // A context can be suspended again when the tab is backgrounded.
  void ctx.resume();

  const start = ctx.currentTime + 0.01;
  for (const [note, freq] of [[0, 783.99], [1, 1174.66]] as const) {
    const at = start + note * 0.12;
    for (const [partial, gain] of [[1, 0.045], [2, 0.015]] as const) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.frequency.value = freq * partial;
      env.gain.setValueAtTime(0, at);
      env.gain.linearRampToValueAtTime(gain, at + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
      osc.connect(env).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.95);
    }
  }
}
