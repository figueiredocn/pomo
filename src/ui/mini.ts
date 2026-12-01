import './mini.css';
import '../avatar/avatar.css';
import '../avatar/plin.css';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { mountAvatar, setAvatarState, PHASE_COLOR, PHASE_LABEL } from '../avatar/avatar';
import { mountPlin } from '../avatar/plin';
import { Machine, avatarStateOf, formatTime, type Mode } from '../core/machine';
import { availableUpdate, loadUpdateState, showUpdateCard, type UpdateInfo } from '../core/update';
import { appVersion, openRelease, runCheck } from '../platform/updater';
import { activeProfile, durationsOf, loadSettings, updateSettings, type Settings } from '../core/settings';
import { addSession } from '../core/history';
import { play } from '../audio/audio';
import { fit, hideMini, initPlacement, resetPosition, setClickThrough, startDrag, toggleVisible } from '../platform/window';
import { initShortcuts } from '../platform/shortcuts';
import { initTray, refreshTray } from '../platform/tray';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

let settings: Settings = loadSettings();

const machine = new Machine(
  durationsOf(activeProfile(settings)),
  {
    onChange: () => render(),
    onFocusEnd: () => play('focusEnd', settings.volume, settings.sound),
    onBreakStart: () => play('breakStart', settings.volume, settings.sound),
    onBreakEnd: () => play('breakEnd', settings.volume, settings.sound),
    onSession: (s) => addSession(s),
  },
  Date.now,
  settings.confirmSec,
);
machine.mode = settings.mode;

const avatar = mountAvatar($('miniav'), 44);
const ring = document.querySelector<SVGElement>('.ring')!;
const pg = document.querySelector<SVGCircleElement>('.ring .pg')!;
const alertEl = $('alert');
const menuEl = $('menu');
const RING_LEN = 172.8;

// ---- aviso de atualização (Plin) ----
const updateEl = $('update');
mountPlin($('plinHost'), 176);
let appVer = '0.0.0';
let update: UpdateInfo | null = null;
/** O usuário clicou no selo: mostra o cartão mesmo durante o foco. */
let forcedCard = false;
/** Última versão para a qual já tocamos o som, para avisar só uma vez. */
let notified: string | null = null;

function refreshUpdate(): void {
  const found = availableUpdate(loadUpdateState(), appVer);
  update = found && (settings.checkUpdates || found.preview) ? found : null;
  if (!update) forcedCard = false;
}

function dismissUpdate(): void {
  if (update) settings = updateSettings({ dismissedUpdate: update.version });
  forcedCard = false;
  render();
}

function applyConfig(): void {
  machine.setConfig(durationsOf(activeProfile(settings)), settings.confirmSec);
}

function applyAppearance(): void {
  document.body.classList.toggle('clear', settings.background === 'transparent');
  void setClickThrough(settings.clickThrough).catch(() => {});
}

function render(): void {
  const s = machine.snapshot();
  const st = avatarStateOf(s);
  setAvatarState(avatar, st);

  $('mt').textContent = formatTime(s.seconds);
  $('ml').textContent = s.phase === 'idle' ? 'Pronto' : PHASE_LABEL[st];

  const free = s.phase === 'free' && !s.paused;
  ring.classList.toggle('spin', free);
  pg.style.stroke = PHASE_COLOR[st];
  pg.style.strokeDashoffset = String(RING_LEN * (1 - (free ? 1 : (s.progress ?? 1))));

  const running = (s.phase === 'focus' || s.phase === 'short' || s.phase === 'long' || s.phase === 'free') && !s.paused;
  $('bPlay').textContent = running ? '❚❚' : '▶';

  const asking = s.phase === 'confirmBreak';
  const waiting = s.phase === 'awaitFocus';
  alertEl.classList.toggle('show', asking || waiting);
  if (asking) {
    $('alTitle').textContent = 'Foco concluído!';
    $('alSub').textContent = 'Iniciar o descanso?';
    $('alCd').style.display = '';
    $('cdb').style.width = `${Math.round(s.confirmFrac * 100)}%`;
    $('cdt').textContent = `Descanso começa em ${s.confirmLeft} s`;
    $('cdt').style.display = '';
    $('aYes').textContent = 'Descansar';
    $('aNo').textContent = 'Agora não';
    $('aNo').style.display = '';
  } else if (waiting) {
    $('alTitle').textContent = 'Descanso terminou!';
    $('alSub').textContent = 'Voltar ao foco?';
    $('alCd').style.display = 'none';
    $('cdt').style.display = 'none';
    $('aYes').textContent = 'Voltar ao foco';
    $('aNo').style.display = 'none';
  }

  // O Plin só aparece fora do foco; durante o estudo fica apenas o selo discreto no avatar.
  document.body.classList.toggle('has-update', !!update);
  const dismissed = !!update && settings.dismissedUpdate === update.version;
  const showCard =
    !asking && !waiting && showUpdateCard({ available: !!update, dismissed, forced: forcedCard, phase: s.phase });
  updateEl.classList.toggle('show', showCard);
  if (showCard && update) {
    $('upSub').textContent = `v${update.version} · você usa v${appVer}${update.preview ? ' (simulação)' : ''}`;
    if (!forcedCard && notified !== update.version) {
      notified = update.version;
      play('update', settings.volume, settings.sound);
    }
  }

  void refreshTray(s, st);
}

