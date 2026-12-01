import { describe, expect, it } from 'vitest';
import {
  API_LATEST,
  CHECK_EVERY_MS,
  RETRY_AFTER_ERROR_MS,
  availableUpdate,
  checkForUpdate,
  compareVersions,
  describeUpdate,
  isNewer,
  isRepoUrl,
  loadUpdateState,
  parseRelease,
  previewState,
  saveUpdateState,
  shouldCheck,
  showUpdateCard,
  type UpdateState,
} from './update';
import type { Store } from './settings';

function memStore(): Store {
  const d: Record<string, string> = {};
  return { getItem: (k) => (k in d ? d[k] : null), setItem: (k, v) => void (d[k] = v) };
}

const REL = {
  tag_name: 'v0.2.0',
  html_url: 'https://github.com/figueiredocn/pomo/releases/tag/v0.2.0',
  draft: false,
  prerelease: false,
  published_at: '2026-12-01T12:00:00Z',
};

function res(status: number, body: unknown) {
  return async () => ({ ok: status >= 200 && status < 300, status, json: async () => body });
}

describe('versões', () => {
  it('compara major, minor e patch numericamente (0.10.0 > 0.9.0)', () => {
    expect(compareVersions('0.10.0', '0.9.0')).toBe(1);
    expect(compareVersions('1.0.0', '0.99.99')).toBe(1);
    expect(compareVersions('0.1.0', '0.1.1')).toBe(-1);
    expect(compareVersions('v0.2.0', '0.2.0')).toBe(0);
  });

  it('versão final é maior que a pré-versão da mesma base', () => {
    expect(isNewer('0.2.0', '0.2.0-rc1')).toBe(true);
    expect(isNewer('0.2.0-rc1', '0.2.0')).toBe(false);
    expect(isNewer('0.2.0-rc2', '0.2.0-rc1')).toBe(false);
  });

  it('versões inválidas nunca geram aviso', () => {
    expect(compareVersions('abc', '0.1.0')).toBeNull();
    expect(isNewer('latest', '0.1.0')).toBe(false);
    expect(isNewer('0.2', '0.1.0')).toBe(false);
    expect(isNewer('0.2.0; rm -rf', '0.1.0')).toBe(false);
  });
});

describe('parseRelease', () => {
  it('aceita uma release pública do repositório', () => {
    expect(parseRelease(REL)).toEqual({
      version: '0.2.0',
      url: REL.html_url,
      publishedAt: REL.published_at,
    });
  });

  it('recusa rascunho, pré-release, link de outro lugar e dados quebrados', () => {
    expect(parseRelease({ ...REL, draft: true })).toBeNull();
    expect(parseRelease({ ...REL, prerelease: true })).toBeNull();
    expect(parseRelease({ ...REL, html_url: 'https://evil.example/pomo' })).toBeNull();
    expect(parseRelease({ ...REL, html_url: 'https://github.com/figueiredocn/pomo-fake/releases/1' })).toBeNull();
    expect(parseRelease({ ...REL, tag_name: 'nightly' })).toBeNull();
    expect(parseRelease(null)).toBeNull();
    expect(parseRelease('x')).toBeNull();
  });
});

describe('checkForUpdate', () => {
  const NOW = 1_000_000;

  it('consulta a API de releases e devolve a versão', async () => {
    let called = '';
    const st = await checkForUpdate(async (u) => {
      called = u;
      return { ok: true, status: 200, json: async () => REL };
    }, NOW);
    expect(called).toBe(API_LATEST);
    expect(st).toEqual({ lastCheck: NOW, error: null, latest: expect.objectContaining({ version: '0.2.0' }) });
  });

  it('404 (sem releases ainda) não é erro', async () => {
    const st = await checkForUpdate(res(404, {}), NOW);
    expect(st).toEqual({ lastCheck: NOW, latest: null, error: null });
  });

  it('limite de consultas e falhas de rede viram erro legível, sem lançar', async () => {
    expect((await checkForUpdate(res(403, {}), NOW)).error).toMatch(/limite/);
    expect((await checkForUpdate(res(500, {}), NOW)).error).toMatch(/500/);
    const st = await checkForUpdate(async () => {
      throw new Error('offline');
    }, NOW);
    expect(st.error).toMatch(/conexão/);
    expect(st.latest).toBeNull();
  });

  it('resposta que não é uma release válida vira erro', async () => {
    const st = await checkForUpdate(res(200, { foo: 1 }), NOW);
    expect(st.latest).toBeNull();
    expect(st.error).toMatch(/inesperada/);
  });
});

