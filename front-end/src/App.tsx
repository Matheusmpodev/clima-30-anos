import { useEffect, useState, type CSSProperties, type FormEvent } from 'react'
import { buscarCidades, buscarClima, type Cidade, type Clima } from './api'
import Grafico from './Grafico'

type Tela =
  | { fase: 'inicio' }
  | { fase: 'buscando' }
  | { fase: 'lista'; cidades: Cidade[] }
  | { fase: 'carregando'; cidade: Cidade }
  | { fase: 'pronto'; cidade: Cidade; clima: Clima }
  | { fase: 'erro'; mensagem: string }

const MENSAGENS = [
  'Buscando 30 anos de dados...',
  'Calculando recordes...',
  'Organizando anos, meses e dias...',
]

function local(cidade: Cidade) {
  return [cidade.admin1, cidade.country].filter(Boolean).join(', ')
}

function mensagemDe(erro: unknown) {
  return erro instanceof Error ? erro.message : 'Algo deu errado. Tente de novo.'
}

function Carregando({ cidade }: { cidade: Cidade }) {
  const [indice, setIndice] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => {
      setIndice((i) => Math.min(i + 1, MENSAGENS.length - 1))
    }, 2500)
    return () => clearInterval(timer)
  }, [])

  return (
    <div role="status">
      <p className="carregando-cidade">
        {cidade.name}
        <span>{local(cidade)}</span>
      </p>
      <p key={indice} className="carregando-msg">
        {MENSAGENS[indice]}
      </p>
      <div className="barra" aria-hidden="true" />
    </div>
  )
}

function App() {
  const [nome, setNome] = useState('')
  const [tela, setTela] = useState<Tela>({ fase: 'inicio' })
  const [ano, setAno] = useState<number | null>(null)
  const [mes, setMes] = useState<number | null>(null)
  const ocupado = tela.fase === 'buscando' || tela.fase === 'carregando'

  const caminho = [
    {
      rotulo: '30 anos',
      voltar: () => {
        setAno(null)
        setMes(null)
      },
    },
  ]
  if (ano !== null) caminho.push({ rotulo: String(ano), voltar: () => setMes(null) })
  if (ano !== null && mes !== null) {
    const nomeDoMes = new Date(ano, mes - 1).toLocaleDateString('pt-BR', { month: 'long' })
    caminho.push({ rotulo: nomeDoMes[0].toUpperCase() + nomeDoMes.slice(1), voltar: () => {} })
  }

  const instrucao =
    ano === null
      ? ' Clique num ano para ver os meses.'
      : mes === null
        ? ' Clique num mês para ver os dias.'
        : ''

  async function buscar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const texto = nome.trim()
    if (!texto) return

    setTela({ fase: 'buscando' })
    try {
      setTela({ fase: 'lista', cidades: await buscarCidades(texto) })
    } catch (erro) {
      setTela({ fase: 'erro', mensagem: mensagemDe(erro) })
    }
  }

  async function escolher(cidade: Cidade) {
    setAno(null)
    setMes(null)
    setTela({ fase: 'carregando', cidade })
    try {
      setTela({ fase: 'pronto', cidade, clima: await buscarClima(cidade) })
    } catch (erro) {
      setTela({ fase: 'erro', mensagem: mensagemDe(erro) })
    }
  }

  return (
    <>
      <main className="pagina">
        <h1>30 anos de clima</h1>

        <form className="busca" onSubmit={buscar}>
          <label htmlFor="cidade">Cidade</label>
          <div className="busca-linha">
            <input
              id="cidade"
              type="search"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              autoComplete="off"
              required
            />
            <button type="submit" disabled={ocupado}>
              Buscar
            </button>
          </div>
        </form>

        <section className="conteudo">
          {tela.fase === 'buscando' && <p role="status">Procurando cidades...</p>}

          {tela.fase === 'lista' && tela.cidades.length === 0 && (
            <p role="status">Nenhuma cidade encontrada com esse nome.</p>
          )}

          {tela.fase === 'lista' && tela.cidades.length > 0 && (
            <ul className="cidades">
              {tela.cidades.map((cidade, i) => (
                <li
                  key={`${cidade.latitude},${cidade.longitude}`}
                  style={{ '--i': i } as CSSProperties}
                >
                  <button type="button" onClick={() => escolher(cidade)}>
                    <span className="cidade-nome">{cidade.name}</span>
                    <span className="cidade-local">{local(cidade)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {tela.fase === 'carregando' && <Carregando cidade={tela.cidade} />}

          {tela.fase === 'pronto' && (
            <>
              <h2>
                {tela.cidade.name}
                <span>{local(tela.cidade)}</span>
              </h2>
              <p className="nota">
                Temperatura em °C: a faixa vai da mínima à máxima e a linha é a média.
                {instrucao}
              </p>
              <nav className="caminho" aria-label="Nível do gráfico">
                <ol>
                  {caminho.map((passo, i) => (
                    <li key={passo.rotulo}>
                      {i === caminho.length - 1 ? (
                        <span aria-current="page">{passo.rotulo}</span>
                      ) : (
                        <button type="button" onClick={passo.voltar}>
                          {passo.rotulo}
                        </button>
                      )}
                    </li>
                  ))}
                </ol>
              </nav>
              <Grafico clima={tela.clima} ano={ano} mes={mes} onAno={setAno} onMes={setMes} />
            </>
          )}

          {tela.fase === 'erro' && (
            <p className="erro" role="alert">
              {tela.mensagem}
            </p>
          )}
        </section>
      </main>

      <footer className="rodape">
        Dados: <a href="https://open-meteo.com/">Open-Meteo</a>
      </footer>
    </>
  )
}

export default App
