// Endereço do back-end: vem do arquivo .env (no computador) ou das variáveis da Vercel (publicado).
// O Vite troca este valor pelo texto da variável na hora do build.
const API = import.meta.env.VITE_API_URL

export type Cidade = {
  name: string
  admin1: string | null
  admin2: string | null
  country: string | null
  latitude: number
  longitude: number
  population: number | null
}

type Recorde = { data: string; valor: number }

export type Ano = { ano: number; temperatura: number; maxima: number; minima: number }
export type Mes = Ano & { mes: number }
export type Dia = Mes & { dia: number }

export type Clima = {
  recordes: { mais_quente: Recorde; mais_frio: Recorde; maior_chuva: Recorde }
  maior_seca: { dias: number; inicio: string; fim: string }
  anos: Ano[]
  meses: Mes[]
  dias: Dia[]
  chuva_mes: { mes: number; chuva: number }[]
}

async function pedir<T>(caminho: string, params: Record<string, string | number>): Promise<T> {
  const url = new URL(caminho, API)
  for (const [chave, valor] of Object.entries(params)) {
    url.searchParams.set(chave, String(valor))
  }

  let resposta: Response
  try {
    resposta = await fetch(url)
  } catch {
    throw new Error('Não foi possível conectar ao servidor.')
  }

  if (resposta.status === 429) {
    const corpo: { detail: string } = await resposta.json()
    throw new Error(corpo.detail)
  }
  if (!resposta.ok) {
    throw new Error('Algo deu errado no servidor. Tente de novo.')
  }
  return resposta.json()
}

export function buscarCidades(nome: string) {
  return pedir<Cidade[]>('/cidades', { nome })
}

export function buscarClima(cidade: Cidade) {
  return pedir<Clima>('/clima', { lat: cidade.latitude, lon: cidade.longitude })
}
