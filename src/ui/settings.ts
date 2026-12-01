import './settings.css';
import { emit } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { disable, enable, isEnabled } from '@tauri-apps/plugin-autostart';
import {
  BUILTIN,
  activeProfile,
  allProfiles,
  loadSettings,
  sanitizeProfile,
  updateSettings,
  type Profile,
  type Settings,
} from '../core/settings';
import { todayTotals } from '../core/history';
import { availableUpdate, describeUpdate, loadUpdateState, previewState, saveUpdateState } from '../core/update';
import { play } from '../audio/audio';
import { SHORTCUTS } from '../platform/shortcuts';
import { appVersion, openRelease, runCheck } from '../platform/updater';

const app = document.getElementById('app')!;
let s: Settings = loadSettings();
let autostart = false;
let appVer = '';

function lastCheckText(ts: number): string {
  return new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function esc(t: string): string {
  return t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

function fmtDur(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}

async function save(patch: Partial<Settings>): Promise<void> {
  s = updateSettings(patch);
  await emit('settings-changed');
}

function render(): void {
  const p = activeProfile(s);
  const readonly = !!p.builtin;
  const totals = todayTotals();
  const dis = readonly ? 'disabled' : '';
  const upState = loadUpdateState();
  const avail = availableUpdate(upState, appVer);
  const checked_ = upState && !upState.latest?.preview ? ` Última verificação: ${lastCheckText(upState.lastCheck)}.` : '';
  app.innerHTML = `
    <h1>🍅 Pomo – Configurações</h1>

    <section>
      <h2>Tempos</h2>
      <div class="row"><label for="mode">Modo</label>
        <select id="mode">
          <option value="pomodoro" ${s.mode === 'pomodoro' ? 'selected' : ''}>Pomodoro</option>
          <option value="free" ${s.mode === 'free' ? 'selected' : ''}>Timer livre (conta sem limite)</option>
        </select></div>
      <div class="row"><label for="profile">Perfil</label>
        <select id="profile">
          ${allProfiles(s)
            .map((x) => `<option value="${esc(x.id)}" ${x.id === p.id ? 'selected' : ''}>${esc(x.name)} (${x.focus}/${x.short})</option>`)
            .join('')}
        </select></div>
      ${readonly ? '' : `<div class="row"><label for="pname">Nome do perfil</label><input id="pname" type="text" maxlength="40" value="${esc(p.name)}" /></div>`}
      <div class="grid">
        <div class="row"><label for="pf">Foco (min)</label><input id="pf" type="number" min="1" max="240" value="${p.focus}" ${dis} /></div>
        <div class="row"><label for="ps">Pausa curta (min)</label><input id="ps" type="number" min="1" max="120" value="${p.short}" ${dis} /></div>
        <div class="row"><label for="pl">Pausa longa (min)</label><input id="pl" type="number" min="1" max="240" value="${p.long}" ${dis} /></div>
        <div class="row"><label for="pe">Pausa longa a cada</label><input id="pe" type="number" min="1" max="12" value="${p.every}" ${dis} /></div>
      </div>
      <p class="hint">${readonly ? 'Perfis padrão não podem ser editados. Crie um perfil livre para escolher seus tempos.' : 'As mudanças valem a partir da próxima fase.'}</p>
      <div class="btns">
        <button id="newp" type="button">${readonly ? 'Criar perfil livre a partir deste' : 'Novo perfil livre'}</button>
        ${readonly ? '' : '<button id="delp" type="button" class="danger">Excluir este perfil</button>'}
      </div>
    </section>

    <section>
      <h2>Alertas</h2>
      <div class="row"><label for="confirm">Tempo para confirmar o descanso</label>
        <select id="confirm">
          ${[5, 10, 15, 20, 30].map((n) => `<option value="${n}" ${s.confirmSec === n ? 'selected' : ''}>${n} s</option>`).join('')}
        </select></div>
      <p class="hint">Sem resposta nesse tempo, o descanso começa sozinho. No fim do descanso o app sempre espera você confirmar.</p>
      <div class="row"><label for="sound">Som ligado</label><input id="sound" type="checkbox" ${s.sound ? 'checked' : ''} /></div>
      <div class="row"><label for="vol">Volume</label><input id="vol" type="range" min="0" max="100" value="${Math.round(s.volume * 100)}" /></div>
      <div class="btns">
        <button id="t1" type="button">Testar fim do foco</button>
        <button id="t2" type="button">Testar início do descanso</button>
        <button id="t3" type="button">Testar fim do descanso</button>
      </div>
    </section>

    <section>
      <h2>Aparência</h2>
      <div class="row"><label for="bg">Fundo da mini-janela</label>
        <select id="bg">
          <option value="translucent" ${s.background === 'translucent' ? 'selected' : ''}>Translúcido</option>
          <option value="transparent" ${s.background === 'transparent' ? 'selected' : ''}>Transparente</option>
        </select></div>
      <div class="row"><label for="ct">Clique atravessa a mini-janela</label><input id="ct" type="checkbox" ${s.clickThrough ? 'checked' : ''} /></div>
      <p class="hint">Com o clique atravessando, use o ícone da bandeja ou os atalhos para controlar o relógio.</p>
      <div class="btns"><button id="home" type="button">Voltar ao canto</button></div>
    </section>

    <section>
      <h2>Atualizações</h2>
      <div class="row"><span>Versão instalada</span><b>v${esc(appVer)}</b></div>
      <div class="row"><label for="chk">Verificar atualizações automaticamente</label><input id="chk" type="checkbox" ${s.checkUpdates ? 'checked' : ''} /></div>
      <p class="hint">${esc(describeUpdate(upState, appVer))}${esc(checked_)}</p>
      <div class="btns">
        <button id="bnow" type="button">Verificar agora</button>
        ${avail && !avail.preview ? `<button id="bget" type="button">Baixar v${esc(avail.version)}</button>` : ''}
        <button id="bprev" type="button">Ver o aviso do Plin</button>
      </div>
      <p class="hint">O app só pergunta ao GitHub qual é a última versão publicada (no máximo a cada 6 horas) e abre a página para você baixar.</p>
    </section>

    <section>
      <h2>Geral</h2>
      <div class="row"><label for="auto">Iniciar com o Windows</label><input id="auto" type="checkbox" ${autostart ? 'checked' : ''} /></div>
      <h2 style="margin-top:14px">Atalhos globais</h2>
      ${SHORTCUTS.map((k) => `<div class="row"><span>${esc(k.label)}</span><span class="kbd">${esc(k.keys)}</span></div>`).join('')}
    </section>

    <section>
      <h2>Hoje</h2>
      <div class="totals">
        <div><b>${fmtDur(totals.focus)}</b><small>foco</small></div>
        <div><b>${fmtDur(totals.free)}</b><small>timer livre</small></div>
        <div><b>${fmtDur(totals.breaks)}</b><small>descanso</small></div>
      </div>
    </section>`;
  bind();
}

function val(id: string): string {
  return (document.getElementById(id) as HTMLInputElement).value;
}
function checked(id: string): boolean {
  return (document.getElementById(id) as HTMLInputElement).checked;
}
function on(id: string, ev: string, fn: () => void | Promise<void>): void {
  document.getElementById(id)?.addEventListener(ev, () => void fn());
}

async function saveProfileFields(): Promise<void> {
  const cur = activeProfile(s);
  if (cur.builtin) return;
  const edited: Profile = sanitizeProfile(
    {
      id: cur.id,
      name: document.getElementById('pname') ? val('pname') : cur.name,
      focus: Number(val('pf')),
      short: Number(val('ps')),
      long: Number(val('pl')),
      every: Number(val('pe')),
    },
    cur,
  );
  await save({ custom: s.custom.map((x) => (x.id === cur.id ? edited : x)) });
}

function bind(): void {
  on('mode', 'change', async () => {
    await save({ mode: val('mode') === 'free' ? 'free' : 'pomodoro' });
  });
  on('profile', 'change', async () => {
    await save({ profileId: val('profile') });
    render();
  });
  for (const id of ['pname', 'pf', 'ps', 'pl', 'pe']) on(id, 'change', saveProfileFields);

  on('newp', 'click', async () => {
    const base = activeProfile(s);
    const id = `livre-${Date.now().toString(36)}`;
    const np: Profile = sanitizeProfile({ ...base, id, name: base.builtin ? 'Meu perfil' : `${base.name} (cópia)` }, BUILTIN[0]);
    await save({ custom: [...s.custom, np], profileId: id });
    render();
  });
  on('delp', 'click', async () => {
    const cur = activeProfile(s);
    if (cur.builtin) return;
    await save({ custom: s.custom.filter((x) => x.id !== cur.id), profileId: BUILTIN[0].id });
    render();
  });

  on('confirm', 'change', () => save({ confirmSec: Number(val('confirm')) }));
  on('sound', 'change', () => save({ sound: checked('sound') }));
  on('vol', 'input', () => save({ volume: Number(val('vol')) / 100 }));
  on('t1', 'click', () => play('focusEnd', s.volume, true));
  on('t2', 'click', () => play('breakStart', s.volume, true));
  on('t3', 'click', () => play('breakEnd', s.volume, true));

  on('bg', 'change', () => save({ background: val('bg') === 'transparent' ? 'transparent' : 'translucent' }));
  on('ct', 'change', () => save({ clickThrough: checked('ct') }));
  on('home', 'click', async () => {
    s = updateSettings({ dx: null, dy: null });
    await emit('reset-position');
  });

  on('chk', 'change', () => save({ checkUpdates: checked('chk') }));
  on('bnow', 'click', async () => {
    const b = document.getElementById('bnow') as HTMLButtonElement;
    b.disabled = true;
    b.textContent = 'Verificando…';
    await runCheck(true);
    render();
  });
  on('bget', 'click', () => {
    const u = availableUpdate(loadUpdateState(), appVer);
    if (u) void openRelease(u.url);
  });
  on('bprev', 'click', async () => {
    await save({ dismissedUpdate: null });
    saveUpdateState(previewState());
    await emit('update-changed');
    render();
  });

  on('auto', 'change', async () => {
    try {
      if (checked('auto')) await enable();
      else await disable();
    } catch (err) {
      console.warn('Não foi possível alterar o início com o Windows:', err);
    }
    autostart = await isEnabled().catch(() => false);
    (document.getElementById('auto') as HTMLInputElement).checked = autostart;
  });
}

async function main(): Promise<void> {
  autostart = await isEnabled().catch(() => false);
  appVer = await appVersion();
  render();
  const win = getCurrentWindow();
  // Fechar só esconde; o app continua na bandeja.
  await win.onCloseRequested((e) => {
    e.preventDefault();
    void win.hide();
  });
  // Ao voltar para esta janela, recarrega dados (perfil ativo, totais do dia).
  window.addEventListener('focus', () => {
    s = loadSettings();
    render();
  });
}

void main();