describe('agendamento e cartão', () => {
  const ok: UpdateState = { lastCheck: 1000, latest: null, error: null };

  it('checa de novo só depois de 6 h (ou 30 min após erro)', () => {
    expect(shouldCheck(null, 5)).toBe(true);
    expect(shouldCheck(ok, 1000 + CHECK_EVERY_MS - 1)).toBe(false);
    expect(shouldCheck(ok, 1000 + CHECK_EVERY_MS)).toBe(true);
    const bad = { ...ok, error: 'sem conexão' };
    expect(shouldCheck(bad, 1000 + RETRY_AFTER_ERROR_MS - 1)).toBe(false);
    expect(shouldCheck(bad, 1000 + RETRY_AFTER_ERROR_MS)).toBe(true);
    expect(shouldCheck({ ...ok, lastCheck: 9_999_999 }, 1000)).toBe(true);
  });

  it('só há atualização se a versão publicada for maior que a instalada', () => {
    const st: UpdateState = { lastCheck: 0, error: null, latest: { version: '0.2.0', url: REL.html_url, publishedAt: null } };
    expect(availableUpdate(st, '0.1.0')?.version).toBe('0.2.0');
    expect(availableUpdate(st, '0.2.0')).toBeNull();
    expect(availableUpdate(st, '0.3.0')).toBeNull();
    expect(availableUpdate(null, '0.1.0')).toBeNull();
  });

  it('o cartão nunca aparece durante o foco ou o timer livre, a menos que o usuário peça', () => {
    const base = { available: true, dismissed: false, forced: false };
    expect(showUpdateCard({ ...base, phase: 'focus' })).toBe(false);
    expect(showUpdateCard({ ...base, phase: 'free' })).toBe(false);
    expect(showUpdateCard({ ...base, phase: 'confirmBreak' })).toBe(false);
    expect(showUpdateCard({ ...base, phase: 'idle' })).toBe(true);
    expect(showUpdateCard({ ...base, phase: 'short' })).toBe(true);
    expect(showUpdateCard({ ...base, phase: 'long' })).toBe(true);
    expect(showUpdateCard({ ...base, phase: 'focus', forced: true })).toBe(true);
    expect(showUpdateCard({ ...base, phase: 'idle', dismissed: true })).toBe(false);
    expect(showUpdateCard({ ...base, phase: 'idle', available: false })).toBe(false);
  });
});

describe('isRepoUrl', () => {
  it('só aceita links do repositório do Pomo', () => {
    expect(isRepoUrl('https://github.com/figueiredocn/pomo/releases/tag/v0.2.0')).toBe(true);
    expect(isRepoUrl('https://github.com/figueiredocn/pomo')).toBe(false);
    expect(isRepoUrl('https://github.com/figueiredocn/pomo-fake/releases')).toBe(false);
    expect(isRepoUrl('http://github.com/figueiredocn/pomo/releases')).toBe(false);
    expect(isRepoUrl('file:///C:/Windows/System32/calc.exe')).toBe(false);
  });
});

describe('describeUpdate', () => {
  const info = { version: '0.3.0', url: REL.html_url, publishedAt: null };
  it('descreve cada situação em português', () => {
    expect(describeUpdate(null, '0.2.0')).toMatch(/Ainda não/);
    expect(describeUpdate({ lastCheck: 1, latest: info, error: null }, '0.2.0')).toMatch(/v0\.3\.0/);
    expect(describeUpdate({ lastCheck: 1, latest: info, error: null }, '0.3.0')).toMatch(/mais recente/);
    expect(describeUpdate({ lastCheck: 1, latest: null, error: 'sem conexão com o GitHub' }, '0.2.0')).toMatch(/conexão/);
    expect(describeUpdate(previewState(1), '0.2.0')).toMatch(/simulação/);
  });
});

describe('armazenamento', () => {
  it('salva e carrega; ignora dados corrompidos ou com link de fora', () => {
    const st = memStore();
    expect(loadUpdateState(st)).toBeNull();
    saveUpdateState(previewState(42), st);
    expect(loadUpdateState(st)?.latest).toMatchObject({ version: '99.0.0', preview: true });

    st.setItem('pomo.update.v1', '{quebrado');
    expect(loadUpdateState(st)).toBeNull();

    st.setItem(
      'pomo.update.v1',
      JSON.stringify({ lastCheck: 1, error: null, latest: { version: '0.2.0', url: 'https://evil.example/x' } }),
    );
    expect(loadUpdateState(st)?.latest).toBeNull();
  });
});
