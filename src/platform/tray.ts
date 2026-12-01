import { TrayIcon } from '@tauri-apps/api/tray';
import { CheckMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu } from '@tauri-apps/api/menu';
import { Image } from '@tauri-apps/api/image';
import type { AvatarState, Mode, Snapshot } from '../core/machine';
import { formatTime } from '../core/machine';
import { allProfiles, type Settings } from '../core/settings';
import { PHASE_LABEL } from '../avatar/avatar';
import type { UpdateInfo } from '../core/update';

export interface TrayApi {
  settings: () => Settings;
  update: () => UpdateInfo | null;
  openUpdate: () => void;
  toggle: () => void;
  skip: () => void;
  reset: () => void;
  setMode: (mode: Mode) => void;
  setProfile: (id: string) => void;
  openSettings: () => void;
  toggleVisible: () => void;
  quit: () => void;
}

type IconKey = 'foco' | 'livre' | 'descanso' | 'pausado';

function iconKey(s: AvatarState): IconKey {
  if (s === 'fim') return 'foco';
  if (s === 'acorda') return 'descanso';
  return s;
}

const icons = new Map<IconKey, Image>();
let tray: TrayIcon | null = null;
let api: TrayApi;
let currentIcon: IconKey | null = null;
let currentTip = '';
let currentMenuKey = '';
let busy = false;

async function loadIcon(key: IconKey): Promise<Image> {
  const cached = icons.get(key);
  if (cached) return cached;
  const res = await fetch(`/tray/${key}.png`);
  const img = await Image.fromBytes(new Uint8Array(await res.arrayBuffer()));
  icons.set(key, img);
  return img;
}

function toggleText(s: Snapshot): string {
  if (s.phase === 'idle') return 'Iniciar';
  if (s.phase === 'confirmBreak') return 'Iniciar descanso';
  if (s.phase === 'awaitFocus') return 'Voltar ao foco';
  return s.paused ? 'Retomar' : 'Pausar';
}

async function buildMenu(s: Snapshot): Promise<Menu> {
  const settings = api.settings();
  const sep = () => PredefinedMenuItem.new({ item: 'Separator' });
  const profileItems = await Promise.all(
    allProfiles(settings).map((p) =>
      CheckMenuItem.new({
        text: `${p.name} (${p.focus}/${p.short})`,
        checked: p.id === settings.profileId,
        action: () => api.setProfile(p.id),
      }),
    ),
  );
  const modeItems = await Promise.all([
    CheckMenuItem.new({ text: 'Pomodoro', checked: s.mode === 'pomodoro', action: () => api.setMode('pomodoro') }),
    CheckMenuItem.new({ text: 'Timer livre', checked: s.mode === 'free', action: () => api.setMode('free') }),
  ]);
  const up = api.update();
  const head = up
    ? [MenuItem.new({ text: `⬆ Atualização disponível: v${up.version}`, action: () => api.openUpdate() }), sep()]
    : [];
  const items = await Promise.all([
    ...head,
    MenuItem.new({ text: toggleText(s), action: () => api.toggle() }),
    MenuItem.new({ text: 'Pular fase', action: () => api.skip() }),
    MenuItem.new({ text: 'Reiniciar', action: () => api.reset() }),
    sep(),
    Submenu.new({ text: 'Modo', items: modeItems }),
    Submenu.new({ text: 'Tempos', items: profileItems }),
    MenuItem.new({ text: 'Tempo livre…', action: () => api.openSettings() }),
    sep(),
    MenuItem.new({ text: 'Configurações…', action: () => api.openSettings() }),
    MenuItem.new({ text: 'Mostrar / esconder', action: () => api.toggleVisible() }),
    MenuItem.new({ text: 'Sair', action: () => api.quit() }),
  ]);
  return Menu.new({ items });
}

export async function initTray(a: TrayApi, s: Snapshot, avatar: AvatarState): Promise<void> {
  api = a;
  const key = iconKey(avatar);
  tray = await TrayIcon.new({
    id: 'pomo',
    icon: await loadIcon(key),
    tooltip: 'Pomo',
    menu: await buildMenu(s),
    showMenuOnLeftClick: false,
    action: (e) => {
      if (e.type === 'Click' && e.button === 'Left' && e.buttonState === 'Up') api.toggleVisible();
    },
  });
  currentIcon = key;
  currentMenuKey = menuKey(s);
}

function menuKey(s: Snapshot): string {
  const st = api.settings();
  return `${s.phase}|${s.paused}|${s.mode}|${st.profileId}|${st.custom.length}|${api.update()?.version ?? ''}`;
}

/** Atualiza ícone, dica (tooltip) e menu da bandeja conforme o estado. */
export async function refreshTray(s: Snapshot, avatar: AvatarState): Promise<void> {
  if (!tray || busy) return;
  busy = true;
  try {
    const key = iconKey(avatar);
    if (key !== currentIcon) {
      await tray.setIcon(await loadIcon(key));
      currentIcon = key;
    }
    const tip =
      `Pomo · ${PHASE_LABEL[avatar]}${s.phase === 'confirmBreak' || s.phase === 'awaitFocus' ? '' : ' · ' + formatTime(s.seconds)}` +
      (api.update() ? ' · atualização disponível' : '');
    if (tip !== currentTip) {
      await tray.setTooltip(tip);
      currentTip = tip;
    }
    const mk = menuKey(s);
    if (mk !== currentMenuKey) {
      await tray.setMenu(await buildMenu(s));
      currentMenuKey = mk;
    }
  } catch (err) {
    console.warn('Falha ao atualizar a bandeja:', err);
  } finally {
    busy = false;
  }
}
