"""As vias que correm do lado da pista do jogo, tiradas do entorno.json (OpenStreetMap): onde fica cada uma,
ponto a ponto da pista, e o que atravessa a avenida.

A pista do jogo é a pista central no sentido Barra. Olhando pra frente, da direita pra esquerda (etapa 3,
24/11/2026, medido no mapa de 20 em 20 m):

  lateral do sentido Barra      3 ou 4 faixas, uns 15 a 20 m à direita
  a pista do jogo               2 faixas no Recreio, 3 na Barra
  BRT no sentido Barra          colado à esquerda (Transoeste); 2 faixas nas estações, pra ultrapassar
  canteiro central              uns 20 m, com as estações do BRT
  BRT no sentido Recreio
  pista central no sentido Recreio
  lateral do sentido Recreio    uns 50 m à esquerda

Lado em metros: positivo pra direita de quem dirige, negativo pra esquerda (a mão contrária).

Só usa numpy.
"""
import json
import warnings
from dataclasses import dataclass
from pathlib import Path

import numpy as np

DADOS = Path(__file__).resolve().parents[2] / "dados-do-mapa"
PASSO_NA_VIA = 2.0                  # m entre dois pontos de cada via do entorno
LONGE_DEMAIS = 140.0                # m da pista: o ponto não conta
PARALELA_ATE = np.cos(np.radians(30))
ATRAVESSA_A_PARTIR = np.cos(np.radians(55))
LARGURA_DA_FAIXA = 3.5              # m
FAIXAS_SE_NAO_DIZ = 2
TAPA_BURACO_ATE = 60                # pontos da pista (120 m): a via some do mapa por um trecho curto e volta
TRECHO_MAIS_CURTO = 50              # pontos (100 m): via vizinha mais curta que isso não entra
ALISA_O_LUGAR = 40                  # pontos (80 m), mediana corrida
APARECE_EM = 20.0                   # m: a via vizinha nasce e some aos poucos, sem degrau

PISTAS = ("motorway", "trunk", "primary", "secondary", "tertiary")
RUAS_QUE_CRUZAM = ("motorway_link", "trunk_link", "primary", "primary_link", "secondary", "secondary_link",
                   "tertiary", "tertiary_link", "residential", "unclassified", "living_street", "busway")
LARGURA_DE_QUEM_CRUZA = {"residential": 7.0, "unclassified": 7.0, "living_street": 6.0, "busway": 7.0,
                         "tertiary": 9.0, "tertiary_link": 7.0, "secondary": 11.0, "secondary_link": 7.0,
                         "primary": 11.0, "primary_link": 7.0, "trunk_link": 7.0, "motorway_link": 7.0}


@dataclass
class Vizinha:
    """Uma via que corre do lado da pista: as bordas dela em cada ponto da pista (NaN onde ela não existe)."""
    nome: str
    esquerda: np.ndarray
    direita: np.ndarray
    faixas: np.ndarray      # quantas faixas tem
    ponte: np.ndarray       # de 0 a 1: quanto dela passa em ponte ou viaduto ali
    presenca: np.ndarray    # de 0 a 1: onde ela nasce ou acaba, quanto dela já existe

    def existe(self):
        return ~np.isnan(self.esquerda)


@dataclass
class Travessia:
    """Os pontos de uma rua que cruza a avenida, já no lugar da pista: em que ponto, de que lado, a meia largura."""
    via: int
    linha: np.ndarray
    lado: np.ndarray
    meia_largura: float
    lugar: np.ndarray       # [ponto] (x, y) em metros: o desenho da rua sem passar pelo ponto da pista


@dataclass
class Estacao:
    nome: str
    de: int                 # primeiro ponto da pista
    ate: int
    lado_de: float          # m
    lado_ate: float


@dataclass
class TravessiaDePedestre:
    """Faixa de pedestre ou semáforo do mapa: em que ponto da pista e de que lado."""
    linha: int
    lado: float


@dataclass
class Vizinhanca:
    faixas_da_pista: np.ndarray
    vizinhas: dict          # nome: Vizinha
    travessias: list
    estacoes: list
    pedestres: list         # TravessiaDePedestre


def le_o_entorno():
    return json.loads((DADOS / "entorno.json").read_text(encoding="utf-8"))


