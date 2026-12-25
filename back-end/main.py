import os

import requests
import pandas as pd

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI();

# Endereços do front que podem chamar esta API, separados por vírgula (ex.: "https://a.vercel.app,https://b.com").
# No Render vem da variável ALLOWED_ORIGINS; no computador, sem a variável, vale o Vite local.
# strip() tira espaços e rstrip("/") tira a barra do fim: o navegador manda a origem sem barra.
origens = os.environ.get("ALLOWED_ORIGINS", "http://localhost:5173")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origem.strip().rstrip("/") for origem in origens.split(",") if origem.strip()],
    allow_methods=["GET"],
)

@app.get("/")
def inicio():
    return {"mensagem": "API do clima está no ar"}

@app.get("/cidades") #quando ele clicar na cidade essa rota vai rodar a função abaixo

def buscar_cidades(nome: str): #ele vai pegar o nome da cidade que o jovem digitou, e aqui abaixo vai ficar o codigo do notebook e pandas que busca e trata essa informação

    url = "https://geocoding-api.open-meteo.com/v1/search"; #api open que tem dados sobre cidades, latitude, longitude etc.
    resp = requests.get(url, params={ #requisita a url(API),  passando o nome q o caba digitou e os demais parâmetros
    "name": nome,
    "count": 10,
    "language": "pt",
    })
    resp.raise_for_status() #testa a resposta http
    dados = resp.json() #converte o corpo de uma resposta http em json e converte em lista Python, separado por chaves("results");

    resultados = dados.get("results", []) #pega a lista de cidades encontradas, se nn encontrou, retorna vazio

    cidades = pd.DataFrame(
        resultados,
        columns=["name", "admin1", "admin2", "country", "latitude", "longitude", "population"],
    )

    cidades = cidades.sort_values("population", ascending=False); #organiza as cidades pra aparecer 1° a de maior população
    cidades = cidades.drop_duplicates( #exclui as cidades que tenham todas as informação nessas determinadas colunas, iguais a que veio anteriormente com maior população
        subset=["name", "admin1", "admin2", "country"]
    )

    com_populacao = cidades[cidades["population"].notna()] #faz a checagem, e coloca as com população que não estão vazias em cidades
    if not com_populacao.empty:
        cidades=com_populacao

    cidades = cidades.astype(object).where(cidades.notna(), None) # Troca NaN por None, porque JSON não aceita NaN


    return cidades.to_dict(orient="records")#devolve uma lista de cidades q passaram no filtro 

