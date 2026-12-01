import { describe, expect, it } from 'vitest';
import { BUILTIN, activeProfile, allProfiles, loadSettings, sanitizeProfile, updateSettings, type Store } from './settings';
import { addSession, todayTotals } from './history';

function memStore(): Store & { data: Record<string, string> } {
  const data: Record<string, string> = {};
  return {
    data,
    getItem: (k: string) => (k in data ? data[k] : null),
    setItem: (k: string, v: string) => {
      data[k] = v;
    },
  };
}

describe('settings', () => {
  it('usa os padrões quando não há nada salvo', () => {
    const s = loadSettings(memStore());
    expect(s.confirmSec).toBe(5);
    expect(s.background).toBe('translucent');
    expect(activeProfile(s).id).toBe('classico');
  });

  it('verificação de atualização vem ligada e lembra a versão dispensada', () => {
    const st = memStore();
    expect(loadSettings(st)).toMatchObject({ checkUpdates: true, dismissedUpdate: null });
    updateSettings({ dismissedUpdate: '0.2.0', checkUpdates: false }, st);
    expect(loadSettings(st)).toMatchObject({ checkUpdates: false, dismissedUpdate: '0.2.0' });
  });

  it('updateSettings mescla sem apagar o que outra janela gravou', () => {
    const st = memStore();
    updateSettings({ dx: 12, dy: 8 }, st);
    updateSettings({ sound: false }, st);
    const s = loadSettings(st);
    expect(s.dx).toBe(12);
    expect(s.sound).toBe(false);
  });

  it('limita valores absurdos e ignora dados corrompidos', () => {
    expect(sanitizeProfile({ focus: 9999, short: -3, long: 'abc' as unknown as number, every: 0 })).toMatchObject({
      focus: 240,
      short: 1,
      long: 15,
      every: 1,
    });
    const st = memStore();
    st.setItem('pomo.settings.v1', '{quebrado');
    expect(loadSettings(st).profileId).toBe('classico');
  });

  it('perfil ativo inexistente volta ao Clássico; perfis livres entram na lista', () => {
    const st = memStore();
    const s = updateSettings(
      { custom: [{ id: 'meu', name: 'Meu', focus: 40, short: 8, long: 20, every: 3 }], profileId: 'meu' },
      st,
    );
    expect(allProfiles(s)).toHaveLength(BUILTIN.length + 1);
    expect(activeProfile(s).focus).toBe(40);
    expect(activeProfile({ ...s, profileId: 'sumiu' }).id).toBe('classico');
  });
});

describe('history', () => {
  it('soma o dia de hoje por tipo', () => {
    const st = memStore();
    const now = new Date(2026, 10, 29, 15, 0, 0).getTime();
    addSession({ start: now - 1500000, end: now, type: 'focus', seconds: 1500 }, st, now);
    addSession({ start: now - 600000, end: now, type: 'free', seconds: 600 }, st, now);
    addSession({ start: now - 300000, end: now, type: 'break', seconds: 300 }, st, now);
    addSession({ start: now - 90000000, end: now - 86400000, type: 'focus', seconds: 999 }, st, now);
    expect(todayTotals(st, now)).toEqual({ focus: 1500, free: 600, breaks: 300 });
  });
});
