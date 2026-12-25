import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import type { Ano, Clima } from './api'

// Cores do rascunho-grafico.html
const TINTA = '#0b0b0b'
const FUNDO = '#f3f3f1'
const QUENTE = '#9e1c17'
const FRIO = '#123f8f'
const CHUVA = '#2a67c0'
const SECA = '#b36b00'

const DIA = 86_400_000
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

type Ponto = Pick<Ano, 'temperatura' | 'maxima' | 'minima'> & {
  x: number // o ano, o mês ou o dia: o valor que vai para onAno e onMes
  rotulo: string // texto no eixo
  titulo: string // texto no topo, ao passar o mouse
  forte: boolean // rótulo mais escuro; em telas estreitas, só esses aparecem
  de: number // início do período que o ponto cobre (ms, UTC)
  ate: number // fim do período (exclusivo)
}

type Tipo = 'quente' | 'frio' | 'chuva' | 'seca'
type Pt = [number, number]

// ---------- Dados de cada nível ----------

function temperaturas(t: Ano) {
  return { temperatura: t.temperatura, maxima: t.maxima, minima: t.minima }
}

function maiuscula(texto: string) {
  return texto[0].toUpperCase() + texto.slice(1)
}

// Os pontos do nível atual: 30 anos, os 12 meses de um ano ou os dias de um mês.
function pontosDoNivel(clima: Clima, ano: number | null, mes: number | null): Ponto[] {
  if (ano === null) {
    const ultimo = clima.anos.length - 1
    return clima.anos.map((a, i) => ({
      ...temperaturas(a),
      x: a.ano,
      rotulo: `'${String(a.ano).slice(-2)}`,
      titulo: String(a.ano),
      forte: i % 5 === 0 || i === ultimo,
      de: Date.UTC(a.ano, 0, 1),
      ate: Date.UTC(a.ano + 1, 0, 1),
    }))
  }
  if (mes === null) {
    return clima.meses
      .filter((m) => m.ano === ano)
      .map((m) => ({
        ...temperaturas(m),
        x: m.mes,
        rotulo: MESES[m.mes - 1],
        titulo: maiuscula(
          new Date(ano, m.mes - 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }),
        ),
        forte: (m.mes - 1) % 3 === 0 || m.mes === 12,
        de: Date.UTC(ano, m.mes - 1, 1),
        ate: Date.UTC(ano, m.mes, 1),
      }))
  }
  const dias = clima.dias.filter((d) => d.ano === ano && d.mes === mes)
  const ultimo = dias.length
  return dias.map((d) => ({
    ...temperaturas(d),
    x: d.dia,
    rotulo: String(d.dia),
    titulo: new Date(ano, mes - 1, d.dia).toLocaleDateString('pt-BR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
    // Dia 1, os múltiplos de 5 e o último, sem deixar dois rótulos colados no fim.
    forte: d.dia === 1 || d.dia === ultimo || (d.dia % 5 === 0 && ultimo - d.dia >= 3),
    de: Date.UTC(ano, mes - 1, d.dia),
    ate: Date.UTC(ano, mes - 1, d.dia) + DIA,
  }))
}

// "2023-11-15" vira o instante em UTC, sem passar pelo fuso horário do navegador.
function utc(texto: string) {
  const [ano, mes, dia] = texto.split('-').map(Number)
  return Date.UTC(ano, mes - 1, dia)
}

function dataCurta(texto: string) {
  return texto.split('-').reverse().join('/')
}

function graus(valor: number) {
  return `${valor.toFixed(1).replace('.', ',')}°`
}

// Qual ponto contém a data, ou -1 se ela não aparece neste nível.
function indiceDe(dados: Ponto[], t: number) {
  return dados.findIndex((p) => t >= p.de && t < p.ate)
}

