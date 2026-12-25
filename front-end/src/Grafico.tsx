import { useState } from 'react'
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts'
import type { Ano, Clima } from './api'

const QUENTE = '#d6452f'
const FRIO = '#2f6fd6'
const CHUVA = '#4f6f96'
const SOL = '#c98500'
const TINTA = '#16181d'
const SUAVE = '#696d76'
const LINHA = '#e4e4df'

type Temperaturas = Pick<Ano, 'temperatura' | 'maxima' | 'minima'>
type Ponto = Temperaturas & { x: number; titulo: string; faixa: [number, number] }
type Data = { ano: number; mes: number; dia: number }
type Tipo = 'quente' | 'frio' | 'chuva' | 'seca'
type Recorde = { tipo: Tipo; titulo: string; valor: string; detalhe: string }
type Icone = Recorde & { x: number | null; y: number | undefined; dx: number; dy: number }

function ponto(x: number, titulo: string, t: Temperaturas): Ponto {
  return {
    x,
    titulo,
    temperatura: t.temperatura,
    maxima: t.maxima,
    minima: t.minima,
    faixa: [t.minima, t.maxima],
  }
}

// "Novembro de 2015", "15 de novembro de 2015": o Intl do navegador escreve a data em português.
function dataPorExtenso(data: Date, opcoes: Intl.DateTimeFormatOptions) {
  const texto = data.toLocaleDateString('pt-BR', opcoes)
  return texto[0].toUpperCase() + texto.slice(1)
}

// "2023-11-15" vira { ano: 2023, mes: 11, dia: 15 }, sem passar por fuso horário.
function lerData(texto: string): Data {
  const [ano, mes, dia] = texto.split('-').map(Number)
  return { ano, mes, dia }
}

