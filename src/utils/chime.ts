/**
 * Zero-dependency Web Audio chime helper for subtle Watchdog & timer alerts.
 * Creates an AudioContext lazily only when played so idle memory cost is zero.
 */
export function playChime(kind: 'stop' | 'warn' | 'ok' = 'ok'): void {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const notes =
      kind === 'warn'
        ? [440, 330]
        : kind === 'stop'
          ? [523.25, 392]
          : [523.25, 659.25];
    const startAt = ctx.currentTime + 0.01;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startAt + idx * 0.14);

      gain.gain.setValueAtTime(0.0001, startAt + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.08, startAt + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + idx * 0.14 + 0.22);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt + idx * 0.14);
      osc.stop(startAt + idx * 0.14 + 0.24);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 650);
  } catch {
    // Ignore autoplay/audio device restrictions
  }
}