// A posição de uma data no eixo, em "índices": cada ponto cobre meio índice para cada lado.
// Ex.: nos anos, 1º de janeiro de 2015 fica meio índice antes do ponto de 2015, e 1º de julho, em cima dele.
// É o que deixa a barra da seca cobrir só a parte do período em que ela durou.
function posicao(dados: Ponto[], t: number) {
  const i = indiceDe(dados, t)
  if (i >= 0) return i - 0.5 + (t - dados[i].de) / (dados[i].ate - dados[i].de)
  return t < dados[0].de ? -0.5 : dados.length - 0.5
}

// ---------- Escalas e desenho ----------

// Valores em pixels. A faixa vai do topo (maior máxima do nível) à base (menor mínima),
// e os pontos vão de uma borda da tela à outra.
function escala(dados: Ponto[], w: number, h: number) {
  const topo = 36
  const eixo = h - 44
  const base = eixo - 30
  const lo = Math.min(...dados.map((p) => p.minima))
  const hi = Math.max(...dados.map((p) => p.maxima))
  const n = dados.length
  return {
    topo,
    eixo,
    base,
    X: (i: number) => (n > 1 ? (i * w) / (n - 1) : w / 2),
    Y: (v: number) => base - ((v - lo) / (hi - lo || 1)) * (base - topo),
    // O caminho inverso: a temperatura que corresponde a uma altura em pixels
    valor: (y: number) => lo + ((base - y) / (base - topo)) * (hi - lo),
  }
}

