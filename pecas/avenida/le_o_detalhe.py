"""Lê uma parte do que o baixa_o_detalhe.py guardou e põe tudo nos metros do jogo, já repartido por assunto: vias, áreas
do chão, estacionamentos, prédios, lojas, árvores, muros, cancelas e postes.

Só usa numpy.
"""
import json
from dataclasses import dataclass, field

import numpy as np

from aplaina_a_planicie import ATE, DE
from predios_da_avenida import area_de, lugar_na_avenida, numero_da_marca, sem_canto_inutil
from tracado_da_avenida import DADOS

LADO_ATE = 440.0                    # m do meio da pista: até ali o chão é o de perto
# Onde o morro chega mais perto que isso: (m de, m até, lado, até onde o chão é plano). É o do Itanhangá, do outro lado do canal.
MORRO_PERTO = ((23060.0, 23440.0, -1, 200.0),)
MARGEM = 140.0                      # m: cada parte enxerga um pouco das vizinhas, pra rua não acabar na emenda
A_CADA = 8.0                        # m entre dois pontos de uma via

# tipo do mapa -> (tipo no jogo, largura em m com mão dupla, largura com mão única)
VIAS = {
    "motorway": ("avenida", 11.0, 11.0), "trunk": ("avenida", 8.0, 8.0), "motorway_link": ("avenida", 5.0, 5.0), "trunk_link": ("avenida", 5.0, 5.0),
    "secondary": ("avenida", 7.6, 7.6), "secondary_link": ("avenida", 5.0, 5.0), "tertiary": ("avenida", 7.6, 7.0), "tertiary_link": ("avenida", 5.0, 5.0),
    "residential": ("rua", 7.4, 6.4), "unclassified": ("rua", 7.4, 6.4), "living_street": ("rua", 6.4, 5.0), "service": ("servico", 6.0, 4.4),
    "busway": ("brt", 7.0, 3.9), "footway": ("calcada", 2.2, 2.2), "path": ("calcada", 1.8, 1.8), "pedestrian": ("calcada", 5.0, 5.0), "steps": ("calcada", 2.4, 2.4),
    "cycleway": ("ciclovia", 2.4, 2.4),
}
CORREDOR = (5.2, 3.7)               # m: o corredor entre as vagas, com mão dupla e com mão única
FAIXA = 3.4
AREAS = (
    ("landuse", {"grass": "grama", "recreation_ground": "grama", "forest": "mata", "commercial": "lote", "retail": "lote", "industrial": "lote"}),
    ("leisure", {"park": "grama", "garden": "jardim", "pitch": "quadra", "playground": "areia", "swimming_pool": "piscina"}),
    ("natural", {"water": "lago", "sand": "areia", "wood": "mata", "scrub": "mata", "grassland": "grama", "wetland": "lago"}),
    ("amenity", {"parking": "patio", "bus_station": "terminal", "fuel": "lote", "fountain": "piscina"}),
    ("highway", {"pedestrian": "praca"}),
)


def limite_do_lado(s, d):
    """Até quantos metros de lado o chão é plano, pra cada ponto."""
    limite = np.full(np.shape(s), LADO_ATE)
    for de, ate, sinal, perto in MORRO_PERTO:
        limite[(s > de) & (s < ate) & (d * sinal > 0)] = perto
    return limite


@dataclass
class Via:
    tipo: str
    largura: float
    faixas: int
    mao_unica: bool
    pontos: np.ndarray              # [ponto] (x, y)
    s: np.ndarray                   # [ponto] metros do percurso
    d: np.ndarray                   # [ponto] metros de lado
    marcas: dict
    e_corredor: bool = False


@dataclass
class Area:
    tipo: str
    contorno: np.ndarray
    marcas: dict


@dataclass
class Parte:
    de: float = DE                  # m do percurso: o que é dela
    ate: float = ATE
    vias: list = field(default_factory=list)
    areas: list = field(default_factory=list)
    predios: list = field(default_factory=list)     # (id, contorno, km, lado, marcas)
    muros: list = field(default_factory=list)       # (tipo, pontos)
    pontos: dict = field(default_factory=dict)      # nome -> [(x, y, marcas)]


def le_o_mapa(numero):
    return json.loads((DADOS / "detalhe" / f"{numero:02d}.json").read_text(encoding="utf-8"))


