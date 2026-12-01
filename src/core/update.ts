import type { Phase } from './machine';
import type { Store } from './settings';

/** Repositório onde as versões (GitHub Releases) são publicadas. */
export const REPO = 'figueiredocn/pomo';
export const RELEASES_URL = `https://github.com/${REPO}/releases`;
export const API_LATEST = `https://api.github.com/repos/${REPO}/releases/latest`;
const URL_PREFIX = `https://github.com/${REPO}/`;

export const CHECK_EVERY_MS = 6 * 3600 * 1000;
export const RETRY_AFTER_ERROR_MS = 30 * 60 * 1000;

export interface UpdateInfo {
  /** Versão sem o "v" inicial, por exemplo "0.2.0". */
  version: string;
  /** Página da release no GitHub (onde está o instalador). */
  url: string;
  publishedAt: string | null;
  /** Aviso de teste (botão "Pré-visualizar" nas configurações). */
  preview?: boolean;
}

export interface UpdateState {
  lastCheck: number;
  latest: UpdateInfo | null;
  error: string | null;
}

const VERSION_RE = /^v?(\d{1,6})\.(\d{1,6})\.(\d{1,6})(-[0-9A-Za-z.-]{1,32})?(\+[0-9A-Za-z.-]{1,32})?$/;

interface Parsed {
  core: [number, number, number];
  pre: boolean;
}

export function parseVersion(v: string): Parsed | null {
  const m = VERSION_RE.exec(v.trim());
  if (!m) return null;
  return { core: [Number(m[1]), Number(m[2]), Number(m[3])], pre: !!m[4] };
}

/** Compara duas versões: -1 (a < b), 0 (iguais) ou 1 (a > b); null se alguma for inválida. */
export function compareVersions(a: string, b: string): -1 | 0 | 1 | null {
  const x = parseVersion(a);
  const y = parseVersion(b);
  if (!x || !y) return null;
  for (let i = 0; i < 3; i++) {
    if (x.core[i] !== y.core[i]) return x.core[i] > y.core[i] ? 1 : -1;
  }
  // Mesma base: a versão final é maior que a pré-versão (0.2.0 > 0.2.0-rc1).
  if (x.pre !== y.pre) return x.pre ? -1 : 1;
  return 0;
}

export function isNewer(latest: string, current: string): boolean {
  return compareVersions(latest, current) === 1;
}

/** Valida o JSON de `releases/latest`; devolve null se não for uma release pública válida. */
export function parseRelease(json: unknown): UpdateInfo | null {
  if (!json || typeof json !== 'object') return null;
  const r = json as Record<string, unknown>;
  if (r.draft === true || r.prerelease === true) return null;
  if (typeof r.tag_name !== 'string' || typeof r.html_url !== 'string') return null;
  if (!r.html_url.startsWith(URL_PREFIX)) return null;
  if (!parseVersion(r.tag_name)) return null;
  return {
    version: r.tag_name.trim().replace(/^v/, ''),
    url: r.html_url,
    publishedAt: typeof r.published_at === 'string' ? r.published_at : null,
  };
}

/** Só links do repositório do Pomo podem ser abertos pelo app. */
export function isRepoUrl(url: string): boolean {
  return url.startsWith(URL_PREFIX);
}

export function availableUpdate(state: UpdateState | null, current: string): UpdateInfo | null {
  const latest = state?.latest;
  return latest && isNewer(latest.version, current) ? latest : null;
}

export function shouldCheck(state: UpdateState | null, now: number): boolean {
  if (!state) return true;
  if (state.lastCheck > now) return true; // relógio voltou no tempo
  return now - state.lastCheck >= (state.error ? RETRY_AFTER_ERROR_MS : CHECK_EVERY_MS);
}

type FetchLike = (url: string, init?: RequestInit) => Promise<Pick<Response, 'ok' | 'status' | 'json'>>;

/** Consulta a última release. Nunca lança: falhas viram `error`. */
export async function checkForUpdate(
  fetchFn: FetchLike = (u, i) => fetch(u, i),
  now: number = Date.now(),
  timeoutMs = 10000,
): Promise<UpdateState> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetchFn(API_LATEST, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: ctl.signal,
    });
    if (res.status === 404) return { lastCheck: now, latest: null, error: null }; // ainda sem releases
    if (!res.ok) {
      const why = res.status === 403 || res.status === 429 ? 'limite de consultas do GitHub' : `erro ${res.status}`;
      return { lastCheck: now, latest: null, error: why };
    }
    const info = parseRelease(await res.json());
    return { lastCheck: now, latest: info, error: info ? null : 'resposta inesperada do GitHub' };
  } catch {
    return { lastCheck: now, latest: null, error: 'sem conexão com o GitHub' };
  } finally {
    clearTimeout(timer);
  }
}

/** O cartão do Plin só aparece fora do foco, para não atrapalhar o estudo. */
export function showUpdateCard(o: {
  available: boolean;
  dismissed: boolean;
  forced: boolean;
  phase: Phase;
}): boolean {
  if (!o.available) return false;
  if (o.forced) return true;
  if (o.dismissed) return false;
  return o.phase === 'idle' || o.phase === 'short' || o.phase === 'long';
}

const KEY = 'pomo.update.v1';

function sanitizeInfo(raw: unknown): UpdateInfo | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.version !== 'string' || !parseVersion(r.version)) return null;
  if (typeof r.url !== 'string' || !r.url.startsWith(URL_PREFIX)) return null;
  return {
    version: r.version.replace(/^v/, ''),
    url: r.url,
    publishedAt: typeof r.publishedAt === 'string' ? r.publishedAt : null,
    preview: r.preview === true ? true : undefined,
  };
}

export function loadUpdateState(store: Store = localStorage): UpdateState | null {
  try {
    const txt = store.getItem(KEY);
    if (!txt) return null;
    const r = JSON.parse(txt) as Record<string, unknown>;
    if (!r || typeof r !== 'object' || typeof r.lastCheck !== 'number') return null;
    return {
      lastCheck: r.lastCheck,
      latest: sanitizeInfo(r.latest),
      error: typeof r.error === 'string' ? r.error.slice(0, 80) : null,
    };
  } catch {
    return null;
  }
}

export function saveUpdateState(s: UpdateState, store: Store = localStorage): void {
  store.setItem(KEY, JSON.stringify(s));
}

/** Frase curta com a situação, para a janela de configurações. */
export function describeUpdate(state: UpdateState | null, current: string): string {
  if (!state) return 'Ainda não verificado.';
  if (state.latest?.preview) return 'Aviso de teste ativo (simulação). Use "Verificar agora" para voltar ao normal.';
  const up = availableUpdate(state, current);
  if (up) return `Nova versão disponível: v${up.version}.`;
  if (state.error) return `Não foi possível verificar agora (${state.error}).`;
  return 'Você está na versão mais recente.';
}

/** Aviso fictício para ver o Plin sem precisar de uma release nova. */
export function previewState(now: number = Date.now()): UpdateState {
  return {
    lastCheck: now,
    error: null,
    latest: { version: '99.0.0', url: RELEASES_URL, publishedAt: null, preview: true },
  };
}