def numero_de_faixas(marcas):
    texto = marcas.get("lanes", "")
    return int(texto) if texto.isdigit() and 0 < int(texto) < 9 else FAIXAS_SE_NAO_DIZ


def esta_em_ponte(marcas):
    return marcas.get("bridge", "no") != "no" or marcas.get("layer", "0") not in ("0", "")


def no_chao(marcas):
    return not esta_em_ponte(marcas) and marcas.get("tunnel", "no") == "no"


def reamostra(desenho):
    """Pontos de PASSO_NA_VIA em PASSO_NA_VIA ao longo do desenho, e a direção em cada um."""
    trechos = np.linalg.norm(np.diff(desenho, axis=0), axis=1)
    andado = np.concatenate(([0.0], np.cumsum(trechos)))
    if andado[-1] < PASSO_NA_VIA:
        return np.empty((0, 2)), np.empty((0, 2))
    novos = np.arange(0.0, andado[-1], PASSO_NA_VIA)
    pontos = np.column_stack([np.interp(novos, andado, desenho[:, eixo]) for eixo in (0, 1)])
    direcao = np.gradient(pontos, axis=0)
    direcao /= np.linalg.norm(direcao, axis=1, keepdims=True) + 1e-9
    return pontos, direcao


def ponto_mais_perto(pista, pontos, por_vez=800):
    """O ponto da pista mais perto de cada ponto: primeiro de 10 em 10, depois afina em volta."""
    meio = pista.meio[:, :2]
    grossos = np.arange(0, len(meio), 5)
    linhas = np.empty(len(pontos), dtype=int)
    for comeco in range(0, len(pontos), por_vez):
        lote = pontos[comeco:comeco + por_vez]
        distancia = ((lote[:, None, :] - meio[None, grossos, :]) ** 2).sum(axis=2)
        perto = grossos[np.argmin(distancia, axis=1)]
        em_volta = np.clip(perto[:, None] + np.arange(-6, 7)[None, :], 0, len(meio) - 1)
        fino = ((lote[:, None, :] - meio[em_volta]) ** 2).sum(axis=2)
        linhas[comeco:comeco + por_vez] = em_volta[np.arange(len(lote)), np.argmin(fino, axis=1)]
    return linhas


def no_lugar_da_pista(avenida, via):
    """Os pontos de uma via em (ponto da pista, lado em metros, quanto corre junto, lugar): junto é +1 no mesmo
    sentido e -1 contra; lugar é (x, y) no Unreal."""
    pontos, direcao = reamostra(avenida.do_mapa(via["desenho"]))
    if len(pontos) == 0:
        return None
    pista = avenida.pista
    linhas = ponto_mais_perto(pista, pontos)
    lado = np.einsum("ij,ij->i", pontos - pista.meio[linhas, :2], pista.pro_lado[linhas])
    junto = np.einsum("ij,ij->i", direcao, pista.rumo[linhas])
    ao_longo = np.einsum("ij,ij->i", pontos - pista.meio[linhas, :2], pista.rumo[linhas])
    dentro = (np.abs(lado) < LONGE_DEMAIS) & (np.abs(ao_longo) < 3.0)
    if not dentro.any():
        return None
    return linhas[dentro], lado[dentro], junto[dentro], pontos[dentro]


def pontos_das_vias(avenida, entorno):
    """Todos os pontos de todas as vias, numa tabela só: linha, lado, junto, faixas, ponte, tipo e via."""
    colunas = {nome: [] for nome in ("linha", "lado", "junto", "lugar", "faixas", "ponte", "no_chao", "tipo", "via")}
    for via in entorno["vias"]:
        tipo = via["marcas"].get("highway")
        if tipo not in PISTAS + RUAS_QUE_CRUZAM:
            continue
        lugar = no_lugar_da_pista(avenida, via)
        if lugar is None:
            continue
        linhas, lado, junto, no_unreal = lugar
        quantos = len(linhas)
        colunas["linha"].append(linhas)
        colunas["lado"].append(lado)
        colunas["junto"].append(junto)
        colunas["lugar"].append(no_unreal)
        colunas["faixas"].append(np.full(quantos, numero_de_faixas(via["marcas"])))
        colunas["ponte"].append(np.full(quantos, esta_em_ponte(via["marcas"])))
        colunas["no_chao"].append(np.full(quantos, no_chao(via["marcas"])))
        colunas["tipo"].append(np.full(quantos, tipo, dtype=object))
        colunas["via"].append(np.full(quantos, via["id"]))
    return {nome: np.concatenate(partes) for nome, partes in colunas.items()}


