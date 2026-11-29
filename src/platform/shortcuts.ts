import { register } from '@tauri-apps/plugin-global-shortcut';

export interface ShortcutActions {
  toggle: () => void;
  skip: () => void;
  toggleVisible: () => void;
}

export const SHORTCUTS = [
  { keys: 'Ctrl+Alt+Espaço', label: 'Iniciar / pausar' },
  { keys: 'Ctrl+Alt+→', label: 'Pular fase' },
  { keys: 'Ctrl+Alt+P', label: 'Mostrar / esconder a mini-janela' },
];

export async function initShortcuts(a: ShortcutActions): Promise<void> {
  const defs: Array<[string, () => void]> = [
    ['CommandOrControl+Alt+Space', a.toggle],
    ['CommandOrControl+Alt+Right', a.skip],
    ['CommandOrControl+Alt+P', a.toggleVisible],
  ];
  for (const [keys, fn] of defs) {
    try {
      await register(keys, (e) => {
        if (e.state === 'Pressed') fn();
      });
    } catch (err) {
      console.warn('Atalho indisponível:', keys, err);
    }
  }
}
