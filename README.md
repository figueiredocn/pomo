# Pomo

Relógio pomodoro de estudos para **Windows**, com um avatar animado (o *Pomo*, um tomate-coruja) numa mini-janela logo acima da barra de tarefas e ícone na bandeja do sistema. Feito com Tauri 2 + TypeScript.

## O que faz

- **Pomodoro** com perfis: Clássico (25/5/15), Longo (50/10/20), Maratona (90/15/30) e perfis livres salvos por você.
- **Timer livre:** conta para cima, sem limite, até você pausar.
- **Alertas sonoros e visuais** no fim de cada fase. O avatar comemora, acorda ou descansa conforme o estado.
- **Fim do foco:** o app pergunta se inicia o descanso, com contagem de 5 s (configurável). Sem resposta, o descanso começa sozinho.
- **Fim do descanso:** o app espera você confirmar a volta ao foco (você pode estar longe do computador).
- Mini-janela no canto, arrastável, com fundo translúcido ou transparente (nas configurações) e opção de clique atravessar.
- Menu na bandeja, atalhos globais, iniciar com o Windows e total de estudo do dia.
- **Aviso de atualização:** o app consulta as versões publicadas no GitHub e, quando há uma nova, o **Plin** (um robozinho com uma plaquinha "Atualização disponível") aparece com um botão para baixar. Veja [Atualizações](#atualizações).

Atalhos: `Ctrl+Alt+Espaço` iniciar/pausar · `Ctrl+Alt+→` pular fase · `Ctrl+Alt+P` mostrar/esconder.

## Rodar em desenvolvimento

Requisitos no Windows: [Node.js 20+](https://nodejs.org), [Rust](https://rustup.rs) (com as ferramentas de build do Visual Studio C++) e o WebView2 (já vem no Windows 10/11).

```bash
npm install
npm run tauri dev
```

## Testes

```bash
npm test          # máquina de estados, configurações e histórico
npm run build     # checa os tipos e gera o front
```

## Gerar o instalador

**Local (no Windows):**

```bash
npm run tauri build
```

O instalador fica em `src-tauri/target/release/bundle/nsis/Pomo_0.1.0_x64-setup.exe`.

**Pelo GitHub:** o workflow `.github/workflows/build.yml` roda os testes e gera o instalador a cada push na `main`. O arquivo fica nos *Artifacts* da execução. Para publicar uma versão:

```bash
git tag v0.1.0
git push origin v0.1.0
```

Isso cria um rascunho de release com o instalador anexado.

## Atualizações

- Na inicialização (após ~15 s) e depois a cada 6 horas, o app consulta `releases/latest` do repositório `figueiredocn/pomo` no GitHub e compara com a versão instalada.
- Quando há uma versão maior, aparece um **selo** no avatar. O cartão do **Plin** só aparece quando o relógio está parado ou em descanso (nunca durante o foco ou o timer livre), toca um som curto uma única vez e tem os botões **Baixar** (abre a página da release no navegador) e **Depois** (não avisa de novo até sair uma versão mais nova; o selo e o item da bandeja continuam).
- Em *Configurações → Atualizações* você pode desligar a verificação, clicar em **Verificar agora** ou em **Ver o aviso do Plin** (simulação, para testar).
- O app **não instala sozinho**: ele abre a página da release e você baixa o instalador. Atualização automática exigiria assinar os pacotes com uma chave, o que pode ser feito depois.

### Publicar uma versão nova

```bash
node scripts/version.mjs set 0.3.0     # grava a versão em todos os arquivos
git commit -am "chore: versão 0.3.0"
git push
git tag v0.3.0
git push origin v0.3.0                 # o GitHub compila e publica a release com o instalador
```

O workflow confere se a tag (`v0.3.0`) é igual à versão do app antes de compilar e publica a release com o `.exe` anexado. Quem estiver com uma versão menor recebe o aviso do Plin.

> Só o Pomo **0.2.0 em diante** tem o verificador. Quem está na 0.1.0 precisa instalar a 0.2.0 manualmente uma vez.

## Estrutura

```
src/
  core/        máquina de estados, perfis/configurações, histórico, verificação de versão (com testes)
  avatar/      SVG e animações do Pomo e do Plin (aviso de atualização)
  audio/       sons de alerta (Web Audio)
  platform/    janela (posição acima da barra), bandeja, atalhos
  ui/          mini-janela e janela de configurações
scripts/       version.mjs: mantém a versão igual em todos os arquivos
src-tauri/     Rust: área útil da tela, abrir configurações, sair; configuração e permissões
public/tray/   ícones da bandeja por estado
```

Configurações e histórico ficam no armazenamento local do WebView2 (pasta de dados do app).

## Limitações conhecidas

- A posição acima da barra usa a área útil do **monitor principal**; em vários monitores a mini-janela fica nele.
- O app não impede abrir duas instâncias ao mesmo tempo.
- A consulta de versão usa a API pública do GitHub (60 consultas por hora por IP, sem login); em caso de falha ou limite, o app tenta de novo em 30 minutos.
- Se o app for fechado no meio de um ciclo, o ciclo não é retomado ao abrir de novo.
- Os atalhos globais ainda não são editáveis.
- Jogos e vídeos em tela cheia escondem a mini-janela; o som continua tocando.