def o_mais_perto_de(linhas_da_pista, escolhidos, pontos, referencia):
    """Em cada ponto da pista, entre os pontos escolhidos, o que tem o lado mais perto da referência [linha]."""
    resultado = np.full(linhas_da_pista, -1)
    indices = np.flatnonzero(escolhidos)
    if len(indices) == 0:
        return resultado
    linhas = pontos["linha"][indices]
    distancia = np.abs(pontos["lado"][indices] - referencia[linhas])
    ordem = np.lexsort((distancia, linhas))
    primeiros = np.unique(linhas[ordem], return_index=True)[1]
    resultado[linhas[ordem][primeiros]] = indices[ordem][primeiros]
    return resultado


def tapa_buracos(valores):
    """Buraco curto (NaN) vira reta entre as pontas; trecho curto sozinho some."""
    existe = ~np.isnan(valores)
    if existe.sum() < 2:
        return np.full_like(valores, np.nan)
    todos = np.arange(len(valores))
    cheio = np.interp(todos, todos[existe], valores[existe])
    buraco_curto = (distancia_ate(existe, +1) + distancia_ate(existe, -1)) <= TAPA_BURACO_ATE
    valores = np.where(existe | buraco_curto, cheio, np.nan)
    return tira_trechos_curtos(valores)


def distancia_ate(existe, sentido):
    """Quantos pontos até o próximo que existe, olhando pra frente (+1) ou pra trás (-1)."""
    ordem = existe if sentido > 0 else existe[::-1]
    quantos = len(ordem)
    proximo = np.where(ordem, np.arange(quantos), quantos * 10)
    proximo = np.minimum.accumulate(proximo[::-1])[::-1]
    distancia = proximo - np.arange(quantos)
    return distancia if sentido > 0 else distancia[::-1]


def tira_trechos_curtos(valores):
    existe = ~np.isnan(valores)
    mudancas = np.flatnonzero(np.diff(np.concatenate(([0], existe.astype(int), [0]))))
    for de, ate in zip(mudancas[::2], mudancas[1::2]):
        if ate - de < TRECHO_MAIS_CURTO:
            valores[de:ate] = np.nan
    return valores


def mediana_corrida(valores, janela):
    """Mediana em volta de cada ponto, só entre os que existem."""
    esticado = np.pad(valores, janela, mode="edge")
    janelas = np.lib.stride_tricks.sliding_window_view(esticado, 2 * janela + 1)
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", RuntimeWarning)      # janela toda NaN: a mediana fica NaN, como deve
        mediana = np.nanmedian(janelas, axis=1)
    return np.where(np.isnan(valores), np.nan, mediana)


def alisa(valores, metros):
    """Média em sino que pula os NaN (e deixa NaN onde não existe)."""
    existe = ~np.isnan(valores)
    raio = max(1, round(3 * metros / 2.0))
    peso = np.exp(-0.5 * (np.arange(-raio, raio + 1) * 2.0 / metros) ** 2)
    soma = np.convolve(np.where(existe, valores, 0.0), peso, mode="same")
    pesos = np.convolve(existe.astype(float), peso, mode="same")
    with np.errstate(all="ignore"):
        return np.where(existe, soma / pesos, np.nan)


def vizinha_pelo_ponto_escolhido(nome, escolhido, pontos, meia_largura_extra):
    """A Vizinha de uma via só: em cada ponto da pista, o ponto do mapa escolhido diz o centro e as faixas."""
    tem = escolhido >= 0
    centro, faixas, ponte = (np.full(len(escolhido), np.nan) for _ in range(3))
    centro[tem] = pontos["lado"][escolhido[tem]]
    faixas[tem] = pontos["faixas"][escolhido[tem]]
    ponte[tem] = pontos["ponte"][escolhido[tem]]
    return vizinha_alisada(nome, centro, faixas * LARGURA_DA_FAIXA / 2 + meia_largura_extra, faixas, ponte)