// Curva suave que passa por todos os pontos (Catmull-Rom convertida em Bézier).
function curva(pts: Pt[]) {
  let d = ''
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] ?? p2
    d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)}`
    d += ` ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)}`
    d += ` ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`
  }
  return d
}

// Degradê pela temperatura: vermelho forte na maior máxima da cidade, neutro no meio, azul forte na menor mínima.
const PARADAS: [number, number[]][] = [
  [0, [158, 28, 23]],
  [0.14, [197, 48, 42]],
  [0.3, [224, 98, 90]],
  [0.46, [120, 110, 105]],
  [0.54, [120, 120, 125]],
  [0.7, [92, 151, 222]],
  [0.86, [42, 103, 192]],
  [1, [18, 63, 143]],
]

function cor(o: number) {
  for (let k = 1; k < PARADAS.length; k++) {
    if (o <= PARADAS[k][0]) {
      const [oa, a] = PARADAS[k - 1]
      const [ob, b] = PARADAS[k]
      const t = (o - oa) / (ob - oa)
      return a.map((v, i) => Math.round(v + (b[i] - v) * t))
    }
  }
  return PARADAS[PARADAS.length - 1][1]
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16)

// Desenha a faixa em pontinhos e a grade de fundo. Os dois dependem das bordas da faixa,
// por isso ficam juntos: a grade some onde a faixa passa.
// `cidade` é a escala das cores: a menor mínima e a maior máxima dos 30 anos.
function desenharFaixaEGrade(
  faixa: HTMLCanvasElement,
  grade: HTMLCanvasElement,
  dados: Ponto[],
  w: number,
  h: number,
  topoDoGrafico: number,
  cidade: { lo: number; hi: number },
) {
  const { X, Y, valor, eixo } = escala(dados, w, h)
  const densidade = window.devicePixelRatio || 1

  // 1. Preenche a faixa (máximas em cima, mínimas embaixo) num canvas escondido.
  const oculto = document.createElement('canvas')
  oculto.width = w
  oculto.height = h
  const o = oculto.getContext('2d', { willReadFrequently: true })
  if (!o) return
  const cima = dados.map((p, i): Pt => [X(i), Y(p.maxima)])
  const baixo = dados.map((p, i): Pt => [X(i), Y(p.minima)]).reverse()
  o.fill(
    new Path2D(
      `M${cima[0][0]} ${cima[0][1]}${curva(cima)} L${baixo[0][0]} ${baixo[0][1]}${curva(baixo)} Z`,
    ),
  )

  // 2. Em cada coluna de pixels, onde a faixa começa e onde termina.
  const img = o.getImageData(0, 0, w, h).data
  const bordaCima = new Array<number>(w).fill(-1)
  const bordaBaixo = new Array<number>(w).fill(-1)
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      if (img[(y * w + x) * 4 + 3] > 100) {
        if (bordaCima[x] < 0) bordaCima[x] = y
        bordaBaixo[x] = y
      }
    }
  }

  // 3. Pontinhos: maiores e mais fortes nas bordas, menores e mais ralos no centro.
  faixa.width = w * densidade
  faixa.height = h * densidade
  faixa.style.width = `${w}px`
  faixa.style.height = `${h}px`
  const c = faixa.getContext('2d')
  if (!c) return
  c.setTransform(densidade, 0, 0, densidade, 0, 0)
  c.clearRect(0, 0, w, h)
  const s = 4
  for (let x = 0; x < w; x += s) {
    const t = bordaCima[x]
    const b = bordaBaixo[x]
    if (t < 0) continue
    const metade = (b - t) / 2 || 1
    for (let y = t; y <= b; y += s) {
      const borda = (1 - Math.min(y - t, b - y) / metade) ** 1.6 // 1 na borda, 0 no centro
      if (borda * 0.85 + 0.18 < BAYER[(Math.floor(y / s) % 4) * 4 + (Math.floor(x / s) % 4)]) continue
      // A cor vem da temperatura do pontinho na escala da cidade, não da altura na tela:
      // assim 30° tem a mesma cor nos anos, nos meses e nos dias, mesmo com o eixo Y mudando.
      const o = (cidade.hi - valor(y)) / (cidade.hi - cidade.lo || 1)
      const [r, g, bb] = cor(Math.min(Math.max(o, 0), 1))
      c.fillStyle = `rgba(${r},${g},${bb},${(0.45 + 0.55 * borda).toFixed(2)})`
      const lado = 0.9 + 1.9 * borda
      c.fillRect(x - lado / 2, y - lado / 2, lado, lado)
    }
  }

  // 4. Grade de pontos parada, do topo da tela até o fim do gráfico,
  //    com um respiro ao redor da faixa e na altura do eixo.
  const altura = topoDoGrafico + h
  grade.width = w * densidade
  grade.height = altura * densidade
  grade.style.width = `${w}px`
  grade.style.height = `${altura}px`
  const gg = grade.getContext('2d')
  if (!gg) return
  gg.setTransform(densidade, 0, 0, densidade, 0, 0)
  gg.clearRect(0, 0, w, altura)
  gg.fillStyle = 'rgba(11,11,11,0.22)'
  for (let y = 6; y < altura - 2; y += 12) {
    for (let x = 6; x < w; x += 12) {
      const yg = y - topoDoGrafico
      const px = Math.min(w - 1, x)
      if (bordaCima[px] >= 0 && yg >= bordaCima[px] - 6 && yg <= bordaBaixo[px] + 6) continue
      if (yg >= eixo - 2 && yg <= eixo + 26) continue
      gg.fillRect(x - 0.6, y - 0.6, 1.2, 1.2)
    }
  }
}

// Ícones de traço no estilo Tabler Icons, numa área de 24 × 24.
function Glifo({ tipo }: { tipo: Tipo }) {
  if (tipo === 'quente') {
    return (
      <path d="M12 10.941c2.333 -3.308 .167 -7.823 -1 -8.941c0 3.395 -2.235 5.299 -3.667 6.706c-1.43 1.408 -2.333 3.621 -2.333 5.588c0 3.704 3.134 6.706 7 6.706s7 -3.002 7 -6.706c0 -1.712 -1.232 -4.403 -2.333 -5.588c-2.084 3.353 -3.257 3.353 -4.667 2.235" />
    )
  }
  if (tipo === 'frio') {
    return (
      <>
        {[0, 60, 120].map((giro) => (
          <path
            key={giro}
            transform={`rotate(${giro} 12 12)`}
            d="M12 3v18M9.5 4.8l2.5 2l2.5 -2M9.5 19.2l2.5 -2l2.5 2"
          />
        ))}
      </>
    )
  }
  if (tipo === 'chuva') {
    return <path d="M7 18a4.6 4.4 0 0 1 0 -9a5 4.5 0 0 1 11 2h1a3.5 3.5 0 0 1 0 7M11 13v2m0 3v2m4 -5v2m0 3v2" />
  }
  return (
    <path d="M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M3 12h1m8 -9v1m8 8h1m-9 8v1m-6.4 -15.4l.7 .7m12.1 -.7l-.7 .7m0 11.4l.7 .7m-12.1 -.7l-.7 .7" />
  )
}

const COR_DO_ICONE: Record<Tipo, string> = { quente: QUENTE, frio: FRIO, chuva: CHUVA, seca: SECA }

// ---------- Componente ----------

type Props = {
  clima: Clima
  ano: number | null
  mes: number | null
  onAno: (ano: number) => void
  onMes: (mes: number) => void
}

function Grafico({ clima, ano, mes, onAno, onMes }: Props) {
  const graficoRef = useRef<HTMLDivElement>(null)
  const faixaRef = useRef<HTMLCanvasElement>(null)
  const gradeRef = useRef<HTMLCanvasElement>(null)
  const [tamanho, setTamanho] = useState({ w: 0, h: 0 })
  const [indice, setIndice] = useState<number | null>(null)

  // useMemo: a lista só muda quando o nível muda. Sem isso, cada movimento do mouse
  // criaria uma lista nova e redesenharia todos os pontinhos.
  const dados = useMemo(() => pontosDoNivel(clima, ano, mes), [clima, ano, mes])
  // Escala das cores: igual em todos os níveis, porque vem dos 30 anos inteiros.
  const cidade = useMemo(
    () => ({
      lo: Math.min(...clima.anos.map((a) => a.minima)),
      hi: Math.max(...clima.anos.map((a) => a.maxima)),
    }),
    [clima],
  )
  const { w, h } = tamanho
  const n = dados.length

  // Mede a largura e a altura reais do gráfico; mede de novo quando a tela muda de tamanho.
  useEffect(() => {
    const grafico = graficoRef.current
    if (!grafico) return
    const observador = new ResizeObserver(([medida]) =>
      setTamanho({
        w: Math.round(medida.contentRect.width),
        h: Math.round(medida.contentRect.height),
      }),
    )
    observador.observe(grafico)
    return () => observador.disconnect()
  }, [])

  useEffect(() => {
    const grafico = graficoRef.current
    const faixa = faixaRef.current
    const grade = gradeRef.current
    if (!grafico || !faixa || !grade || !w || !h || dados.length === 0) return
    desenharFaixaEGrade(faixa, grade, dados, w, h, grafico.offsetTop, cidade)
  }, [dados, w, h, cidade])

  const { X, Y, topo, eixo } = escala(dados, w, h)
  const prender = (i: number) => Math.min(Math.max(i, 0), n - 1)
  const atual = indice !== null && indice < n ? indice : null
  const clicavel = mes === null
  const todosOsRotulos = w / Math.max(n - 1, 1) >= 32

  // Recordes: cada um aparece no ano, no mês e no dia dele.
  const { recordes, maior_seca } = clima
  const tQuente = utc(recordes.mais_quente.data)
  const tFrio = utc(recordes.mais_frio.data)
  const tChuva = utc(recordes.maior_chuva.data)
  const secaDe = utc(maior_seca.inicio)
  const secaAte = utc(maior_seca.fim) + DIA
  const iQuente = indiceDe(dados, tQuente)
  const iFrio = indiceDe(dados, tFrio)
  const iChuva = indiceDe(dados, tChuva)
  const temSeca = n > 0 && secaDe < dados[n - 1].ate && secaAte > dados[0].de
  const secaX1 = temSeca ? X(prender(posicao(dados, secaDe))) : 0
  const secaX2 = temSeca ? X(prender(posicao(dados, secaAte))) : 0
  const secaLargura = Math.max(5, secaX2 - secaX1)
  const secaX = Math.min(secaX1, w - secaLargura)

  // O primeiro e o último ponto encostam nas bordas da tela. Uma marca centrada ali sairia
  // metade para fora, então é empurrada para dentro: `margem` é a metade da largura dela.
  const dentro = (x: number, margem = 9) => Math.min(Math.max(x, margem), w - margem)

  // Ícones: fogo acima do ponto vermelho, gelo abaixo do azul, nuvem e sol sobre o eixo.
  const icones: { tipo: Tipo; x: number; y: number }[] = []
  if (iQuente >= 0) icones.push({ tipo: 'quente', x: dentro(X(iQuente)), y: Y(dados[iQuente].maxima) - 14 })
  if (iFrio >= 0) icones.push({ tipo: 'frio', x: dentro(X(iFrio)), y: Y(dados[iFrio].minima) + 14 })
  if (iChuva >= 0) icones.push({ tipo: 'chuva', x: dentro(X(iChuva)), y: eixo - 16 })
  if (temSeca) icones.push({ tipo: 'seca', x: dentro(secaX + secaLargura / 2), y: eixo - 16 })
  // Se um ícone cair em cima de outro (o gelo e o sol costumam cair juntos), ele sobe até ficar livre.
  icones.forEach((icone, k) => {
    while (icones.slice(0, k).some((o) => Math.abs(o.x - icone.x) < 17 && Math.abs(o.y - icone.y) < 17)) {
      icone.y -= 17
    }
    icone.y = Math.max(icone.y, 9) // nem por cima: nunca acima da borda do gráfico
  })

  // Valores do ponto sob o mouse, no canto superior direito.
  let dica = ''
  if (atual !== null) {
    const p = dados[atual]
    const contem = (t: number) => t >= p.de && t < p.ate
    const extras = []
    if (contem(tQuente)) {
      extras.push(`dia mais quente: ${graus(recordes.mais_quente.valor)} em ${dataCurta(recordes.mais_quente.data)}`)
    }
    if (contem(tFrio)) {
      extras.push(`dia mais frio: ${graus(recordes.mais_frio.valor)} em ${dataCurta(recordes.mais_frio.data)}`)
    }
    if (contem(tChuva)) {
      const mm = recordes.maior_chuva.valor.toFixed(1).replace('.', ',')
      extras.push(`dia mais chuvoso: ${mm} mm em ${dataCurta(recordes.maior_chuva.data)}`)
    }
    if (secaDe < p.ate && secaAte > p.de) extras.push(`maior seca: ${maior_seca.dias} dias`)
    dica = [p.titulo, `máx ${graus(p.maxima)}`, `média ${graus(p.temperatura)}`, `mín ${graus(p.minima)}`]
      .concat(extras.map((e) => `·   ${e}`))
      .join('   ')
  }

  function abrir(i: number) {
    if (ano === null) onAno(dados[i].x)
    else if (mes === null) onMes(dados[i].x)
  }

  function indicePeloMouse(evento: MouseEvent<HTMLDivElement>) {
    const caixa = evento.currentTarget.getBoundingClientRect()
    return prender(Math.round(((evento.clientX - caixa.left) / caixa.width) * (n - 1)))
  }

  // Teclado: setas escolhem o ponto, Enter abre os meses (ou os dias) dele.
  function teclar(evento: KeyboardEvent<HTMLDivElement>) {
    const passo = { ArrowRight: 1, ArrowLeft: -1 }[evento.key]
    if (passo) {
      evento.preventDefault()
      setIndice(atual === null ? 0 : prender(atual + passo))
    } else if (evento.key === 'Home' || evento.key === 'End') {
      evento.preventDefault()
      setIndice(evento.key === 'Home' ? 0 : n - 1)
    } else if ((evento.key === 'Enter' || evento.key === ' ') && atual !== null && clicavel) {
      evento.preventDefault()
      abrir(atual)
      setIndice(0)
    }
  }

  const nivel = `${ano}-${mes}`

  return (
    <>
      <canvas ref={gradeRef} className="grade" aria-hidden="true" />

      <p className="dica" aria-live="polite">
        {dica}
      </p>

      <div
        ref={graficoRef}
        className={clicavel ? 'grafico clicavel' : 'grafico'}
        tabIndex={0}
        aria-label={
          clicavel
            ? 'Temperatura: use as setas para escolher um ponto e Enter para abrir.'
            : 'Temperatura: use as setas para escolher um dia.'
        }
        onMouseMove={(e) => setIndice(indicePeloMouse(e))}
        onMouseLeave={() => setIndice(null)}
        onBlur={() => setIndice(null)}
        onKeyDown={teclar}
        onClick={(e) => {
          if (!clicavel) return
          abrir(indicePeloMouse(e))
          setIndice(null)
        }}
      >
        {/* A key muda a cada nível: as camadas são montadas de novo e refazem a entrada suave. */}
        <div key={nivel} className="camadas">
          <canvas ref={faixaRef} aria-hidden="true" />
          {w > 0 && n > 0 && (
            <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
              {dados.map((p, i) => (
                <line key={p.x} x1={X(i)} x2={X(i)} y1={eixo} y2={eixo + 4} stroke={TINTA} strokeOpacity={0.5} />
              ))}

              <path
                d={`M${X(0)} ${Y(dados[0].temperatura)}${curva(dados.map((p, i): Pt => [X(i), Y(p.temperatura)]))}`}
                fill="none"
                stroke={TINTA}
                strokeWidth={1.6}
              />
              <line x1={0} x2={w} y1={eixo} y2={eixo} stroke={TINTA} strokeOpacity={0.4} />

              {temSeca && <rect x={secaX} y={eixo - 3} width={secaLargura} height={6} fill={SECA} />}
              {iChuva >= 0 && (
                <line
                  x1={dentro(X(iChuva), 2)}
                  x2={dentro(X(iChuva), 2)}
                  y1={eixo - 6}
                  y2={eixo + 6}
                  stroke={CHUVA}
                  strokeWidth={3}
                />
              )}
              {iQuente >= 0 && (
                <circle
                  cx={dentro(X(iQuente), 6)}
                  cy={Y(dados[iQuente].maxima)}
                  r={3.5}
                  fill={FUNDO}
                  stroke={QUENTE}
                  strokeWidth={2}
                />
              )}
              {iFrio >= 0 && (
                <circle
                  cx={dentro(X(iFrio), 6)}
                  cy={Y(dados[iFrio].minima)}
                  r={3.5}
                  fill={FUNDO}
                  stroke={FRIO}
                  strokeWidth={2}
                />
              )}

              {atual !== null && (
                <line x1={X(atual)} x2={X(atual)} y1={topo} y2={eixo} stroke={TINTA} opacity={0.45} />
              )}

              {icones.map((icone) => (
                <svg
                  key={icone.tipo}
                  x={icone.x - 7.5}
                  y={icone.y - 7.5}
                  width={15}
                  height={15}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke={COR_DO_ICONE[icone.tipo]}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <Glifo tipo={icone.tipo} />
                </svg>
              ))}

              {/* O primeiro e o último rótulo encostam nas bordas, alinhados para dentro da tela. */}
              {dados.map(
                (p, i) =>
                  (todosOsRotulos || p.forte) && (
                    <text
                      key={p.x}
                      x={i === 0 ? 2 : i === n - 1 ? w - 2 : X(i)}
                      y={eixo + 9}
                      dy="0.8em"
                      textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}
                      fill={p.forte ? TINTA : '#444'}
                    >
                      {p.rotulo}
                    </text>
                  ),
              )}
            </svg>
          )}
        </div>
      </div>
    </>
  )
}

export default Grafico
