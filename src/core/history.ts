import type { SessionRecord } from './machine';
import type { Store } from './settings';

const KEY = 'pomo.history.v1';
const KEEP_MS = 90 * 24 * 3600 * 1000;

export function loadHistory(store: Store = localStorage): SessionRecord[] {
  try {
    const txt = store.getItem(KEY);
    const arr = txt ? (JSON.parse(txt) as SessionRecord[]) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function addSession(rec: SessionRecord, store: Store = localStorage, now: number = Date.now()): void {
  const list = loadHistory(store).filter((r) => now - r.end < KEEP_MS);
  list.push(rec);
  store.setItem(KEY, JSON.stringify(list));
}

export interface Totals {
  focus: number;
  free: number;
  breaks: number;
}

function sameDay(a: number, b: number): boolean {
  const x = new Date(a);
  const y = new Date(b);
  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
}

/** Segundos de hoje por tipo (foco, timer livre, descanso). */
export function todayTotals(store: Store = localStorage, now: number = Date.now()): Totals {
  const t: Totals = { focus: 0, free: 0, breaks: 0 };
  for (const r of loadHistory(store)) {
    if (!sameDay(r.end, now)) continue;
    if (r.type === 'focus') t.focus += r.seconds;
    else if (r.type === 'free') t.free += r.seconds;
    else t.breaks += r.seconds;
  }
  return t;
}