def vizinha_alisada(nome, centro, meia, faixas, ponte):
    """Tapa os buracos curtos, alisa o lugar e a largura e faz a via nascer e sumir aos poucos."""
    centro = alisa(mediana_corrida(tapa_buracos(centro), ALISA_O_LUGAR), 25.0)
    meia = np.where(np.isnan(centro), np.nan, alisa(mediana_corrida(tapa_buracos(meia), ALISA_O_LUGAR), 25.0))
    faixas = np.where(np.isnan(centro), np.nan, mediana_corrida(tapa_buracos(faixas), ALISA_O_LUGAR))
    ponte = np.where(np.isnan(centro), 0.0, alisa(tapa_buracos(ponte), 30.0))
    return Vizinha(nome, centro - meia, centro + meia, np.round(np.nan_to_num(faixas)), np.nan_to_num(ponte),
                   aparece_aos_poucos(~np.isnan(centro)))


def aparece_aos_poucos(existe):
    """De 0 a 1: a via vizinha ganha a largura aos poucos onde começa e perde onde acaba."""
    suave = alisa(np.where(existe, 1.0, 0.0), APARECE_EM / 2)
    return np.clip(np.nan_to_num(suave) * 2 - 0.5, 0.0, 1.0) * existe


def corredor_do_brt(nome, quantas_linhas, escolhidos, pontos):
    """O BRT tem uma ou duas faixas por sentido (duas nas estações): a borda vai da primeira à última."""
    centro, meia, ponte = (np.full(quantas_linhas, np.nan) for _ in range(3))
    indices = np.flatnonzero(escolhidos)
    linhas, lado = pontos["linha"][indices], pontos["lado"][indices]
    menor = np.full(quantas_linhas, np.inf)
    maior = np.full(quantas_linhas, -np.inf)
    np.minimum.at(menor, linhas, lado)
    np.maximum.at(maior, linhas, lado)
    tem = np.isfinite(menor)
    centro[tem] = (menor[tem] + maior[tem]) / 2
    meia[tem] = (maior[tem] - menor[tem]) / 2 + LARGURA_DA_FAIXA / 2
    ponte[linhas] = pontos["ponte"][indices]
    faixas = np.where(tem, 1.0, np.nan)
    return vizinha_alisada(nome, centro, meia, faixas, ponte)


def acha_as_vizinhas(avenida, pontos):
    """As cinco vias vizinhas, cada uma pela regra de onde ela fica (ver o topo do arquivo)."""
    quantas = len(avenida.pista.meio)
    zero = np.zeros(quantas)
    e_pista = np.isin(pontos["tipo"], PISTAS)
    e_brt = pontos["tipo"] == "busway"
    lado, junto = pontos["lado"], pontos["junto"]
    paralela_mesmo, paralela_contra = junto > PARALELA_ATE, junto < -PARALELA_ATE
    vizinhas = {}
    brt = paralela_mesmo & e_brt & (lado > -16) & (lado < -1.5)
    vizinhas["brt-sentido-barra"] = corredor_do_brt("brt-sentido-barra", quantas, brt, pontos)
    brt = paralela_contra & e_brt & (lado > -55) & (lado < -4)
    vizinhas["brt-sentido-recreio"] = corredor_do_brt("brt-sentido-recreio", quantas, brt, pontos)
    central = paralela_contra & e_pista & (lado > -75) & (lado < -3)
    escolhido = o_mais_perto_de(quantas, central, pontos, zero)
    vizinhas["central-sentido-recreio"] = vizinha_pelo_ponto_escolhido("central-sentido-recreio", escolhido, pontos, 0.3)
    onde_fica_a_central = np.nan_to_num(vizinhas["central-sentido-recreio"].esquerda, nan=0.0)
    lateral = paralela_contra & e_pista & (lado > -100) & (lado < onde_fica_a_central[pontos["linha"]] - 5)
    escolhido = o_mais_perto_de(quantas, lateral, pontos, onde_fica_a_central)
    vizinhas["lateral-sentido-recreio"] = vizinha_pelo_ponto_escolhido("lateral-sentido-recreio", escolhido, pontos, 0.3)
    lateral = paralela_mesmo & e_pista & (lado > 6) & (lado < 55)
    escolhido = o_mais_perto_de(quantas, lateral, pontos, zero)
    vizinhas["lateral-sentido-barra"] = vizinha_pelo_ponto_escolhido("lateral-sentido-barra", escolhido, pontos, 0.3)
    return vizinhas


