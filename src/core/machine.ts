export type Phase = 'idle' | 'focus' | 'short' | 'long' | 'free' | 'confirmBreak' | 'awaitFocus';
export type Mode = 'pomodoro' | 'free';

/** Durações em minutos. */
export interface Durations {
  focus: number;
  short: number;
  long: number;
  /** Uma pausa longa a cada N focos concluídos. */
  every: number;
}

export interface SessionRecord {
  start: number;
  end: number;
  type: 'focus' | 'break' | 'free';
  seconds: number;
}

export interface MachineEvents {
  onChange?: () => void;
  /** O foco terminou e o app pergunta se inicia o descanso. */
  onFocusEnd?: () => void;
  onBreakStart?: (kind: 'short' | 'long', auto: boolean) => void;
  /** O descanso terminou e o app espera o usuário confirmar a volta ao foco. */
  onBreakEnd?: () => void;
  onSession?: (s: SessionRecord) => void;
}

export interface Snapshot {
  phase: Phase;
  paused: boolean;
  mode: Mode;
  /** Segundos exibidos: restante (contagem regressiva) ou decorrido (timer livre). */
  seconds: number;
  totalSeconds: number | null;
  /** 0..1 da fase atual; null no timer livre. */
  progress: number | null;
  confirmLeft: number;
  /** 1..0 durante a contagem de confirmação do descanso. */
  confirmFrac: number;
  completedFocus: number;
}

const RUNNING: Phase[] = ['focus', 'short', 'long', 'free'];

/**
 * Máquina de estados do relógio. O tempo é sempre calculado a partir do relógio
 * (`clock`), nunca somando ticks, então não acumula atraso se o PC travar.
 */
export class Machine {
  phase: Phase = 'idle';
  paused = false;
  mode: Mode = 'pomodoro';
  completedFocus = 0;

  private startedAt = 0;
  private accMs = 0;
  private durMs = 0;
  private confirmDeadline = 0;

  constructor(
    private cfg: Durations,
    private ev: MachineEvents = {},
    private clock: () => number = Date.now,
    private confirmSec = 5,
  ) {}

  setConfig(cfg: Durations, confirmSec: number): void {
    this.cfg = cfg;
    this.confirmSec = confirmSec;
    this.ev.onChange?.();
  }

  setMode(mode: Mode, now: number = this.clock()): void {
    if (mode === this.mode) return;
    this.reset(now);
    this.mode = mode;
    this.ev.onChange?.();
  }

  private elapsedMs(now: number): number {
    return this.paused || this.startedAt === 0 ? this.accMs : this.accMs + (now - this.startedAt);
  }

  private begin(phase: Phase, now: number): void {
    this.phase = phase;
    this.paused = false;
    this.accMs = 0;
    this.startedAt = now;
    this.durMs =
      phase === 'focus'
        ? this.cfg.focus * 60000
        : phase === 'short'
          ? this.cfg.short * 60000
          : phase === 'long'
            ? this.cfg.long * 60000
            : 0;
  }

  private halt(phase: Phase): void {
    this.phase = phase;
    this.paused = false;
    this.accMs = 0;
    this.startedAt = 0;
    this.durMs = 0;
  }

  private record(type: SessionRecord['type'], now: number, seconds: number): void {
    if (seconds < 1) return;
    this.ev.onSession?.({ start: now - seconds * 1000, end: now, type, seconds });
  }

  start(now: number = this.clock()): void {
    if (this.phase === 'idle') {
      this.begin(this.mode === 'free' ? 'free' : 'focus', now);
      this.ev.onChange?.();
    } else {
      this.resume(now);
    }
  }

  pause(now: number = this.clock()): void {
    if (!RUNNING.includes(this.phase) || this.paused) return;
    this.accMs = this.elapsedMs(now);
    this.paused = true;
    this.ev.onChange?.();
  }

  resume(now: number = this.clock()): void {
    if (!this.paused) return;
    this.startedAt = now;
    this.paused = false;
    this.ev.onChange?.();
  }

  /** Botão principal: inicia, pausa, retoma ou confirma, conforme a fase. */
  toggle(now: number = this.clock()): void {
    switch (this.phase) {
      case 'idle':
        this.start(now);
        break;
      case 'confirmBreak':
        this.confirmBreak(true, false, now);
        break;
      case 'awaitFocus':
        this.confirmFocus(now);
        break;
      default:
        if (this.paused) this.resume(now);
        else this.pause(now);
    }
  }

