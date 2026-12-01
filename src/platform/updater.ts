import { getVersion } from '@tauri-apps/api/app';
import { emit } from '@tauri-apps/api/event';
import { openUrl } from '@tauri-apps/plugin-opener';
import {
  RELEASES_URL,
  checkForUpdate,
  isRepoUrl,
  loadUpdateState,
  saveUpdateState,
  shouldCheck,
  type UpdateState,
} from '../core/update';

/** Versão instalada (a mesma de tauri.conf.json). */
export async function appVersion(): Promise<string> {
  try {
    return await getVersion();
  } catch {
    return '0.0.0';
  }
}

/**
 * Consulta o GitHub se estiver na hora (ou se `force`), grava o resultado e avisa as janelas.
 * Se a consulta falhar, mantém a última versão conhecida para o aviso não sumir sem internet.
 */
export async function runCheck(force = false): Promise<UpdateState> {
  const prev = loadUpdateState();
  if (!force && prev && !shouldCheck(prev, Date.now())) return prev;
  const next = await checkForUpdate();
  const carry = prev?.latest && !prev.latest.preview ? prev.latest : null;
  const state: UpdateState = next.error ? { ...next, latest: carry } : next;
  saveUpdateState(state);
  await emit('update-changed').catch(() => {});
  return state;
}

/** Abre a página da release no navegador. Só aceita links do repositório do Pomo. */
export async function openRelease(url: string): Promise<void> {
  const target = isRepoUrl(url) ? url : RELEASES_URL;
  try {
    await openUrl(target);
  } catch (err) {
    console.warn('Não foi possível abrir o navegador:', err);
  }
}
