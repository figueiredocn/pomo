import type { Durations, Mode } from './machine';

export interface Profile {
  id: string;
  name: string;
  focus: number;
  short: number;
  long: number;
  every: number;
  builtin?: boolean;
}

export const BUILTIN: Profile[] = [
  { id: 'classico', name: 'Clássico', focus: 25, short: 5, long: 15, every: 4, builtin: true },
  { id: 'longo', name: 'Longo', focus: 50, short: 10, long: 20, every: 4, builtin: true },
  { id: 'maratona', name: 'Maratona', focus: 90, short: 15, long: 30, every: 4, builtin: true },
];

export interface Settings {
  mode: Mode;
  profileId: string;
  custom: Profile[];
  /** Segundos da contagem de confirmação do descanso. */
  confirmSec: number;
  sound: boolean;
  volume: number;
  background: 'translucent' | 'transparent';
  clickThrough: boolean;
  /** Verifica novas versões no GitHub (uma consulta a cada 6 h). */
  checkUpdates: boolean;
  /** Versão cujo aviso o usuário dispensou ("Depois"); volta só com uma versão mais nova. */
  dismissedUpdate: string | null;
  /** Distância (px físicos) da mini-janela às bordas direita/inferior da área útil. */
  dx: number | null;
  dy: number | null;
}

export const DEFAULTS: Settings = {
  mode: 'pomodoro',
  profileId: 'classico',
  custom: [],
  confirmSec: 5,
  sound: true,
  volume: 0.6,
  background: 'translucent',
  clickThrough: false,
  checkUpdates: true,
  dismissedUpdate: null,
  dx: null,
  dy: null,
};

const KEY = 'pomo.settings.v1';
export type Store = Pick<Storage, 'getItem' | 'setItem'>;

function clamp(n: unknown, min: number, max: number, fallback: number): number {
  const v = Number(n);
  return Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;
}

export function sanitizeProfile(p: Partial<Profile>, fallback: Profile = BUILTIN[0]): Profile {
  return {
    id: typeof p.id === 'string' && p.id ? p.id : fallback.id,
    name: typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 40) : fallback.name,
    focus: clamp(p.focus, 1, 240, fallback.focus),
    short: clamp(p.short, 1, 120, fallback.short),
    long: clamp(p.long, 1, 240, fallback.long),
    every: clamp(p.every, 1, 12, fallback.every),
  };
}

function sanitize(raw: Partial<Settings>): Settings {
  const d = DEFAULTS;
  const custom = Array.isArray(raw.custom)
    ? raw.custom.map((p) => sanitizeProfile(p as Partial<Profile>, BUILTIN[0]))
    : [];
  return {
    mode: raw.mode === 'free' ? 'free' : 'pomodoro',
    profileId: typeof raw.profileId === 'string' ? raw.profileId : d.profileId,
    custom,
    confirmSec: clamp(raw.confirmSec, 1, 60, d.confirmSec),
    sound: raw.sound !== false,
    volume: typeof raw.volume === 'number' ? Math.min(1, Math.max(0, raw.volume)) : d.volume,
    background: raw.background === 'transparent' ? 'transparent' : 'translucent',
    clickThrough: raw.clickThrough === true,
    checkUpdates: raw.checkUpdates !== false,
    dismissedUpdate: typeof raw.dismissedUpdate === 'string' ? raw.dismissedUpdate.slice(0, 40) : null,
    dx: typeof raw.dx === 'number' ? raw.dx : null,
    dy: typeof raw.dy === 'number' ? raw.dy : null,
  };
}

export function loadSettings(store: Store = localStorage): Settings {
  try {
    const txt = store.getItem(KEY);
    return sanitize(txt ? (JSON.parse(txt) as Partial<Settings>) : {});
  } catch {
    return sanitize({});
  }
}

export function saveSettings(s: Settings, store: Store = localStorage): void {
  store.setItem(KEY, JSON.stringify(s));
}

/** Lê o estado mais recente, aplica o patch e grava (evita sobrescrever dados de outra janela). */
export function updateSettings(patch: Partial<Settings>, store: Store = localStorage): Settings {
  const next = sanitize({ ...loadSettings(store), ...patch });
  saveSettings(next, store);
  return next;
}

export function allProfiles(s: Settings): Profile[] {
  return [...BUILTIN, ...s.custom];
}

export function activeProfile(s: Settings): Profile {
  return allProfiles(s).find((p) => p.id === s.profileId) ?? BUILTIN[0];
}

export function durationsOf(p: Profile): Durations {
  return { focus: p.focus, short: p.short, long: p.long, every: p.every };
}
