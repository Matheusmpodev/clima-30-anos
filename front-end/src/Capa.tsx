import { useEffect, useLayoutEffect, useRef } from 'react'

// Peças visuais da capa, copiadas do rascunho-capa.html.
// Nenhuma delas chama a API: são só desenho.

// ---------- Linhas topográficas ----------

const LARGURA = 680
const ALTURA = 420
const QUANTAS = 30

// "Montanhas" à direita: as linhas de baixo sobem mais e se juntam perto do pico.
function montanha(x: number) {
  return 190 * Math.exp(-(((x - 520) / 120) ** 2)) + 90 * Math.exp(-(((x - 650) / 80) ** 2))
}

// Calculadas uma vez, quando o arquivo carrega: o desenho é sempre o mesmo.
const LINHAS = Array.from({ length: QUANTAS }, (_, i) => {
  const base = 24 + (i * (ALTURA + 20)) / QUANTAS
  const peso = 0.2 + 0.8 * (i / QUANTAS)
  let d = ''
  for (let x = -10; x <= LARGURA + 10; x += 5) {
    const y = base - montanha(x) * peso + Math.sin(x / 70 + i * 0.45) * 5
    d += `${x < 0 ? 'M' : 'L'}${x} ${y.toFixed(1)}`
  }
  return { d, grupo: i % 4, grossa: i % 5 === 0, opacidade: 0.5 + 0.45 * (i / QUANTAS) }
})

// 4 grupos sobem e descem no mesmo ritmo, cada um defasado de 1/4 do ciclo.
const GRUPOS = [0, 1, 2, 3].map((g) => LINHAS.filter((linha) => linha.grupo === g))

