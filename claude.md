# 30 anos de clima

Site em que a pessoa digita uma cidade e vê os últimos 30 anos de clima dela.
O dono do projeto está aprendendo: explique o que fez ao final de cada etapa.

## Regras de trabalho

- Faça uma etapa por vez, só o que foi pedido.
- Não altere nenhum arquivo sem pedido explícito.
- Não faça commits nem push. O dono faz os commits.
- Pergunte antes de instalar qualquer biblioteca nova.
- Não altere a pasta `back-end`.

## Stack

- React + TypeScript + Vite, na pasta `front-end`.
- Back-end em FastAPI, rodando em `http://127.0.0.1:8000`.

## Design

- Este é um app de dados com uma tela de busca e uma de resultados, não um site de empresa:
  sem menu fixo, sem seções de landing page e sem fotos de banco de imagens.
- Use a taste-skill só para tipografia, cores, espaçamento e animações sutis.
- Capriche no visual, mas mantenha os componentes simples: só o necessário, sem abstrações extras.
- Tema claro. O destaque fica nas cores do gráfico.
- Nada de cards em grade. Uma explicação por coisa: não repita a mesma informação em título, legenda e subtítulo.
- Evite: fundo com degradê roxo, cards de vidro embaçado e emojis como ícones.

## Arquivos

- `api.ts`: as chamadas ao back-end, o tratamento do erro 429 e os tipos do JSON.
- `App.tsx`: busca, lista de cidades, carregamento, erro, caminho clicável e rodapé.
- `Grafico.tsx`: o gráfico e a troca entre anos, meses e dias.
- `index.css`: estilos.

## Fluxo

1. A pessoa digita a cidade e clica em "Buscar". O front chama `/cidades`.
2. Aparece a lista de opções (cidade, estado, país). Se vier vazia, avisar que nenhuma cidade foi encontrada.
3. o escolher, o front chama `/clima` e mostra uma animação de carregamento no mesmo estilo
   em pontinhos da capa. A resposta demora alguns segundos.
4. Se `/clima` responder 429, mostrar a mensagem que vem em `detail`.

## Design

- App de dados com duas telas: a capa (busca) e a tela do gráfico. Não é um site de empresa:
  sem menu, sem seções de landing page e sem fotos.
- Referência visual obrigatória: `[pasta]/rascunho-capa.html` e `[pasta]/rascunho-grafico.html`.
  Copie deles as cores, as fontes, as proporções e a lógica das animações.
  Os números dos rascunhos são de exemplo: os dados vêm sempre da API.
- Use a taste-skill só para refinar tipografia, espaçamento e animações sutis, sem mudar o que os rascunhos definem.
- Fonte única: Martian Mono (Google Fonts). Fundo #F3F3F1, texto #0b0b0b.
- Campos e botões: cantos retos (border-radius 0). Campo com fundo branco e texto preto, inclusive o placeholder.
  Botão preto com texto branco.
- Rodapé nas duas telas: faixa preta com "Dados: Open-Meteo" (link) em branco à esquerda
  e os ícones do LinkedIn (https://www.linkedin.com/in/matheus-pereira-28b312350)
  e do GitHub (https://github.com/Matheusmpodev) à direita.
- Pouco texto: nada de títulos ou legendas explicando o gráfico. Uma informação aparece uma vez só.
- Toda animação respeita prefers-reduced-motion.
- Se a skill dataviz sugerir outras cores, as cores deste arquivo e dos rascunhos têm prioridade.

## Capa

- Título "30 anos de clima" no canto superior esquerdo, com as letras ondulando devagar,
  na mesma largura da busca.
- Busca no canto inferior esquerdo, perto do rodapé, com menos da metade da largura da tela:
  campo "Digite uma cidade" e botão "Buscar" pequeno à frente.
- Fundo: linhas topográficas pretas, fracas à esquerda e mais densas à direita, subindo e descendo devagar.
- Canto inferior direito: lupa em pontinhos circulando sobre uma pequena tabela.
- A capa não chama a API.

## Gráfico

- Canto superior esquerdo: só o nome da cidade e, menor, estado e país.
  O nome da cidade é o início do caminho clicável: "Montes Claros › 2015 › Novembro".
- Busca pequena ("Outra cidade" + "Buscar") no canto superior direito.
- O gráfico ocupa a largura inteira da tela: o primeiro ponto encosta na borda esquerda e o último na direita.
  Mede a largura real do contêiner e redesenha ao redimensionar.
- Faixa entre `minima` e `maxima` desenhada em pontinhos: pontos maiores e mais fortes nas bordas,
  menores e mais ralos no centro. Cor pela temperatura: vermelho forte em cima, neutro no meio, azul forte embaixo.
- Linha preta da `temperatura` (média) por cima da faixa.
- Fundo: grade fina de pontos cinza, parada, que some ao redor da faixa e do eixo.
- Eixo X com todos os anos ('96 a '25). Em telas estreitas, só de 5 em 5.
- Eixo Y se ajusta aos dados de cada nível (anos, meses, dias).
- Clique num ano mostra os meses dele; clique num mês mostra os dias. Troca suave entre os níveis.
- Ao passar o mouse: linha vertical no ponto e, no canto superior direito, máxima, média e mínima,
  mais o recorde, se houver naquele ponto. Sem caixa flutuante sobre o gráfico.
- Recordes, só com ícones e marcas, sem texto sobre o gráfico:
  - Fogo e ponto vermelho no dia mais quente; gelo e ponto azul no dia mais frio.
  - Nuvem com chuva: marca no eixo do tempo, no dia mais chuvoso.
  - Sol: barra no eixo do tempo cobrindo o período da maior seca (`maior_seca.inicio` a `maior_seca.fim`).
  - Cada recorde aparece no ano, depois no mês e depois no dia dele.

## Rodapé (obrigatório)

"Dados: Open-Meteo", com link para https://open-meteo.com/. A licença CC BY 4.0 exige esse crédito.

## Formato das respostas do back-end

`GET /cidades?nome=Montes Claros`

```json
[
  {"name": "Montes Claros", "admin1": "Minas Gerais", "admin2": "Montes Claros",
   "country": "Brasil", "latitude": -16.735, "longitude": -43.86167, "population": 437601.0}
]
```

`GET /clima?lat=-16.735&lon=-43.86167`

```json
{
  "recordes": {
    "mais_quente": {"data": "2023-11-15", "valor": 39.2},
    "mais_frio": {"data": "2022-05-20", "valor": 8.0},
    "maior_chuva": {"data": "2013-11-28", "valor": 149.7}
  },
  "maior_seca": {"dias": 187, "inicio": "AAAA-MM-DD", "fim": "AAAA-MM-DD"},
  "anos":  [{"ano": 1996, "temperatura": 23.4, "maxima": 0.0, "minima": 0.0}],
  "meses": [{"ano": 1996, "mes": 1, "temperatura": 0.0, "maxima": 0.0, "minima": 0.0}],
  "dias":  [{"ano": 1996, "mes": 1, "dia": 1, "temperatura": 22.7, "maxima": 27.4, "minima": 19.6}],
  "chuva_mes": [{"mes": 1, "chuva": 131.6}]
}
```

Os valores `0.0` e `AAAA-MM-DD` são só exemplos de formato.
Os valores acima são de Montes Claros e servem só para mostrar o formato.
O front deve usar sempre a cidade que a pessoa escolheu: passar o `lat` e o `lon` dela para `/clima`
e nunca deixar cidade, coordenadas ou valores fixos no código.
# CLAUDE.md

Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.
