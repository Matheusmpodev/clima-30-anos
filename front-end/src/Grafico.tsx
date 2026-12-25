import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts'
import type { Ano, Clima } from './api'

const QUENTE = '#d6452f'
const FRIO = '#2f6fd6'
const TINTA = '#16181d'
const SUAVE = '#696d76'
const LINHA = '#e4e4df'

type Temperaturas = Pick<Ano, 'temperatura' | 'maxima' | 'minima'>
type Ponto = Temperaturas & { x: number; titulo: string; faixa: [number, number] }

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
    .map((d) =>
      ponto(
        d.dia,
        dataPorExtenso(new Date(ano, mes - 1, d.dia), { day: 'numeric', month: 'long', year: 'numeric' }),
        d,
      ),
    )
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
  const dados = pontosDoNivel(clima, ano, mes)
  const min = Math.min(...dados.map((p) => p.minima))
  const max = Math.max(...dados.map((p) => p.maxima))
  const clicavel = mes === null

  return (
    // A key muda a cada nível: o gráfico é montado de novo e refaz a animação de entrada.
    <ResponsiveContainer key={`${ano}-${mes}`} width="100%" height={380}>
      <ComposedChart
        data={dados}
        margin={{ top: 10, right: 20, bottom: 0, left: 0 }}
        style={{ cursor: clicavel ? 'pointer' : 'default' }}
        onClick={(estado) => {
          const p = dados[Number(estado.activeIndex)]
          if (!p) return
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
          tickLine={false}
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
        <Tooltip content={Dica} cursor={{ stroke: SUAVE, strokeWidth: 1 }} />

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
      </ComposedChart>
    </ResponsiveContainer>
  )
}

export default Grafico