export function Relevo() {
  return (
    <svg
      className="relevo"
      viewBox={`0 0 ${LARGURA} ${ALTURA}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        {/* Linhas fracas à esquerda (atrás do título e da busca) e fortes à direita */}
        <linearGradient id="relevo-degrade" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity={0.1} />
          <stop offset="0.45" stopColor="#fff" stopOpacity={0.35} />
          <stop offset="1" stopColor="#fff" stopOpacity={1} />
        </linearGradient>
        <mask id="relevo-mascara">
          <rect width={LARGURA} height={ALTURA} fill="url(#relevo-degrade)" />
        </mask>
      </defs>
      <g mask="url(#relevo-mascara)">
        {GRUPOS.map((linhas, g) => (
          <g key={g} className="relevo-grupo" style={{ animationDelay: `${-g * 2.25}s` }}>
            {linhas.map((linha) => (
              <path
                key={linha.d}
                d={linha.d}
                fill="none"
                stroke="#0b0b0b"
                strokeWidth={linha.grossa ? 1.4 : 0.8}
                opacity={linha.opacidade.toFixed(2)}
              />
            ))}
          </g>
        ))}
      </g>
    </svg>
  )
}

// ---------- Título com letras ondulando ----------

const LINHAS_TITULO = ['30 anos', 'de clima']

// O título tem a mesma largura da busca: mede o texto em 50px e escala até
// ocupar a largura da caixa em volta dele (que no CSS tem a largura da busca).
export function Titulo() {
  const ref = useRef<HTMLHeadingElement>(null)

  useLayoutEffect(() => {
    const titulo = ref.current
    const caixa = titulo?.parentElement
    if (!titulo || !caixa) return

    const ajustar = () => {
      titulo.style.fontSize = '50px'
      const largura = titulo.getBoundingClientRect().width
      if (largura > 0) titulo.style.fontSize = `${((50 * caixa.clientWidth) / largura).toFixed(1)}px`
    }

    ajustar()
    // A fonte chega depois do primeiro desenho e muda a largura das letras.
    document.fonts.ready.then(ajustar)
    window.addEventListener('resize', ajustar)
    return () => window.removeEventListener('resize', ajustar)
  }, [])

  return (
    <div className="capa-titulo">
      <h1 ref={ref}>
        <span className="so-leitor">30 anos de clima</span>
        {LINHAS_TITULO.map((texto, l) => (
          <span key={texto} className="titulo-linha" aria-hidden="true">
            {[...texto].map((letra, c) => (
              <span
                key={c}
                className="letra"
                // Cada letra começa um pouco depois da anterior: a onda corre da esquerda para a direita.
                style={{ animationDelay: `${(-(l * 8 + c) * 0.18).toFixed(2)}s` }}
              >
                {letra === ' ' ? ' ' : letra}
              </span>
            ))}
          </span>
        ))}
      </h1>
    </div>
  )
}

// ---------- Lupa em pontinhos circulando sobre uma tabela ----------

const L = 200
const A = 120
// Matriz de Bayer 4x4: limiares que decidem, ponto a ponto, se um pixel cinza vira ponto preto.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16)
const VALORES = [
  [0.9, 0.4, 0.7],
  [0.5, 0.8, 0.3],
  [0.7, 0.3, 0.9],
  [0.4, 0.9, 0.6],
]

function tabela(c: CanvasRenderingContext2D) {
  const x0 = 30
  const y0 = 22
  const w = 140
  const h = 76
  c.lineWidth = 1.6
  c.strokeStyle = '#000'
  c.strokeRect(x0, y0, w, h)
  c.fillStyle = '#666'
  c.fillRect(x0, y0, w, 12)
  c.lineWidth = 0.9
  for (let r = 1; r <= 4; r++) {
    c.beginPath()
    c.moveTo(x0, y0 + 12 + r * 16)
    c.lineTo(x0 + w, y0 + 12 + r * 16)
    c.stroke()
  }
  for (let k = 1; k < 3; k++) {
    c.beginPath()
    c.moveTo(x0 + (k * w) / 3, y0)
    c.lineTo(x0 + (k * w) / 3, y0 + h)
    c.stroke()
  }
  c.fillStyle = '#333'
  VALORES.forEach((linha, r) =>
    linha.forEach((v, k) => c.fillRect(x0 + (k * w) / 3 + 6, y0 + 18 + r * 16, v * (w / 3 - 12), 4)),
  )
}

// O desenho é feito numa área de 200 × 120 e ampliado até o tamanho que o CSS der ao canvas:
// pequeno no canto da capa, maior na tela de carregamento.
export function LupaTabela({ className = 'lupa-tabela' }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const tela = ref.current
    const ctx = tela?.getContext('2d')
    if (!tela || !ctx) return

    // Em telas de alta densidade, desenha com mais pixels para os pontinhos saírem nítidos.
    const ampliacao = ((tela.clientWidth || L) / L) * (window.devicePixelRatio || 1)
    tela.width = Math.round(L * ampliacao)
    tela.height = Math.round(A * ampliacao)
    ctx.scale(ampliacao, ampliacao)

    // Canvas escondido: a cena é desenhada normal aqui e depois convertida em pontinhos.
    const oculto = document.createElement('canvas')
    oculto.width = L
    oculto.height = A
    const o = oculto.getContext('2d', { willReadFrequently: true })
    if (!o) return

    const desenhar = (t: number) => {
      // 1. tabela, e por cima a lente com a tabela aumentada
      o.fillStyle = '#fff'
      o.fillRect(0, 0, L, A)
      tabela(o)
      const cx = 100 + Math.cos(t) * 38
      const cy = 60 + Math.sin(t) * 16
      const r = 22
      o.save()
      o.beginPath()
      o.arc(cx, cy, r, 0, Math.PI * 2)
      o.clip()
      o.fillStyle = '#fff'
      o.fillRect(0, 0, L, A)
      o.translate(cx, cy)
      o.scale(1.7, 1.7)
      o.translate(-cx, -cy)
      tabela(o)
      o.restore()
      o.lineWidth = 4
      o.strokeStyle = '#000'
      o.beginPath()
      o.arc(cx, cy, r, 0, Math.PI * 2)
      o.stroke()
      o.lineWidth = 7
      o.lineCap = 'round'
      o.beginPath()
      o.moveTo(cx + r * 0.72, cy + r * 0.72)
      o.lineTo(cx + r * 1.55, cy + r * 1.55)
      o.stroke()

      // 2. converte em pontinhos: a cada 3 px, quanto mais escuro, mais chance de virar ponto
      const img = o.getImageData(0, 0, L, A).data
      ctx.clearRect(0, 0, L, A)
      ctx.fillStyle = '#0b0b0b'
      for (let y = 0; y < A; y += 3) {
        for (let x = 0; x < L; x += 3) {
          const escuro = 1 - img[((y + 1) * L + (x + 1)) * 4] / 255
          if (escuro > BAYER[((y / 3) % 4) * 4 + ((x / 3) % 4)] * 0.95) ctx.fillRect(x, y, 1.8, 1.8)
        }
      }
    }

    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      desenhar(0.8)
      return
    }

    // A volta depende do tempo, não do número de quadros: mesma velocidade em telas de 60 ou 120 Hz.
    let pedido = 0
    const girar = (agora: number) => {
      desenhar(agora * 0.00072)
      pedido = requestAnimationFrame(girar)
    }
    pedido = requestAnimationFrame(girar)
    return () => cancelAnimationFrame(pedido)
  }, [])

  return <canvas ref={ref} className={className} aria-hidden="true" />
}

// ---------- Rodapé ----------

// Ícones de traço no estilo Tabler Icons (MIT), em SVG direto: nenhuma biblioteca nova.
export function Rodape() {
  return (
    <footer className="creditos">
      <span>
        Dados: <a href="https://open-meteo.com/">Open-Meteo</a>
      </span>
      <span className="perfis">
        <a href="https://www.linkedin.com/in/matheus-pereira-28b312350" aria-label="LinkedIn">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 11v5M8 8v.01M12 16v-5M16 16v-3a2 2 0 1 0 -4 0" />
            <path d="M3 7a4 4 0 0 1 4 -4h10a4 4 0 0 1 4 4v10a4 4 0 0 1 -4 4h-10a4 4 0 0 1 -4 -4z" />
          </svg>
        </a>
        <a href="https://github.com/Matheusmpodev" aria-label="GitHub">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 19c-4.3 1.4 -4.3 -2.5 -6 -3m12 5v-3.5c0 -1 .1 -1.4 -.5 -2c2.8 -.3 5.5 -1.4 5.5 -6a4.6 4.6 0 0 0 -1.3 -3.2a4.2 4.2 0 0 0 -.1 -3.2s-1.1 -.3 -3.5 1.3a12.3 12.3 0 0 0 -6.2 0c-2.4 -1.6 -3.5 -1.3 -3.5 -1.3a4.2 4.2 0 0 0 -.1 3.2a4.6 4.6 0 0 0 -1.3 3.2c0 4.6 2.7 5.7 5.5 6c-.6 .6 -.6 1.2 -.5 2v3.5" />
          </svg>
        </a>
      </span>
    </footer>
  )
}
