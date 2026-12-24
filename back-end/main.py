import requests
import pandas as pd

from fastapi import FastAPI

app = FastAPI();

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