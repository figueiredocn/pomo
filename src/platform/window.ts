import { getCurrentWindow, currentMonitor, LogicalSize, PhysicalPosition } from '@tauri-apps/api/window';
import { invoke } from '@tauri-apps/api/core';

const win = getCurrentWindow();

interface Area {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
export interface Offset {
  dx: number | null;
  dy: number | null;
}

const MARGIN_RIGHT = 6;
const MARGIN_BOTTOM = 4;

let size = { w: 220, h: 64 };
let scale = 1;
let area: Area = { left: 0, top: 0, right: 1920, bottom: 1032 };
let programmatic = false;
let lastMove = 0;
let getOffset: () => Offset = () => ({ dx: null, dy: null });
let setOffset: (dx: number | null, dy: number | null) => void = () => {};

/** Área útil (tela sem a barra de tarefas), em pixels físicos. */
async function readArea(): Promise<Area> {
  try {
    const r = await invoke<[number, number, number, number] | null>('work_area');
    if (r) return { left: r[0], top: r[1], right: r[2], bottom: r[3] };
  } catch {
    /* cai no plano B abaixo */
  }
  const m = await currentMonitor();
  if (m) {
    return {
      left: m.position.x,
      top: m.position.y,
      right: m.position.x + m.size.width,
      bottom: m.position.y + m.size.height - Math.round(48 * m.scaleFactor),
    };
  }
  return area;
}

/** Encosta a janela no canto inferior direito da área útil, logo acima da barra de tarefas. */
export async function place(): Promise<void> {
  area = await readArea();
  scale = await win.scaleFactor();
  const wPx = Math.round(size.w * scale);
  const hPx = Math.round(size.h * scale);
  const o = getOffset();
  const dx = o.dx ?? Math.round(MARGIN_RIGHT * scale);
  const dy = o.dy ?? Math.round(MARGIN_BOTTOM * scale);
  const x = Math.max(area.left, Math.min(area.right - wPx - dx, area.right - wPx));
  const y = Math.max(area.top, Math.min(area.bottom - hPx - dy, area.bottom - hPx));
  programmatic = true;
  try {
    await win.setPosition(new PhysicalPosition(x, y));
  } finally {
    setTimeout(() => {
      programmatic = false;
    }, 250);
  }
}

/** Ajusta o tamanho da janela ao conteúdo (a âncora é o canto inferior direito). */
export async function fit(w: number, h: number): Promise<void> {
  if (w === size.w && h === size.h) return;
  size = { w, h };
  await win.setSize(new LogicalSize(w, h));
  await place();
}

export async function resetPosition(): Promise<void> {
  setOffset(null, null);
  await place();
}

export async function setClickThrough(on: boolean): Promise<void> {
  await win.setIgnoreCursorEvents(on);
}

export async function toggleVisible(): Promise<void> {
  if (await win.isVisible()) await win.hide();
  else await win.show();
}

export async function hideMini(): Promise<void> {
  await win.hide();
}

export function startDrag(): void {
  void win.startDragging();
}

export async function initPlacement(
  get: () => Offset,
  set: (dx: number | null, dy: number | null) => void,
): Promise<void> {
  getOffset = get;
  setOffset = set;
  await place();
  await win.show();

  // Depois de arrastar, grava a distância às bordas para restaurar a posição.
  await win.onMoved(({ payload }) => {
    if (programmatic) return;
    lastMove = Date.now();
    const wPx = Math.round(size.w * scale);
    const hPx = Math.round(size.h * scale);
    setOffset(Math.round(area.right - (payload.x + wPx)), Math.round(area.bottom - (payload.y + hPx)));
  });

  // A barra de tarefas também fica "sempre no topo": reafirma a cada poucos segundos.
  setInterval(() => {
    void win.setAlwaysOnTop(true);
  }, 3000);
  // Acompanha mudanças de resolução, escala, monitor ou posição da barra.
  setInterval(() => {
    if (Date.now() - lastMove > 2000) void place();
  }, 5000);
}
