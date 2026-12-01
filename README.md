<div align="center">

<img src="docs/images/social-preview.jpg" alt="Pomo, relógio pomodoro de estudos para Windows" width="720">

# Pomo

**Relógio pomodoro de estudos para Windows, com um avatar animado que fica discreto logo acima da barra de tarefas.**

[![Última versão](https://img.shields.io/github/v/release/figueiredocn/pomo?label=vers%C3%A3o&color=3dd6a3)](https://github.com/figueiredocn/pomo/releases/latest)
[![Build](https://github.com/figueiredocn/pomo/actions/workflows/build.yml/badge.svg)](https://github.com/figueiredocn/pomo/actions/workflows/build.yml)
![Plataforma](https://img.shields.io/badge/plataforma-Windows%2010%2F11-4da3ff)
![Tauri 2](https://img.shields.io/badge/Tauri-2-ffb020)

### [⬇ Baixar o instalador](https://github.com/figueiredocn/pomo/releases/latest)

</div>

---

## Por que o Pomo

Estudar com um cronômetro aberto no meio da tela atrapalha. O Pomo fica num cantinho, mostra o tempo e o estado do estudo através de um personagem, e só chama a sua atenção quando uma fase termina. Foi pensado para quem estuda por horas e não quer sair do material para ver o relógio.

<p align="center">
  <img src="docs/images/hero.jpg" alt="Mini-janela do Pomo acima da barra de tarefas do Windows" width="900">
</p>

> As imagens deste README são montagens feitas com a interface real do aplicativo sobre uma área de trabalho ilustrativa.

## O que ele faz

- **Pomodoro com perfis:** Clássico (25/5/15), Longo (50/10/20), Maratona (90/15/30) e perfis livres que você cria e salva.
- **Timer livre:** conta para cima, sem limite, até você pausar.
- **Alertas sonoros e visuais** no fim de cada fase; o avatar muda de expressão conforme o estado.
- **Fim do foco:** o Pomo pergunta se pode iniciar o descanso, com contagem de 5 segundos (configurável). Sem resposta, o descanso começa sozinho.
- **Fim do descanso:** ele espera a sua confirmação para voltar ao foco, porque você pode estar longe do computador.
- **Mini-janela discreta:** fica no canto, é arrastável, tem fundo translúcido ou transparente e aceita clique atravessando.
- **Bandeja do sistema**, atalhos globais, início junto com o Windows e total de estudo do dia.
- **Aviso de atualização** com o Plin, um robozinho com uma plaquinha.

<p align="center">
  <img src="docs/images/estados-do-pomo.jpg" alt="Estados do Pomo: foco, timer livre, fim do foco, descanso, fim do descanso e pausado" width="900">
</p>

## Alertas e menu

<p align="center">
  <img src="docs/images/alerta-fim-do-foco.jpg" alt="Alerta de fim do foco com contagem para iniciar o descanso" width="300">
  <img src="docs/images/alerta-fim-do-descanso.jpg" alt="Alerta de fim do descanso" width="300">
  <img src="docs/images/menu-da-mini-janela.jpg" alt="Menu da mini-janela" width="260">
</p>

## Configurações

<p align="center">
  <img src="docs/images/configuracoes-tempos.jpg" alt="Configurações: tempos e alertas" width="380">
  <img src="docs/images/configuracoes-aparencia.jpg" alt="Configurações: aparência, atualizações e atalhos" width="380">
</p>

## Instalação

1. Abra a página de [Releases](https://github.com/figueiredocn/pomo/releases/latest) e baixe o arquivo `Pomo_..._x64-setup.exe`.
2. Execute o instalador. Ele instala só para o seu usuário, sem pedir permissão de administrador.
3. Se o Windows mostrar a tela azul **"O Windows protegeu o computador"** (SmartScreen), clique em **Mais informações** e depois em **Executar assim mesmo**. Isso acontece porque o instalador ainda não tem assinatura digital paga.
4. Abra o Pomo pelo menu Iniciar. Ele aparece acima da barra de tarefas e na bandeja do sistema.

Opcional: confira o arquivo baixado com o `SHA256.txt` publicado na mesma página de release.

**Atalhos:** `Ctrl+Alt+Espaço` iniciar/pausar · `Ctrl+Alt+→` pular fase · `Ctrl+Alt+P` mostrar/esconder.

## O Plin

Quando uma versão nova é publicada aqui no GitHub, o Plin aparece com a plaquinha **Atualização disponível** e um botão para baixar. Ele nunca interrompe um foco ou o timer livre.

<p align="center">
  <img src="docs/images/plin-aviso-de-atualizacao.jpg" alt="Plin avisando que há uma atualização disponível" width="320">
</p>

## Desenvolvimento

### Rodar em desenvolvimento

Requisitos no Windows: [Node.js 20+](https://nodejs.org), [Rust](https://rustup.rs) (com as ferramentas de build do Visual Studio C++) e o WebView2 (já vem no Windows 10/11).

```bash
npm install
npm run tauri dev
```

### Testes

```bash
npm test          # máquina de estados, configurações e histórico
npm run build     # checa os tipos e gera o front
```

## Gerar o instalador

**Local (no Windows):**

```bash
npm run tauri build
```

O instalador fica em `src-tauri/target/release/bundle/nsis/`.

**Pelo GitHub:** o workflow `.github/workflows/build.yml` roda os testes e gera o instalador a cada push na `main` (arquivo nos *Artifacts* da execução). Ao publicar uma tag `v*`, ele cria a release com o instalador e o `SHA256.txt` anexados.

### Como funcionam as atualizações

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

## Estrutura do projeto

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
