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
- Gráficos com Recharts.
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
3. Ao escolher, o front chama `/clima` e mostra uma tela de carregamento com mensagens que mudam
   ("Buscando 30 anos de dados...", "Calculando recordes..."). A resposta demora alguns segundos.
4. Se `/clima` responder 429, mostrar a mensagem que vem em `detail`.

## Gráfico

- Gráfico de área suavizado: uma faixa entre `minima` e `maxima`, com a linha da `temperatura` (média) por cima.
- Cores: degradê vertical, azul embaixo (frio) e vermelho em cima (calor).
- Eixo Y: da menor `minima` à maior `maxima` da cidade.
- Eixo X começa nos 30 anos. Clicar num ano mostra os 12 meses dele. Clicar num mês mostra os dias.
- Troca suave entre os níveis.
- Caminho clicável no topo para voltar, por exemplo: "30 anos › 2015 › Novembro".
- Ícones dos recordes:
  - Fogo: dia mais quente (`recordes.mais_quente`)
  - Gelo: dia mais frio (`recordes.mais_frio`)
  - Nuvem com chuva: dia mais chuvoso (`recordes.maior_chuva`)
  - Sol: maior seca (`maior_seca`)
- Fogo, gelo e nuvem são de um dia só: aparecem no ano, depois no mês e depois no dia do recorde.
- Sol: na visão de 30 anos, no ano em que a seca começou. Nas visões de meses e dias,
  uma faixa clara marca todo o período da seca (de `maior_seca.inicio` a `maior_seca.fim`),
  com o sol no começo.
- Não mostrar cards de recordes.
- Se a skill dataviz sugerir outras cores, as cores definidas neste arquivo têm prioridade.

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
