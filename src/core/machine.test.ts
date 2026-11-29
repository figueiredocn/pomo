import { describe, expect, it } from 'vitest';
import { Machine, avatarStateOf, formatTime, type Durations, type SessionRecord } from './machine';

const CFG: Durations = { focus: 25, short: 5, long: 15, every: 4 };
const MIN = 60000;

function setup(confirmSec = 5) {
  let now = 1_000_000;
  const log: string[] = [];
  const sessions: SessionRecord[] = [];
  const m = new Machine(
    CFG,
    {
      onFocusEnd: () => log.push('focusEnd'),
      onBreakStart: (k, auto) => log.push(`break:${k}:${auto ? 'auto' : 'manual'}`),
      onBreakEnd: () => log.push('breakEnd'),
      onSession: (s) => sessions.push(s),
    },
    () => now,
    confirmSec,
  );
  const advance = (ms: number) => {
    now += ms;
    m.tick();
  };
  return { m, log, sessions, advance };
}

describe('Machine (pomodoro)', () => {
  it('conta a contagem regressiva do foco e pede confirmação ao zerar', () => {
    const { m, log, advance } = setup();
    m.start();
    expect(m.snapshot().seconds).toBe(25 * 60);
    advance(10 * MIN);
    expect(m.snapshot().seconds).toBe(15 * 60);
    advance(15 * MIN);
    expect(m.phase).toBe('confirmBreak');
    expect(m.completedFocus).toBe(1);
    expect(log).toEqual(['focusEnd']);
  });

  it('sem resposta em 5 s, o descanso começa sozinho', () => {
    const { m, log, advance } = setup(5);
    m.start();
    advance(25 * MIN);
    advance(4000);
    expect(m.phase).toBe('confirmBreak');
    advance(1000);
    expect(m.phase).toBe('short');
    expect(log).toEqual(['focusEnd', 'break:short:auto']);
  });

  it('confirmando, o descanso começa na hora (manual)', () => {
    const { m, log, advance } = setup();
    m.start();
    advance(25 * MIN);
    m.confirmBreak(true);
    expect(m.phase).toBe('short');
    expect(log).toEqual(['focusEnd', 'break:short:manual']);
  });

  it('"Agora não" pula o descanso e começa novo foco', () => {
    const { m, advance } = setup();
    m.start();
    advance(25 * MIN);
    m.confirmBreak(false);
    expect(m.phase).toBe('focus');
    expect(m.snapshot().seconds).toBe(25 * 60);
  });

  it('a cada 4 focos concluídos vem a pausa longa', () => {
    const { m, log, advance } = setup();
    m.start();
    for (let i = 1; i <= 4; i++) {
      advance(25 * MIN);
      m.confirmBreak(true);
      expect(m.phase).toBe(i === 4 ? 'long' : 'short');
      advance(i === 4 ? 15 * MIN : 5 * MIN);
      expect(m.phase).toBe('awaitFocus');
      m.confirmFocus();
    }
    expect(log.filter((l) => l.startsWith('break:long')).length).toBe(1);
  });

  it('no fim do descanso espera confirmação por tempo indeterminado', () => {
    const { m, log, advance } = setup();
    m.start();
    advance(25 * MIN);
    m.confirmBreak(true);
    advance(5 * MIN);
    expect(m.phase).toBe('awaitFocus');
    advance(10 * 60 * MIN);
    expect(m.phase).toBe('awaitFocus');
    expect(log[log.length - 1]).toBe('breakEnd');
    m.confirmFocus();
    expect(m.phase).toBe('focus');
  });

  it('pausar e retomar preserva o tempo restante', () => {
    const { m, advance } = setup();
    m.start();
    advance(10 * MIN);
    m.pause();
    advance(60 * MIN);
    expect(m.snapshot().seconds).toBe(15 * 60);
    expect(avatarStateOf(m.snapshot())).toBe('pausado');
    m.resume();
    advance(5 * MIN);
    expect(m.snapshot().seconds).toBe(10 * 60);
  });

  it('o relógio usa timestamps: um salto grande de tempo termina a fase', () => {
    const { m, advance } = setup();
    m.start();
    advance(3 * 60 * MIN);
    expect(m.phase).toBe('confirmBreak');
  });

  it('registra sessões de foco concluídas', () => {
    const { m, sessions, advance } = setup();
    m.start();
    advance(25 * MIN);
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({ type: 'focus', seconds: 25 * 60 });
  });

  it('pular o foco inicia o descanso e registra o tempo parcial', () => {
    const { m, sessions, advance } = setup();
    m.start();
    advance(7 * MIN);
    m.skip();
    expect(m.phase).toBe('short');
    expect(sessions[0]).toMatchObject({ type: 'focus', seconds: 7 * 60 });
  });

  it('mudar a configuração vale para a próxima fase', () => {
    const { m, advance } = setup();
    m.start();
    advance(MIN);
    m.setConfig({ ...CFG, focus: 50 }, 5);
    expect(m.snapshot().totalSeconds).toBe(25 * 60);
    advance(24 * MIN);
    m.confirmBreak(false);
    expect(m.snapshot().totalSeconds).toBe(50 * 60);
  });
});

describe('Machine (timer livre)', () => {
  it('conta para cima sem limite e só para quando o usuário pausa', () => {
    const { m, advance } = setup();
    m.setMode('free');
    m.start();
    advance(5 * 60 * MIN);
    expect(m.phase).toBe('free');
    expect(m.snapshot().seconds).toBe(5 * 3600);
    expect(m.snapshot().progress).toBeNull();
    m.pause();
    advance(MIN);
    expect(m.snapshot().seconds).toBe(5 * 3600);
  });

  it('reiniciar grava a sessão livre', () => {
    const { m, sessions, advance } = setup();
    m.setMode('free');
    m.start();
    advance(42 * MIN);
    m.reset();
    expect(m.phase).toBe('idle');
    expect(sessions[0]).toMatchObject({ type: 'free', seconds: 42 * 60 });
  });
});

describe('formatTime', () => {
  it('formata mm:ss e h:mm:ss', () => {
    expect(formatTime(0)).toBe('00:00');
    expect(formatTime(25 * 60)).toBe('25:00');
    expect(formatTime(3725)).toBe('1:02:05');
  });
});
