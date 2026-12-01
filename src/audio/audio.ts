export type SoundName = 'focusEnd' | 'breakStart' | 'breakEnd' | 'update';

// Acorde ascendente (fim do foco), duas notas descendentes (início do descanso),
// e três notas suaves chamando de volta (fim do descanso).
const NOTES: Record<SoundName, number[]> = {
  focusEnd: [523.25, 659.25, 783.99],
  breakStart: [659.25, 523.25],
  breakEnd: [392.0, 523.25, 659.25],
  // Dois toques curtos e agudos: o Plin avisando de uma versão nova.
  update: [783.99, 987.77],
};

let ctx: AudioContext | null = null;

export function play(name: SoundName, volume: number, enabled = true): void {
  if (!enabled || volume <= 0) return;
  try {
    const c = (ctx ??= new AudioContext());
    void c.resume();
    const t0 = c.currentTime;
    NOTES[name].forEach((freq, i) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(gain);
      gain.connect(c.destination);
      const s = t0 + i * 0.24;
      gain.gain.setValueAtTime(0.0001, s);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.25 * volume), s + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, s + 0.7);
      osc.start(s);
      osc.stop(s + 0.75);
    });
  } catch {
    /* sem áudio disponível: o alerta visual continua funcionando */
  }
}