def reparte_a_linha(pontos, a_cada=A_CADA):
    novos = []
    for a, b in zip(pontos, pontos[1:]):
        quantos = max(1, int(np.linalg.norm(b - a) // a_cada))
        novos += [a + (b - a) * i / quantos for i in range(quantos)]
    return np.array(novos + [pontos[-1]])


def linhas_de(coisa):
    """Os desenhos de uma coisa: o dela, ou o de cada anel de fora da relação."""
    if "desenho" in coisa:
        return [coisa["desenho"]]
    return [membro["desenho"] for membro in coisa["membros"] if membro["papel"] != "inner"]


def monta_a_via(avenida, coisa):
    marcas = coisa["marcas"]
    tipo, dupla, unica = VIAS[marcas["highway"]]
    pontos = reparte_a_linha(avenida.do_mapa(coisa["desenho"]))
    _, km, lado = lugar_na_avenida(avenida, pontos)
    mao_unica = marcas.get("oneway", "no") in ("yes", "-1", "1")
    if marcas.get("oneway") == "-1":
        pontos, km, lado = pontos[::-1], km[::-1], lado[::-1]
    faixas = int(numero_da_marca(marcas.get("lanes", "")) or 0)
    e_corredor = marcas.get("service") == "parking_aisle"
    largura = CORREDOR[mao_unica] if e_corredor else unica if mao_unica else dupla
    if tipo == "avenida" and faixas:
        largura = faixas * FAIXA + 0.9
    return Via(tipo, float(numero_da_marca(marcas.get("width", "")) or largura), max(1, faixas), mao_unica, pontos, km * 1000, lado, marcas, e_corredor)


def tipo_da_area(marcas):
    for chave, tipos in AREAS:
        if marcas.get(chave) in tipos and (chave != "highway" or marcas.get("area") == "yes"):
            return tipos[marcas[chave]]
    return None


def nivel(marcas):
    """Abaixo de zero passa por baixo da terra; acima de zero, por cima dela."""
    if marcas.get("tunnel", "no") != "no":
        return -1
    if marcas.get("bridge", "no") != "no":
        return 1
    return int(numero_da_marca(marcas.get("layer", "0")) or 0)


MUROS = {"wall": "muro", "fence": "escura", "hedge": "cerca", "retaining_wall": "muro"}
COM_LETREIRO = ("restaurant", "fast_food", "cafe", "bar", "pub", "bank", "pharmacy", "clinic", "dentist", "school", "college", "language_school", "cinema", "veterinary", "ice_cream")
NOMES_DE_PONTO = {("amenity", "fuel"): "postos", ("natural", "tree"): "arvores", ("barrier", "lift_gate"): "cancelas", ("man_made", "mast"): "postes", ("highway", "bus_stop"): "paradas"}


def le_a_parte(avenida, numero, de, ate):
    trecho = Parte(de, ate, pontos={**{nome: [] for nome in NOMES_DE_PONTO.values()}, "lojas": []})
    for coisa in le_o_mapa(numero):
        marcas = coisa["marcas"]
        if coisa["tipo"] == "node":
            guarda_o_ponto(avenida, coisa, trecho)
            continue
        if "building" in marcas and marcas["building"] not in ("no", "ruins"):
            trecho.predios += os_contornos(avenida, coisa, trecho)
        elif marcas.get("barrier") in MUROS and "desenho" in coisa and len(coisa["desenho"]) > 1 and nivel(marcas) == 0:
            trecho.muros.append((MUROS[marcas["barrier"]], avenida.do_mapa(coisa["desenho"])))
        elif marcas.get("highway") in VIAS and marcas.get("area") != "yes" and "desenho" in coisa and len(coisa["desenho"]) > 1:
            trecho.vias.append(monta_a_via(avenida, coisa))
        elif marcas.get("natural") == "tree_row" and "desenho" in coisa:
            trecho.pontos["arvores"] += [(x, y, marcas) for x, y in reparte_a_linha(avenida.do_mapa(coisa["desenho"]), 9.0)]
        elif tipo_da_area(marcas):
            trecho.areas += as_areas(avenida, coisa, trecho)
    trecho.vias = [via for via in trecho.vias if ((via.s > de - MARGEM) & (via.s < ate + MARGEM)).any()]
    return trecho


def guarda_o_ponto(avenida, coisa, trecho):
    marcas = coisa["marcas"]
    if "name" in marcas and ("shop" in marcas or "office" in marcas or marcas.get("amenity") in COM_LETREIRO):
        x, y = avenida.do_mapa(coisa["desenho"])[0]
        trecho.pontos["lojas"].append((x, y, marcas))
    for (chave, valor), nome in NOMES_DE_PONTO.items():
        if coisa["marcas"].get(chave) == valor:
            x, y = avenida.do_mapa(coisa["desenho"])[0]
            trecho.pontos[nome].append((x, y, coisa["marcas"]))


def os_contornos(avenida, coisa, trecho):
    achados = []
    for numero, linha in enumerate(linhas_de(coisa)):
        if len(linha) < 4:
            continue
        contorno = sem_canto_inutil(avenida.do_mapa(linha[:-1]))
        _, km, lado = lugar_na_avenida(avenida, contorno.mean(axis=0)[None, :])
        nome = f"{coisa['tipo'][0]}{coisa['id']}" + (f"-{numero}" if "membros" in coisa else "")
        if len(contorno) >= 3 and trecho.de - MARGEM < km[0] * 1000 < trecho.ate + MARGEM and abs(lado[0]) < LADO_ATE:
            achados.append((nome, contorno, float(km[0]), float(lado[0]), coisa["marcas"]))
    return achados


def as_areas(avenida, coisa, trecho):
    tipo = tipo_da_area(coisa["marcas"])
    aneis = [avenida.do_mapa(linha[:-1]) for linha in linhas_de(coisa) if len(linha) > 3 and linha[0] == linha[-1]]
    aparados = [apara(avenida, anel, trecho.de - MARGEM, trecho.ate + MARGEM) for anel in aneis]
    return [Area(tipo, anel, coisa["marcas"]) for anel in aparados if len(anel) > 2 and area_de(anel) > 6]


def apara(avenida, anel, de, ate):
    """Corta o que passa de LADO_ATE da avenida (dali pra fora o chão é o relevo, que não é plano) e do pedaço pedido."""
    limites = ((0, -1, -de), (0, 1, ate), (1, -1, LADO_ATE), (1, 1, LADO_ATE))      # (metros ou lado, sinal, até onde)
    for qual, sinal, limite in limites:
        if len(anel) < 3:
            break
        _, km, lado = lugar_na_avenida(avenida, anel)
        sobra = sinal * (lado if qual else km * 1000) - limite
        novo = []
        for i in range(len(anel)):
            k = (i + 1) % len(anel)
            if sobra[i] <= 0:
                novo.append(anel[i])
            if (sobra[i] <= 0) != (sobra[k] <= 0):
                novo.append(anel[i] + (anel[k] - anel[i]) * (sobra[i] / (sobra[i] - sobra[k])))
        anel = np.array(novo)
    return anel