@app.get("/clima") #quando fulano clicar na cidade escolhida essa rota vai fazer a busca dos dados para serem mandados pro front
def buscar_clima(lat: float, lon: float): #a cidade é representada pela latitude e longitude
    url = "https://archive-api.open-meteo.com/v1/archive" #API que vamos buscar o dados climáticos de determinado dia da cidade filtrada pela latitude e longitude

    params={ #os parametros mandados, s dados que queremos, da city de lat e lon, do ano até o ano tal. cada dia queremos requisitar essas informações
        "latitude": lat,
        "longitude": lon,
        "start_date": "1996-01-01",
        "end_date": "2025-12-31",
        "daily": ["temperature_2m_max", "temperature_2m_min", "temperature_2m_mean", "precipitation_sum"],
        "timezone": "America/Sao_Paulo",
    }
    resp2 = requests.get(url, params=params)#resp vai receber os dados que vieram da requisição com os param

    if resp2.status_code == 429: #checa se a open recusou a requisição, se recuso o raise para a função ali mesmo e lança um erro, o HTTPException é  erro do proprio FastApi e transforma o erro numa resposta para o front com status e uma mensagem de detalhe
        raise HTTPException(status_code=429, detail="Muitas buscas hoje, tente amanhã")
    resp2.raise_for_status() #cuida dos demais erros
    dados2 = resp2.json() #se deu certo converte a resposta http em json para um dicionário Python

    clima = pd.DataFrame(dados2["daily"]) #cria um data frame(monta a tabela com as colunas de ano e mes)
    clima["time"] = pd.to_datetime(clima["time"])#pega a coluna que ja existe, com datas em texto e transforma em data de vdd e guarda no mesmo lugar, na mesma coluna
    clima["ano"] = clima["time"].dt.year
    clima["mes"] = clima["time"].dt.month

    linha_quente = clima["temperature_2m_max"].idxmax() #passa pelas colunas com a maior e menor temperatura de cada/ e chuva de cada dia e calcula qual o maior e menor, e devolve o índice(qual linha ela está)
    linha_fria = clima["temperature_2m_min"].idxmin()
    linha_chuva = clima["precipitation_sum"].idxmax()

    media_ano = clima.groupby("ano")["temperature_2m_mean"].mean()#aqui cada ano dia de ano igual, todos os de 1996 são amontoados em um grupo, totalizando 30 grupos ano, cada um, um ano diferente, e o .mena() passa por cada um dos grupos calculando a "temperatura_2m_mean" de cada linha de cada dia, ai media_ano recebe uma Series(coluna) com o ano de índice e a média calculada daquele ano de valor

    #chuva
    total_mes = clima.groupby(["ano", "mes"]) ["precipitation_sum"].sum() #muito parecido pega cada um dos 12 meses de cada ano e agrupa seus dias em um grupo, e ai faz o calculo dos valores da coluna precipitation_sum dos dias daquele mês e soma eles, ai devolve uma Series tabela com o ano, e os meses, e a precipitação caida naquele mês
    chuva_mes = total_mes.groupby("mes").mean()


    contagem = 0
    maior_seca = 0
    inicio_atual = None
    seca_inicio = None
    seca_fim = None

    for data, chuva in zip(clima["time"], clima["precipitation_sum"]): # um for passa por cada dia e compara o "precipitation_sum", se for menor que 1mm conta como seco, e aumenta no contagem que dps vai para maior_seca, se chover mais q 1mm a contagem zera
        if chuva < 1:
            if contagem == 0: # primeiro dia seco depois de uma chuva: possível início da seca
                inicio_atual = data
            contagem += 1
            if contagem > maior_seca: # bateu o recorde: guarda o tamanho e as datas
                maior_seca = contagem
                seca_inicio = inicio_atual
                seca_fim = data
        else:
            contagem = 0

    # 9. Camadas do gráfico: média, máxima e mínima
    anos = clima.groupby("ano").agg(
        temperatura=("temperature_2m_mean", "mean"),
        maxima=("temperature_2m_max", "max"),
        minima=("temperature_2m_min", "min"),
    ).round(1).reset_index()

    meses = clima.groupby(["ano", "mes"]).agg(
        temperatura=("temperature_2m_mean", "mean"),
        maxima=("temperature_2m_max", "max"),
        minima=("temperature_2m_min", "min"),
    ).round(1).reset_index()

    clima["dia"] = clima["time"].dt.day
    dias = clima[["ano", "mes", "dia", "temperature_2m_mean",
                  "temperature_2m_max", "temperature_2m_min"]]
    dias = dias.rename(columns={
        "temperature_2m_mean": "temperatura",
        "temperature_2m_max": "maxima",
        "temperature_2m_min": "minima",
    })
    dias = dias.dropna()


    return {
        "recordes": {
            "mais_quente": {
                "data": clima.loc[linha_quente, "time"].strftime("%Y-%m-%d"),
                "valor": clima.loc[linha_quente, "temperature_2m_max"],
            },
            "mais_frio": {
                "data": clima.loc[linha_fria, "time"].strftime("%Y-%m-%d"),
                "valor": clima.loc[linha_fria, "temperature_2m_min"],
            },
            "maior_chuva": {
                "data": clima.loc[linha_chuva, "time"].strftime("%Y-%m-%d"),
                "valor": clima.loc[linha_chuva, "precipitation_sum"],
            },
        },
        "maior_seca": {
            "dias": maior_seca,
            "inicio": seca_inicio.strftime("%Y-%m-%d"),
            "fim": seca_fim.strftime("%Y-%m-%d"),
        },
        "anos": anos.to_dict(orient="records"),
        "meses": meses.to_dict(orient="records"),
        "dias": dias.to_dict(orient="records"),
        "chuva_mes": chuva_mes.round(1).reset_index(name="chuva").to_dict(orient="records"),
    }