function diaPorExtenso(d: Data) {
  return dataPorExtenso(new Date(d.ano, d.mes - 1, d.dia), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

// Um número que cresce com a data, para comparar datas: 2015-06-05 vira 20150605.
function chave(d: Data) {
  return d.ano * 10000 + d.mes * 100 + d.dia
}

// Os pontos do nível atual: 30 anos, os 12 meses de um ano ou os dias de um mês.
function pontosDoNivel(clima: Clima, ano: number | null, mes: number | null): Ponto[] {
  if (ano === null) {
    return clima.anos.map((a) => ponto(a.ano, String(a.ano), a))
  }
  if (mes === null) {
    return clima.meses
      .filter((m) => m.ano === ano)
      .map((m) =>
        ponto(m.mes, dataPorExtenso(new Date(ano, m.mes - 1), { month: 'long', year: 'numeric' }), m),
      )
  }
  return clima.dias
    .filter((d) => d.ano === ano && d.mes === mes)
    .map((d) => ponto(d.dia, diaPorExtenso(d), d))
}

// Onde uma data cai no eixo X do nível atual (o ano, o mês ou o dia), ou null se ela não aparece.
function xNoNivel(d: Data, ano: number | null, mes: number | null) {
  if (ano === null) return d.ano
  if (mes === null) return d.ano === ano ? d.mes : null
  return d.ano === ano && d.mes === mes ? d.dia : null
}

// O trecho do eixo X coberto pela seca nas visões de meses e de dias, ou null se ela não passa por ali.
// Cada mês (ou dia) ocupa meio ponto para cada lado, assim a faixa tem largura mesmo cobrindo um só.
function trechoDaSeca(inicio: Data, fim: Data, ano: number | null, mes: number | null, dados: Ponto[]) {
  if (ano === null || dados.length === 0) return null
  const de = chave({ ano, mes: mes ?? 1, dia: 1 })
  const ate = chave({ ano, mes: mes ?? 12, dia: 31 })
  if (chave(fim) < de || chave(inicio) > ate) return null

  const primeiro = dados[0].x
  const ultimo = dados[dados.length - 1].x
  const unidade = (d: Data) => (mes === null ? d.mes : d.dia)
  const x1 = chave(inicio) >= de ? unidade(inicio) : primeiro
  const x2 = chave(fim) <= ate ? unidade(fim) : ultimo
  return { x1: Math.max(x1 - 0.5, primeiro), x2: Math.min(x2 + 0.5, ultimo) }
}

function graus(valor: number) {
  return `${valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}°`
}

// Marca a menor mínima, a maior máxima e valores redondos entre elas,
// pulando os que ficariam colados nas pontas (a menos de 10% da altura).
function marcasY(min: number, max: number) {
  const altura = max - min
  const passo = altura > 12 ? 5 : altura > 5 ? 2 : 1
  const folga = altura * 0.1
  const meio = []
  for (let t = Math.ceil(min / passo) * passo; t < max; t += passo) {
    if (t - min >= folga && max - t >= folga) meio.push(t)
  }
  return [min, ...meio, max]
}

// Desenhos dos ícones, numa área de 24 × 24 com centro em (12, 12).
function Glifo({ tipo }: { tipo: Tipo }) {
  if (tipo === 'quente') {
    return (
      <path
        fill={QUENTE}
        transform="translate(0 1.5)"
        d="M12 2.5c.6 3.2 4.8 5.4 4.8 10.2a4.8 4.8 0 0 1-9.6 0c0-2.6 1.4-4.2 2.6-5.2-.1 2.1.8 3.4 1.9 3.9-.5-3.4-.1-6.4.3-8.9z"
      />
    )
  }
  if (tipo === 'frio') {
    return (
      <g stroke={FRIO} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none">
        {[0, 60, 120, 180, 240, 300].map((giro) => (
          <path key={giro} transform={`rotate(${giro} 12 12)`} d="M12 12V3.5M9.6 5 12 7l2.4-2" />
        ))}
      </g>
    )
  }
  if (tipo === 'chuva') {
    return (
      <g>
        <path
          fill={CHUVA}
          d="M7.5 14a3.5 3.5 0 0 1-.4-7 5 5 0 0 1 9.6 1.2A3 3 0 0 1 17 14z"
        />
        <path
          stroke={CHUVA}
          strokeWidth={2}
          strokeLinecap="round"
          d="M9 16.5l-1.2 3M12.5 16.5l-1.2 3M16 16.5l-1.2 3"
        />
      </g>
    )
  }
  return (
    <g stroke={SOL} strokeWidth={2} strokeLinecap="round">
      <circle cx={12} cy={12} r={4.2} fill={SOL} stroke="none" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((giro) => (
        <path key={giro} transform={`rotate(${giro} 12 12)`} d="M12 2.8v2.6" />
      ))}
    </g>
  )
}

function Dica({ active, payload }: TooltipContentProps) {
  if (!active || !payload?.length) return null
  const p: Ponto = payload[0].payload

  return (
    <div className="dica">
      <p className="dica-titulo">{p.titulo}</p>
      <p>
        <i style={{ background: QUENTE }} />
        <strong>{graus(p.maxima)}</strong> máxima
      </p>
      <p>
        <i style={{ background: TINTA }} />
        <strong>{graus(p.temperatura)}</strong> média
      </p>
      <p>
        <i style={{ background: FRIO }} />
        <strong>{graus(p.minima)}</strong> mínima
      </p>
    </div>
  )
}

type Props = {
  clima: Clima
  ano: number | null
  mes: number | null
  onAno: (ano: number) => void
  onMes: (mes: number) => void
}

function Grafico({ clima, ano, mes, onAno, onMes }: Props) {
  const [emFoco, setEmFoco] = useState<(Recorde & { left: number; top: number }) | null>(null)

  const dados = pontosDoNivel(clima, ano, mes)
  const min = Math.min(...dados.map((p) => p.minima))
  const max = Math.max(...dados.map((p) => p.maxima))
  const clicavel = mes === null

  const { recordes, maior_seca } = clima
  const quente = lerData(recordes.mais_quente.data)
  const frio = lerData(recordes.mais_frio.data)
  const chuva = lerData(recordes.maior_chuva.data)
  const secaInicio = lerData(maior_seca.inicio)
  const secaFim = lerData(maior_seca.fim)
  const seca = trechoDaSeca(secaInicio, secaFim, ano, mes, dados)

  // Fogo e gelo ficam na própria faixa: na máxima e na mínima do ponto do recorde.
  const xQuente = xNoNivel(quente, ano, mes)
  const xFrio = xNoNivel(frio, ano, mes)
  const pontoEm = (x: number | null) => dados.find((p) => p.x === x)

  // Nuvem e sol ficam numa linha acima do gráfico. O sol vai no ano em que a seca começou
  // ou, nas visões de meses e dias, no começo da faixa. Se os dois ficarem perto, se afastam.
  const LINHA_DE_CIMA = -30
  const xChuva = xNoNivel(chuva, ano, mes)
  const inicioNoNivel = xNoNivel(secaInicio, ano, mes)
  const xSol = inicioNoNivel === null ? null : seca ? seca.x1 : inicioNoNivel
  const perto = xChuva !== null && xSol !== null && Math.abs(xChuva - xSol) < 1
  const afastar = perto ? (xSol <= xChuva ? 14 : -14) : 0

  const icones: Icone[] = [
    {
      tipo: 'quente',
      titulo: 'Dia mais quente',
      valor: graus(recordes.mais_quente.valor),
      detalhe: diaPorExtenso(quente),
      x: xQuente,
      y: pontoEm(xQuente)?.maxima,
      dx: 0,
      dy: 0,
    },
    {
      tipo: 'frio',
      titulo: 'Dia mais frio',
      valor: graus(recordes.mais_frio.valor),
      detalhe: diaPorExtenso(frio),
      x: xFrio,
      y: pontoEm(xFrio)?.minima,
      dx: 0,
      dy: 0,
    },
    {
      tipo: 'chuva',
      titulo: 'Dia mais chuvoso',
      valor: `${recordes.maior_chuva.valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mm`,
      detalhe: diaPorExtenso(chuva),
      x: xChuva,
      y: max,
      dx: afastar,
      dy: LINHA_DE_CIMA,
    },
    {
      tipo: 'seca',
      titulo: 'Maior seca',
      valor: `${maior_seca.dias} dias`,
      detalhe: `com menos de 1 mm de chuva por dia, de ${diaPorExtenso(secaInicio)} a ${diaPorExtenso(secaFim)}`,
      x: xSol,
      y: max,
      dx: -afastar,
      dy: LINHA_DE_CIMA,
    },
  ]

  return (
    <div className="grafico">
      {/* A key muda a cada nível: o gráfico é montado de novo e refaz a animação de entrada. */}
      <ResponsiveContainer key={`${ano}-${mes}`} width="100%" height={410}>
        <ComposedChart
          data={dados}
          margin={{ top: 44, right: 20, bottom: 0, left: 0 }}
          style={{ cursor: clicavel ? 'pointer' : 'default' }}
          onClick={(estado) => {
            const p = dados[Number(estado.activeIndex)]
            if (!p) return
            setEmFoco(null)
            if (ano === null) onAno(p.x)
            else if (mes === null) onMes(p.x)
          }}
        >
          <defs>
            <linearGradient id="degrade-temperatura" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={QUENTE} stopOpacity={0.6} />
              <stop offset="50%" stopColor="#ebe5dc" stopOpacity={0.5} />
              <stop offset="100%" stopColor={FRIO} stopOpacity={0.6} />
            </linearGradient>
          </defs>

          <CartesianGrid vertical={false} stroke={LINHA} />
          <XAxis
            dataKey="x"
            type="number"
            domain={['dataMin', 'dataMax']}
            ticks={dados.map((p) => p.x)}
            tickLine={false}
            tickMargin={12}
            axisLine={{ stroke: LINHA }}
            tick={{ fill: SUAVE, fontSize: 13 }}
            minTickGap={16}
          />
          <YAxis
            domain={[min, max]}
            ticks={marcasY(min, max)}
            interval={0}
            tickFormatter={graus}
            tickLine={false}
            axisLine={false}
            tick={{ fill: SUAVE, fontSize: 13 }}
            width={52}
          />
          <Tooltip
            content={Dica}
            active={emFoco ? false : undefined}
            cursor={{ stroke: SUAVE, strokeWidth: 1 }}
          />

          {seca && (
            <ReferenceArea
              x1={seca.x1}
              x2={seca.x2}
              fill="#fff3c4"
              fillOpacity={0.5}
              zIndex={150}
            />
          )}

          <Area
            type="monotone"
            dataKey="faixa"
            stroke="none"
            fill="url(#degrade-temperatura)"
            activeDot={false}
            animationDuration={700}
          />
          <Line
            type="monotone"
            dataKey="temperatura"
            stroke={TINTA}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, fill: TINTA, stroke: '#fff', strokeWidth: 2 }}
            animationDuration={700}
          />

          {icones.map((icone) => {
            if (icone.x === null || icone.y === undefined) return null
            const mostrar = (left: number, top: number) => setEmFoco({ ...icone, left, top })

            return (
              <ReferenceDot
                key={icone.tipo}
                x={icone.x}
                y={icone.y}
                ifOverflow="visible"
                shape={({ cx = 0, cy = 0 }) => {
                  const x = cx + icone.dx
                  const y = cy + icone.dy
                  return (
                    <g
                      className="icone"
                      transform={`translate(${x - 12} ${y - 12})`}
                      tabIndex={0}
                      role="img"
                      aria-label={`${icone.titulo}: ${icone.valor}, ${icone.detalhe}`}
                      onMouseEnter={() => mostrar(x, y)}
                      onMouseLeave={() => setEmFoco(null)}
                      onFocus={() => mostrar(x, y)}
                      onBlur={() => setEmFoco(null)}
                    >
                      <circle cx={12} cy={12} r={13} fill="#fff" stroke={LINHA} />
                      <g transform="translate(12 12) scale(0.82) translate(-12 -12)">
                        <Glifo tipo={icone.tipo} />
                      </g>
                    </g>
                  )
                }}
              />
            )
          })}
        </ComposedChart>
      </ResponsiveContainer>

      {emFoco && (
        <div
          className={`dica dica-recorde ${emFoco.top < 150 ? 'abaixo' : 'acima'}`}
          style={{ left: emFoco.left, top: emFoco.top }}
        >
          <p className="dica-titulo">{emFoco.titulo}</p>
          <p>
            <strong>{emFoco.valor}</strong>
          </p>
          <p>{emFoco.detalhe}</p>
        </div>
      )}
    </div>
  )
}

export default Grafico
