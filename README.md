# Cidade

Um projeto Java visto de cima, à noite. Pacotes são quarteirões; classes são edifícios — **altura ∝ linhas, base ∝ √métodos**. Interfaces são translúcidas (contrato, não construção). Neblina fecha o horizonte. O que domina o skyline é o que domina a manutenção.

## Por que existe

Métricas de código em tabela não produzem intuição. Uma cidade produz: a god class é o arranha-céu que envergonha o quarteirão; o pacote `util` que virou depósito é o distrito que não para de crescer; o módulo esquecido é o bairro escuro lá no fundo. Cinco segundos de órbita contam o que um relatório de trinta páginas não conta.

Apontada para o próprio DataBridge, é um retrato do sistema — e é exatamente essa a cidade que o botão **visitar databridge** carrega no modo demonstração.

## Arquitetura

```
┌──────────────────────────────┐      ┌──────────────────────────────┐
│ main (Node)                  │ IPC  │ renderer (Chromium)          │
│ · dialog de pasta            │◄────►│ · React + R3F                │
│ · walk + scanner .java       │      │ · urbanismo (layout)         │
│ · filesystem fica AQUI       │      │ · só recebe o modelo         │
└──────────────────────────────┘      └──────────────────────────────┘
```

O renderer roda com `contextIsolation`, `nodeIntegration: false` e `sandbox: true`. A ponte expõe **uma** função: `pickAndScan()`. O renderer não escolhe caminhos nem lê arquivos — pede "escaneie" e recebe um modelo de cidade.

## O scanner (e por que não tree-sitter)

Um parser completo exigiria módulo nativo recompilado para o ABI do Electron (`electron-rebuild`, dores por plataforma). Para uma cidade, o necessário é pouco: pacote, tipo, linhas e métodos por arquivo. O scanner heurístico (`electron/scanner.js`):

1. remove comentários, strings e text blocks — sobra só estrutura;
2. extrai `package` e a primeira declaração de tipo (`class` / `interface` / `enum` / `record`);
3. conta métodos por assinatura seguida de `{`, excluindo palavras de controle e construtores.

Milhares de arquivos por segundo, zero dependências nativas, e trocável por tree-sitter depois sem mudar o modelo. `target/`, `build/`, `.git` e afins ficam de fora.

## A noite acesa

Os edifícios são sólidos, com **janelas de pixel art geradas em canvas** — e a densidade de janelas acesas é dado, não enfeite: **∝ métodos**. Prédio movimentado acende mais. As texturas são poucas (4 densidades × 3 variações, cacheadas) e cada edifício clona a sua ajustando o `repeat` para que a janela tenha sempre o mesmo tamanho no mundo — prédio maior tem *mais* janelas, não janelas maiores. `NearestFilter` mantém o pixel crocante.

Interfaces viram **torres de vidro** translúcidas — contrato, não construção, agora em arquitetura. Os três prédios mais altos ganham antena com luz vermelha piscando. Estrelas ao fundo, neblina no horizonte.

O wireframe — a assinatura dos outros projetos — virou o **blueprint**: no hover, um contorno de arame envolve o edifício, como se a planta aparecesse sobre o prédio construído.

*Inspiração visual: [Git City](https://github.com/srizzon/git-city) (perfis do GitHub como prédios de pixel art). Nenhum código foi reaproveitado — só a boa ideia das janelas acesas, aplicada a outro dado.*

## Urbanismo

Dois passos (`src/scene/cityLayout.js`): dentro do quarteirão, edifícios em grade do maior para o menor; entre quarteirões, *shelf packing* por área com avenidas de largura fixa. Um distrito por pacote, de propósito — hierarquia profunda de pacotes vira labirinto; flat lê melhor de cima.

## Rodando

```bash
npm install
npm run dev        # vite + electron
npm run dev:web    # só o renderer no navegador (apenas demonstração)
npm run dist       # vite build + electron-builder → release/
```

## Controles

- **arrastar** — orbitar · **scroll** — zoom (a câmera nunca desce do chão)
- **hover num edifício** — acende o quarteirão inteiro, apaga o resto da cidade
- **clique** — fixa a seleção; o painel mostra tipo, dimensões e a planta (arquivo)
- painel lateral lista o **skyline** — os seis maiores edifícios, clicáveis

## Stack

Electron · React 18 · React Three Fiber · drei · three.js · Vite