def faixas_da_pista(avenida, pontos):
    """Quantas faixas tem a pista do jogo em cada ponto: a via do mapa que passa no meio dela."""
    quantas = len(avenida.pista.meio)
    propria = np.isin(pontos["tipo"], PISTAS) & (pontos["junto"] > PARALELA_ATE) & (np.abs(pontos["lado"]) < 2.5)
    escolhido = o_mais_perto_de(quantas, propria, pontos, np.zeros(quantas))
    faixas = np.where(escolhido >= 0, pontos["faixas"][escolhido], np.nan)
    faixas = mediana_corrida(tapa_buracos(faixas), ALISA_O_LUGAR)
    return np.round(np.nan_to_num(faixas, nan=FAIXAS_SE_NAO_DIZ))


def acha_as_travessias(pontos):
    """As ruas no chão que atravessam a avenida (não correm junto): uma Travessia por via."""
    atravessa = (np.isin(pontos["tipo"], RUAS_QUE_CRUZAM) & pontos["no_chao"]
                 & (np.abs(pontos["junto"]) < ATRAVESSA_A_PARTIR))
    travessias = []
    for via in np.unique(pontos["via"][atravessa]):
        destes = atravessa & (pontos["via"] == via)
        tipo = pontos["tipo"][destes][0]
        travessias.append(Travessia(int(via), pontos["linha"][destes], pontos["lado"][destes],
                                    LARGURA_DE_QUEM_CRUZA[tipo] / 2, pontos["lugar"][destes]))
    return travessias


def acha_as_estacoes(avenida, entorno):
    """As plataformas do BRT no canteiro central: o pedaço da pista que cada uma ocupa e de que lado. No Recreio o mapa
    marca a plataforma; na Barra, quase sempre só a estação (28/12/2026: do km 11,5 ao 22 não aparecia nenhuma)."""
    marcadas = [via for tipo in ("platform", "station") for via in entorno["vias"]
                if via["marcas"].get("public_transport") == tipo and len(via["desenho"]) >= 3]
    estacoes = []
    for via in marcadas:
        pontos = avenida.do_mapa(via["desenho"])
        linhas = ponto_mais_perto(avenida.pista, pontos)
        lado = np.einsum("ij,ij->i", pontos - avenida.pista.meio[linhas, :2], avenida.pista.pro_lado[linhas])
        if lado.max() > -2 or lado.min() < -60 or linhas.max() - linhas.min() < 5:
            continue
        if any(outra.de < linhas.max() and linhas.min() < outra.ate for outra in estacoes):
            continue            # a mesma estação já entrou pela plataforma dela
        estacoes.append(Estacao(via["marcas"].get("name", "BRT"), int(linhas.min()), int(linhas.max()),
                                float(lado.min()), float(lado.max())))
    return estacoes


def acha_os_pedestres(avenida, entorno):
    """As faixas de pedestre e os semáforos do mapa perto da avenida (na pista central do Recreio, cada estação
    do BRT tem a sua travessia com sinal)."""
    marcados = [ponto for ponto in entorno["pontos"]
                if ponto["marcas"].get("highway") in ("crossing", "traffic_signals")]
    if not marcados:
        return []
    lugares = avenida.do_mapa([ponto["lugar"] for ponto in marcados])
    linhas = ponto_mais_perto(avenida.pista, lugares)
    lados = np.einsum("ij,ij->i", lugares - avenida.pista.meio[linhas, :2], avenida.pista.pro_lado[linhas])
    return [TravessiaDePedestre(int(linha), float(lado)) for linha, lado in zip(linhas, lados) if abs(lado) < LONGE_DEMAIS]


def acha_a_vizinhanca(avenida):
    entorno = le_o_entorno()
    pontos = pontos_das_vias(avenida, entorno)
    return Vizinhanca(faixas_da_pista(avenida, pontos), acha_as_vizinhas(avenida, pontos),
                      acha_as_travessias(pontos), acha_as_estacoes(avenida, entorno), acha_os_pedestres(avenida, entorno))