  tick(now: number = this.clock()): void {
    if (this.paused) return;
    if (this.phase === 'focus' || this.phase === 'short' || this.phase === 'long') {
      if (this.elapsedMs(now) >= this.durMs) this.finish(now);
    } else if (this.phase === 'confirmBreak' && now >= this.confirmDeadline) {
      this.confirmBreak(true, true, now);
    }
  }

  private finish(now: number): void {
    const secs = Math.round(this.durMs / 1000);
    if (this.phase === 'focus') {
      this.record('focus', now, secs);
      this.completedFocus++;
      this.halt('confirmBreak');
      this.confirmDeadline = now + this.confirmSec * 1000;
      this.ev.onFocusEnd?.();
    } else {
      this.record('break', now, secs);
      this.halt('awaitFocus');
      this.ev.onBreakEnd?.();
    }
    this.ev.onChange?.();
  }

  /** Responde ao aviso de fim de foco. `auto` indica que a contagem zerou sem resposta. */
  confirmBreak(yes: boolean, auto = false, now: number = this.clock()): void {
    if (this.phase !== 'confirmBreak') return;
    if (yes) {
      const kind: 'short' | 'long' =
        this.completedFocus > 0 && this.completedFocus % this.cfg.every === 0 ? 'long' : 'short';
      this.begin(kind, now);
      this.ev.onBreakStart?.(kind, auto);
    } else {
      this.begin('focus', now);
    }
    this.ev.onChange?.();
  }

  /** Confirma a volta ao foco depois do descanso (nunca é automático). */
  confirmFocus(now: number = this.clock()): void {
    if (this.phase !== 'awaitFocus') return;
    this.begin('focus', now);
    this.ev.onChange?.();
  }

  skip(now: number = this.clock()): void {
    switch (this.phase) {
      case 'focus':
        this.record('focus', now, Math.round(this.elapsedMs(now) / 1000));
        this.begin('short', now);
        this.ev.onBreakStart?.('short', false);
        break;
      case 'short':
      case 'long':
        this.record('break', now, Math.round(this.elapsedMs(now) / 1000));
        this.begin('focus', now);
        break;
      case 'confirmBreak':
        this.confirmBreak(true, false, now);
        return;
      case 'awaitFocus':
        this.confirmFocus(now);
        return;
      case 'free':
        this.reset(now);
        return;
      default:
        return;
    }
    this.ev.onChange?.();
  }

  reset(now: number = this.clock()): void {
    if (this.phase === 'free') this.record('free', now, Math.round(this.elapsedMs(now) / 1000));
    this.halt('idle');
    this.completedFocus = 0;
    this.ev.onChange?.();
  }

  snapshot(now: number = this.clock()): Snapshot {
    const el = this.elapsedMs(now);
    let seconds = 0;
    let totalSeconds: number | null = null;
    let progress: number | null = null;
    let confirmLeft = 0;
    let confirmFrac = 0;
    switch (this.phase) {
      case 'focus':
      case 'short':
      case 'long':
        totalSeconds = this.durMs / 1000;
        seconds = Math.max(0, Math.ceil((this.durMs - el) / 1000));
        progress = Math.min(1, el / this.durMs);
        break;
      case 'free':
        seconds = Math.floor(el / 1000);
        break;
      case 'idle':
        seconds = this.mode === 'free' ? 0 : this.cfg.focus * 60;
        progress = 0;
        break;
      case 'confirmBreak': {
        const left = Math.max(0, this.confirmDeadline - now);
        confirmLeft = Math.ceil(left / 1000);
        confirmFrac = this.confirmSec > 0 ? left / (this.confirmSec * 1000) : 0;
        progress = 1;
        break;
      }
      case 'awaitFocus':
        progress = 1;
        break;
    }
    return {
      phase: this.phase,
      paused: this.paused,
      mode: this.mode,
      seconds,
      totalSeconds,
      progress,
      confirmLeft,
      confirmFrac,
      completedFocus: this.completedFocus,
    };
  }
}

export type AvatarState = 'foco' | 'livre' | 'fim' | 'descanso' | 'acorda' | 'pausado';

export function avatarStateOf(s: Snapshot): AvatarState {
  if (s.paused) return 'pausado';
  switch (s.phase) {
    case 'free':
      return 'livre';
    case 'confirmBreak':
      return 'fim';
    case 'short':
    case 'long':
      return 'descanso';
    case 'awaitFocus':
      return 'acorda';
    default:
      return 'foco';
  }
}

export function formatTime(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(sec).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
