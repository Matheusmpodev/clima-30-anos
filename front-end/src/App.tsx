import { useEffect, useState, type CSSProperties, type FormEvent } from 'react'
import { buscarCidades, buscarClima, type Cidade, type Clima } from './api'
import { LupaTabela, Relevo, Rodape, Titulo } from './Capa'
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

// O back-end fica num plano gratuito que dorme depois de 15 minutos sem uso.
// Se uma chamada demora mais que o normal, é provável que ele esteja religando.
// /clima já leva alguns segundos com o servidor acordado, por isso espera mais.
const ACORDANDO = 'Acordando o servidor, pode levar até 1 minuto...'
const ESPERA_CIDADES = 5000
const ESPERA_CLIMA = 15000

function local(cidade: Cidade) {
  return [cidade.admin1, cidade.country].filter(Boolean).join(', ')
}

function mensagemDe(erro: unknown) {
  return erro instanceof Error ? erro.message : 'Algo deu errado. Tente de novo.'
}

function Carregando({ cidade, acordando }: { cidade: Cidade; acordando: boolean }) {
  const [indice, setIndice] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => {
      setIndice((i) => Math.min(i + 1, MENSAGENS.length - 1))
    }, 2500)
    return () => clearInterval(timer)
  }, [])

  return (
    <div className="carregando" role="status">
      {/* A mesma lupa em pontinhos da capa, maior, no lugar da busca */}
      <LupaTabela className="carregando-lupa" />
      <p className="carregando-cidade">
        {cidade.name}
        <span>{local(cidade)}</span>
      </p>
      {/* A key muda junto com o texto: o parágrafo é montado de novo e refaz a entrada suave */}
      <p key={acordando ? 'acordando' : indice} className="carregando-msg">
        {acordando ? ACORDANDO : MENSAGENS[indice]}
      </p>
    </div>
  )
}

function App() {
  const [nome, setNome] = useState('')
  const [tela, setTela] = useState<Tela>({ fase: 'inicio' })
  const [ano, setAno] = useState<number | null>(null)
  const [mes, setMes] = useState<number | null>(null)
  const ocupado = tela.fase === 'buscando' || tela.fase === 'carregando'
  const [acordando, setAcordando] = useState(false)

  // "buscando" dura exatamente a chamada a /cidades, e "carregando", a chamada a /clima.
  // Se passar do tempo de cada uma, troca a mensagem; quando a chamada termina, o cleanup desfaz tudo.
  const espera =
    tela.fase === 'buscando' ? ESPERA_CIDADES : tela.fase === 'carregando' ? ESPERA_CLIMA : null
  useEffect(() => {
    if (espera === null) return
    const timer = setTimeout(() => setAcordando(true), espera)
    return () => {
      clearTimeout(timer)
      setAcordando(false)
    }
  }, [espera])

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

  // O mesmo formulário aparece na capa (embaixo, à esquerda) e no topo dos resultados (compacto).
  const formulario = (
    <form className="busca" onSubmit={buscar}>
      <label htmlFor="cidade" className="so-leitor">
        Cidade
      </label>
      <input
        id="cidade"
        type="search"
        placeholder={tela.fase === 'pronto' ? 'Outra cidade' : 'Digite uma cidade'}
        value={nome}
        onChange={(e) => setNome(e.target.value)}
        autoComplete="off"
        required
      />
      <button type="submit" disabled={ocupado}>
        Buscar
      </button>
    </form>
  )

  if (tela.fase === 'pronto') {
    // Caminho clicável: o nome da cidade volta aos 30 anos; o ano volta aos meses.
    const caminho = [
      {
        rotulo: tela.cidade.name,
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

    return (
      <div className="resultado">
        <header className="topo">
          <div className="cidade">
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
                    {/* Estado e país colados ao nome da cidade, antes do resto do caminho */}
                    {i === 0 && <span className="local">{local(tela.cidade)}</span>}
                  </li>
                ))}
              </ol>
            </nav>
          </div>
          {formulario}
        </header>

        <Grafico clima={tela.clima} ano={ano} mes={mes} onAno={setAno} onMes={setMes} />
        <Rodape />
      </div>
    )
  }

  return (
    <div className="capa">
      <Relevo />

      <main className="capa-conteudo">
        <Titulo />

        {/* Busca perto do rodapé; avisos e lista de cidades aparecem logo acima do campo */}
        <div className="capa-busca">
          {tela.fase === 'carregando' ? (
            <Carregando cidade={tela.cidade} acordando={acordando} />
          ) : (
            <>
              <section className="conteudo">
                {tela.fase === 'buscando' && (
                <p role="status">{acordando ? ACORDANDO : 'Procurando cidades...'}</p>
              )}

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

                {tela.fase === 'erro' && (
                  <p className="erro" role="alert">
                    {tela.mensagem}
                  </p>
                )}
              </section>
              {formulario}
            </>
          )}
        </div>

        {/* Durante o carregamento a lupa vai para o lugar da busca */}
        {tela.fase !== 'carregando' && <LupaTabela />}
      </main>

      <Rodape />
    </div>
  )
}

export default App