// ---- menu de contexto (clique direito) ----
function buildMenu(): void {
  const items: Array<[string, () => void] | 'sep'> = [
    ['Iniciar / pausar', () => machine.toggle()],
    ['Pular fase', () => machine.skip()],
    ['Reiniciar', () => machine.reset()],
    'sep',
    ['Configurações…', () => void invoke('open_settings')],
    ['Esconder', () => void hideMini()],
    ['Sair', () => void invoke('quit')],
  ];
  menuEl.innerHTML = '';
  for (const it of items) {
    if (it === 'sep') {
      menuEl.appendChild(document.createElement('hr'));
      continue;
    }
    const div = document.createElement('div');
    div.textContent = it[0];
    div.addEventListener('click', () => {
      menuEl.classList.remove('show');
      it[1]();
    });
    menuEl.appendChild(div);
  }
}
buildMenu();

$('mini').addEventListener('contextmenu', (e) => {
  e.preventDefault();
  menuEl.classList.toggle('show');
});
document.addEventListener('click', (e) => {
  if (!menuEl.contains(e.target as Node)) menuEl.classList.remove('show');
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') menuEl.classList.remove('show');
});

// ---- botões ----
$('bPlay').addEventListener('click', () => machine.toggle());
$('bSkip').addEventListener('click', () => machine.skip());
$('aYes').addEventListener('click', () => {
  if (machine.phase === 'confirmBreak') machine.confirmBreak(true);
  else machine.confirmFocus();
});
$('aNo').addEventListener('click', () => machine.confirmBreak(false));
$('upLater').addEventListener('click', dismissUpdate);
$('upGo').addEventListener('click', () => {
  if (update) void openRelease(update.url);
  dismissUpdate();
});
$('upBadge').addEventListener('click', () => {
  forcedCard = true;
  render();
});

// ---- arrastar a mini-janela ----
document.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  const t = e.target as HTMLElement;
  if (t.closest('button') || t.closest('.menu') || t.closest('.alert')) return;
  startDrag();
});

// ---- ajusta o tamanho da janela ao conteúdo ----
const stack = $('stack');
new ResizeObserver(() => {
  const r = stack.getBoundingClientRect();
  void fit(Math.ceil(r.width), Math.ceil(r.height));
}).observe(stack);

// ---- eventos vindos da janela de configurações ----
void listen('settings-changed', () => {
  settings = loadSettings();
  applyConfig();
  applyAppearance();
  if (settings.mode !== machine.mode) machine.setMode(settings.mode);
  refreshUpdate();
  render();
});
void listen('update-changed', () => {
  refreshUpdate();
  render();
});
void listen('reset-position', () => void resetPosition());

// ---- inicialização ----
function setMode(mode: Mode): void {
  settings = updateSettings({ mode });
  machine.setMode(mode);
}

async function main(): Promise<void> {
  applyAppearance();
  appVer = await appVersion();
  refreshUpdate();
  render();
  // Primeira consulta ~15 s depois de abrir (sem atrasar a inicialização); depois, a cada 6 h
  // (a checagem a cada 30 min só decide se já está na hora).
  const autoCheck = async (): Promise<void> => {
    if (settings.checkUpdates) await runCheck(false);
  };
  setTimeout(() => void autoCheck(), 15000);
  setInterval(() => void autoCheck(), 30 * 60 * 1000);
  setInterval(() => {
    machine.tick();
    render();
  }, 250);

  await initPlacement(
    () => ({ dx: settings.dx, dy: settings.dy }),
    (dx, dy) => {
      settings = updateSettings({ dx, dy });
    },
  );

  const s = machine.snapshot();
  try {
    await initTray(
      {
        settings: () => settings,
        update: () => update,
        openUpdate: () => {
          if (update) void openRelease(update.url);
        },
        toggle: () => machine.toggle(),
        skip: () => machine.skip(),
        reset: () => machine.reset(),
        setMode,
        setProfile: (id) => {
          settings = updateSettings({ profileId: id });
          applyConfig();
          render();
        },
        openSettings: () => void invoke('open_settings'),
        toggleVisible: () => void toggleVisible(),
        quit: () => void invoke('quit'),
      },
      s,
      avatarStateOf(s),
    );
  } catch (err) {
    console.warn('Bandeja indisponível:', err);
  }

  await initShortcuts({
    toggle: () => machine.toggle(),
    skip: () => machine.skip(),
    toggleVisible: () => void toggleVisible(),
  });
}

void main();
