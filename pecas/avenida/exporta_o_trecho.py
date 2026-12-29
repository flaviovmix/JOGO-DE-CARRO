"""Grava o trecho do BarraShopping com o detalhe todo pro jogo da web, em web/dados/avenida:

  trecho.json      por pedaço de 240 m da avenida: as vias com a mão e a largura, as áreas do chão, as vagas, as
                   guias, as grades, as cancelas, as plantas, os postes e o contorno dos prédios montados à mão
  trecho.png       o tipo de chão de metro em metro: cada tom de cinza é um tipo (é por ele que a roda sabe onde está)

Quem chama é o exporta_pra_web.py, com a avenida já aplainada. Medidas em decímetros, nos eixos dos outros arquivos.
Só usa numpy e Pillow.
"""
import json
import math

import numpy as np
from PIL import Image, ImageDraw

from aplaina_o_trecho import SEM_LATERAL, VAO_COM_LATERAL, VAOS
from le_o_trecho import ATE, DE, LADO_ATE, le_o_trecho, nivel
from predios_da_avenida import bordas_da_rua, lugar_na_avenida
from rotas_do_trecho import rotas
from vagas_do_trecho import LARGURA_DA_VAGA, acha_as_vagas

TIPOS_DO_CHAO = ("nada", "asfalto", "calcada", "grama", "predio", "agua")
TOM = 40
FOLGA_DA_CALCADA = 0.4              # m
FRENTE_DE_RUA = 215.0               # m do meio da pista: prédio de moradia mais longe que isso não é montado à mão
NAO_E_DA_FRENTE = ("residential", "apartments", "house", "dormitory", "school", "university")
TETO_SOLTO = ("roof", "carport")
FORA_DO_JOGO = ("w430893901", "w259239729", "w465468631", "w430893882", "w430893908", "w430893904",
                "r1965132-0")       # o terreno vazio, as estações do BRT e o Barra Garden, que o mapa tem duas vezes
A_CADA_ARVORE_DE_PATIO = 14.0       # m
ENTRE_POSTES_DE_PATIO = 33.0        # m
LONGE_DA_ZEBRA = 2.4                # m: na faixa de pedestre a guia é rebaixada
METROS_DO_PEDACO = 240              # os mesmos pedaços que o jogo monta e desmonta
PLANTA = {"copa": 0, "palmeira": 1, "moita": 2, "mata": 3}

# As grades da frente, olhando o Street View: (m de, m até, d em m do meio da pista, tipo)
GRADES = (
    (15268, 15492, -62.7, "verde"), (15930, 16168, -62.0, "mata"), (16214, 16392, -62.0, "mata"), (16140, 16190, 31.5, "branca"), (17075, 17268, -91.0, "escura"),
    (17080, 17192, 45.0, "verde"), (17462, 17838, -87.5, "verde"), (18050, 18166, -66.5, "cinza"), (18356, 18446, -66.0, "tapume"),
    (18716, 18990, 33.0, "branca"), (18706, 18900, -64.0, "verde"), (18996, 19090, -66.0, "branca"),
)
PAINEL = 2.6                        # m
# As fileiras de palmeira da frente: (m de, m até, d em m, de quantos em quantos m)
PALMEIRAS = (
    (17464, 17838, -90.0, 11.0), (17858, 17905, -74.0, 9.0), (18050, 18166, -69.0, 14.0), (17078, 17192, 47.0, 9.0), (18222, 18262, -72.0, 7.0),
    (18716, 18990, 36.0, 21.0), (18996, 19086, -68.0, 18.0), (16176, 16212, -57.0, 9.0),
)


def dm(pontos):
    return np.round(np.asarray(pontos, dtype=np.float64).reshape(-1) * 10).astype(int).tolist()


class Lugares:
    """A avenida com as beiras dela: diz se um ponto cai na calçada, na pista ou fora."""

    def __init__(self, avenida, perfil):
        self.avenida, self.bordas = avenida, bordas_da_rua(perfil)
        self.dentro = np.column_stack((perfil.tiras[0].direita, perfil.tiras[-1].esquerda))
        self.tiras = perfil.tiras

    def de(self, pontos):
        linhas, km, lado = lugar_na_avenida(self.avenida, np.asarray(pontos))
        return linhas, km * 1000, lado

    def no_mundo(self, s, d):
        linha = min(len(self.avenida.pista.metros) - 1, int(round(s / 2)))
        return self.avenida.pista.meio[linha, :2] + self.avenida.pista.pro_lado[linha] * d

    def faixa_da_avenida(self, folga=0.0):
        """O contorno da avenida inteira no trecho, de calçada a calçada."""
        linhas = range(int(DE / 2), int(ATE / 2), 5)
        de_um_lado = [self.no_mundo(i * 2, self.bordas[i, 0] - folga) for i in linhas]
        do_outro = [self.no_mundo(i * 2, self.bordas[i, 1] + folga) for i in linhas]
        return np.array(de_um_lado + do_outro[::-1])


def no_vao(s):
    return np.any([(s > de - 6) & (s < ate + 6) for de, ate in VAOS], axis=0)


def pedacos_de_via(lugares, via):
    """Os pedaços da via que aparecem no chão do trecho: fora da avenida, em cima da calçada dela ou embaixo do viaduto."""
    linhas, s, d = lugares.de(via.pontos)
    beira_de_dentro = lugares.dentro[linhas]
    fora = (d < beira_de_dentro[:, 0] + FOLGA_DA_CALCADA) | (d > beira_de_dentro[:, 1] - FOLGA_DA_CALCADA)
    por_baixo = no_vao(s) & ((via.marcas["highway"].startswith("motorway") or via.tipo == "brt" or "Senna" in via.marcas.get("name", "") or via.tipo == "servico"))
    vale = (fora | por_baixo) & (np.abs(d) < LADO_ATE) & (s > DE) & (s < ATE)
    mudancas = np.flatnonzero(np.diff(np.concatenate(([0], vale.astype(int), [0]))))
    return [(max(0, de - 1) if (np.abs(d[de]) < LADO_ATE - 20) else de, min(len(vale), ate + 1)) for de, ate in zip(mudancas[::2], mudancas[1::2]) if ate - de >= 2]


def as_vias(lugares, trecho):
    achadas = []
    for via in trecho.vias:
        if nivel(via.marcas) != 0 or via.marcas.get("footway") == "crossing" and abs(via.d).min() < 75:
            continue
        for de, ate in pedacos_de_via(lugares, via):
            achadas.append((via, encosta_na_pista(lugares, via.pontos[de:ate])))
    return achadas


def encosta_na_pista(lugares, pontos):
    """A ponta que entraria na pista da avenida para na beira de dentro da calçada."""
    pontos = pontos.copy()
    for ponta, vizinho in ((0, 1), (-1, -2)):
        linhas, s, d = lugares.de(pontos[[ponta, vizinho]])
        for coluna, sinal in ((0, 1), (1, -1)):
            limite = lugares.dentro[linhas[0], coluna] + sinal * FOLGA_DA_CALCADA
            entrou, vinha_de_fora = sinal * (d[0] - limite) > 0, sinal * (d[1] - limite) < 0
            if entrou and vinha_de_fora and not no_vao(s[:1]).any():
                fracao = (limite - d[1]) / (d[0] - d[1])
                pontos[ponta] = pontos[vizinho] + (pontos[ponta] - pontos[vizinho]) * fracao
    return pontos


# O posto do meio da avenida: ali o canteiro inteiro é asfalto. (m de, m até, d do meio, largura)
PATIO_NO_CANTEIRO = ((15716, 15838, 10.0, 15.0),)


def as_agulhas(lugares, trecho):
    """As pistinhas que ligam a central à lateral por cima do canteiro, em metros do percurso e de lado."""
    agulhas = [{"l": round(largura * 10), "p": dm([(de, d), (ate, d)])} for de, ate, d, largura in PATIO_NO_CANTEIRO]
    for via in trecho.vias:
        if not via.marcas["highway"].endswith("_link") or nivel(via.marcas) != 0:
            continue
        linhas, s, d = lugares.de(via.pontos)
        na_avenida = (d > lugares.dentro[linhas, 0]) & (d < lugares.dentro[linhas, 1]) & (s > DE) & (s < ATE)
        if na_avenida.sum() < 3 or np.ptp(s[na_avenida]) < 2.0 * np.ptp(d[na_avenida]):
            continue
        s, d = s[na_avenida], d[na_avenida]
        ordem = np.argsort(s)
        agulhas.append({"l": round(min(via.largura, 7.7) * 10), "p": dm(np.column_stack((s[ordem], d[ordem])))})
    return agulhas


class MapaDoChao:
    """O tipo de chão, de metro em metro."""

    def __init__(self, lugares):
        cantos = lugares.faixa_da_avenida(LADO_ATE + 10)
        self.origem = np.floor(cantos.min(axis=0))
        colunas, linhas = np.ceil(cantos.max(axis=0) - self.origem).astype(int)
        self.imagem = Image.new("L", (int(colunas), int(linhas)), 0)
        self.lapis = ImageDraw.Draw(self.imagem)
        self.valores = self.zebras = None

    def pronto(self):
        self.valores = np.asarray(self.imagem)
        return self

    def pinta(self, contorno, tipo):
        self.lapis.polygon([tuple(p) for p in np.asarray(contorno) - self.origem], fill=TIPOS_DO_CHAO.index(tipo) * TOM)

    def pinta_linha(self, pontos, largura, tipo):
        self.lapis.line([tuple(p) for p in np.asarray(pontos) - self.origem], fill=TIPOS_DO_CHAO.index(tipo) * TOM, width=max(1, round(largura)), joint="curve")

    def le(self, pontos):
        valores = self.valores
        colunas, linhas = np.floor(np.asarray(pontos) - self.origem).astype(int).T
        return valores[linhas.clip(0, valores.shape[0] - 1), colunas.clip(0, valores.shape[1] - 1)] // TOM


CHAO_DA_AREA = {"grama": "grama", "mata": "grama", "jardim": "grama", "lote": "calcada", "patio": "asfalto", "terminal": "asfalto", "praca": "calcada",
                "quadra": "calcada", "areia": "grama", "piscina": "agua", "lago": "agua"}
ORDEM = ("lote", "terminal", "patio", "grama", "mata", "jardim", "areia", "praca", "quadra", "lago", "piscina")
LARGA_DEMAIS = 6000.0               # m²: "lote" comercial maior que isso é o bairro inteiro, não um pátio


def areas_em_ordem(trecho):
    return sorted((area for area in trecho.areas if area.tipo in ORDEM), key=lambda area: ORDEM.index(area.tipo))


def desenha_o_chao(lugares, areas, vias, predios):
    mapa = MapaDoChao(lugares)
    for area in areas:
        mapa.pinta(area.contorno, CHAO_DA_AREA[area.tipo])
    for via, pontos in sorted(vias, key=lambda par: par[0].tipo != "calcada"):
        mapa.pinta_linha(pontos, via.largura, "calcada" if via.tipo in ("calcada", "ciclovia") else "asfalto")
    for _, contorno, _, _, marcas in predios:
        if marcas["building"] not in TETO_SOLTO:
            mapa.pinta(contorno, "predio")
    return mapa.pronto()


def as_guias(lugares, mapa, areas, vias):
    """O meio-fio: na beira de toda grama que encosta em asfalto e na beira das ruas. Onde outra via entra, ele abre."""
    guias, mapa.zebras = [], np.vstack([pontos for via, pontos in vias if nome_da_via(via) == "zebra"])
    for area in areas:
        if area.tipo in ("grama", "jardim", "praca") and len(area.contorno) > 2:
            guias += guias_da_linha(lugares, mapa, np.vstack((area.contorno, area.contorno[:1])), 1.6, ("asfalto",))
    for via, pontos in vias:
        if via.tipo in ("avenida", "rua") or via.tipo == "servico" and not via.e_corredor:
            for sinal in (-1, 1):
                guias += guias_da_linha(lugares, mapa, ao_lado(pontos, sinal * (via.largura / 2 + 0.1)), 1.3, ("nada", "grama", "calcada", "predio"), sinal)
    return guias


def ao_lado(pontos, quanto):
    frente = np.gradient(pontos, axis=0)
    frente /= np.maximum(np.linalg.norm(frente, axis=1, keepdims=True), 1e-6)
    return pontos + np.column_stack((-frente[:, 1], frente[:, 0])) * quanto


def guias_da_linha(lugares, mapa, linha, longe, encostam, so_deste_lado=0):
    """Os pedaços da linha que têm, a `longe` metros, um dos chãos pedidos (de um lado, ou de qualquer um)."""
    pontos = [linha[0]]
    for a, b in zip(linha, linha[1:]):
        quantos = max(1, int(np.linalg.norm(b - a) // 3.0))
        pontos += [a + (b - a) * i / quantos for i in range(1, quantos + 1)]
    pontos = np.array(pontos)
    if len(pontos) < 3:
        return []
    procurados = [TIPOS_DO_CHAO.index(tipo) for tipo in encostam]
    serve = np.zeros(len(pontos), dtype=bool)
    for sinal in (so_deste_lado,) if so_deste_lado else (-1, 1):
        serve |= np.isin(mapa.le(ao_lado(pontos, sinal * longe)), procurados)
    serve &= np.array([np.hypot(*(mapa.zebras - ponto).T).min() > LONGE_DA_ZEBRA for ponto in pontos])
    linhas, _, d = lugares.de(pontos)
    serve &= (d < lugares.bordas[linhas, 0] - 0.3) | (d > lugares.bordas[linhas, 1] + 0.3)
    mudancas = np.flatnonzero(np.diff(np.concatenate(([0], serve.astype(int), [0]))))
    return [so_as_quinas(pontos[de:ate]) for de, ate in zip(mudancas[::2], mudancas[1::2]) if ate - de >= 2]


def so_as_quinas(pontos):
    """Tira os pontos do meio das retas."""
    ficam = [pontos[0]]
    for antes, ponto, depois in zip(pontos, pontos[1:], pontos[2:]):
        a, b = ponto - ficam[-1], depois - ponto
        if abs(a[0] * b[1] - a[1] * b[0]) > 0.02 * np.linalg.norm(a) * np.linalg.norm(b):
            ficam.append(ponto)
    return np.array(ficam + [pontos[-1]])


def as_grades(lugares, mapa):
    grades = []
    for de, ate, d, tipo in GRADES:
        metros = np.arange(de, ate, PAINEL)
        pontos = np.array([lugares.no_mundo(s, d) for s in metros])
        livre = np.isin(mapa.le(pontos), [TIPOS_DO_CHAO.index(chao) for chao in ("nada", "grama", "calcada")])
        mudancas = np.flatnonzero(np.diff(np.concatenate(([0], livre.astype(int), [0]))))
        grades += [{"t": tipo, "p": dm(pontos[a:b])} for a, b in zip(mudancas[::2], mudancas[1::2]) if b - a >= 2]
    return grades


def as_cancelas(lugares, trecho, vias):
    """Cada cancela com o rumo da rua em que ela está."""
    cancelas = []
    for x, y, _ in trecho.pontos["cancelas"]:
        ponto = np.array((x, y))
        _, s, d = lugares.de(ponto[None, :])
        if not (DE < s[0] < ATE and abs(d[0]) < LADO_ATE):
            continue
        perto = [(*mais_perto(pontos, ponto), via, pontos) for via, pontos in vias if via.tipo not in ("calcada", "ciclovia")]
        longe, i, via, pontos = min(perto, key=lambda achado: achado[0])
        if longe > 8:
            continue
        a, b = pontos[max(0, i - 1)], pontos[min(len(pontos) - 1, i + 1)]
        cancelas.append([*dm(ponto), round(math.degrees(math.atan2(b[0] - a[0], -(b[1] - a[1])))), round(via.largura * 10), int(via.mao_unica)])
    return cancelas


def mais_perto(pontos, ponto):
    longes = np.hypot(*(pontos - ponto).T)
    return float(longes.min()), int(longes.argmin())


def as_plantas(lugares, mapa, trecho, fileiras):
    sorteio = np.random.default_rng(20261229)
    plantas = []
    for x, y, marcas in trecho.pontos["arvores"]:
        plantas.append((x, y, "palmeira" if "palm" in str(marcas).lower() else "copa", 0.85))
    for de, ate, d, a_cada in PALMEIRAS:
        plantas += [(*lugares.no_mundo(s, d + sorteio.uniform(-0.6, 0.6)), "palmeira", 1.0) for s in np.arange(de, ate, a_cada)]
    for centro, direcao, frente, quantas, fundura in fileiras:
        comprimento = quantas * LARGURA_DA_VAGA
        for k in range(int(comprimento // A_CADA_ARVORE_DE_PATIO)):
            fim_da_vaga = centro + direcao * ((k + 0.6) * A_CADA_ARVORE_DE_PATIO - LARGURA_DA_VAGA / 2) + frente * (fundura / 2 + 0.1)
            if sorteio.random() < 0.6:
                plantas.append((*fim_da_vaga, "palmeira" if sorteio.random() < 0.3 else "copa", 0.55))
    pontos = np.array([planta[:2] for planta in plantas])
    linhas, s, d = lugares.de(pontos)
    fora_da_avenida = (d < lugares.bordas[linhas, 0] - 0.5) | (d > lugares.bordas[linhas, 1] + 0.5)
    solto = np.array([planta[3] >= 0.8 for planta in plantas])      # a do pátio nasce na ponta da vaga; as outras, só fora do asfalto
    fora_da_avenida &= ~solto | (mapa.le(pontos) != TIPOS_DO_CHAO.index("asfalto"))
    # Ao lado do viaduto a copa entraria por cima da mureta.
    no_alto = lugares.avenida.pista.meio[linhas, 2] - lugares.avenida.chao[linhas] > 1.5
    fora_da_avenida &= ~no_alto | (d < lugares.bordas[linhas, 0] - 6.5) | (d > lugares.bordas[linhas, 1] + 6.5)
    serve = fora_da_avenida & (s > DE) & (s < ATE) & (np.abs(d) < LADO_ATE) & ~np.isin(mapa.le(pontos), [TIPOS_DO_CHAO.index("predio"), TIPOS_DO_CHAO.index("agua")])
    return [[*dm(plantas[i][:2]), PLANTA[plantas[i][2]], round(plantas[i][3] * 100)] for i in np.flatnonzero(serve)]


def postes_de_patio(fileiras):
    """Um poste alto na ponta das fileiras de vaga, sem dois perto demais: é o que se vê em todo pátio da Barra."""
    escolhidos = []
    for centro, direcao, frente, quantas, fundura in sorted(fileiras, key=lambda fileira: -fileira[3]):
        ponta = centro - direcao * (LARGURA_DA_VAGA / 2 + 0.5) + frente * (fundura / 2)
        if quantas >= 6 and all(np.hypot(*(ponta - outro)) > ENTRE_POSTES_DE_PATIO for outro in escolhidos):
            escolhidos.append(ponta)
    return escolhidos


def postes_do_terminal(trecho, vias):
    """Nos pátios de ônibus da Alvorada: de 36 em 36 m, fora das pistas e dos telhados."""
    das_vias = np.vstack([pontos for _, pontos in vias])
    telhados = [contorno for _, contorno, _, _, _ in trecho.predios]
    escolhidos = []
    for area in (area for area in trecho.areas if area.tipo == "terminal"):
        (x0, y0), (x1, y1) = area.contorno.min(axis=0), area.contorno.max(axis=0)
        for ponto in (np.array((x, y)) for x in np.arange(x0 + 12, x1, 36) for y in np.arange(y0 + 10, y1, 30)):
            livre = np.hypot(*(das_vias - ponto).T).min() > 5.5 and not any(esta_dentro(ponto, telhado) for telhado in telhados)
            if livre and esta_dentro(ponto, area.contorno):
                escolhidos.append(ponto)
    return escolhidos


def esta_dentro(ponto, contorno):
    """O ponto cai dentro do contorno (conta as paredes que ele cruza andando pra um lado)?"""
    a, b = contorno, np.roll(contorno, -1, axis=0)
    cruza = (a[:, 1] > ponto[1]) != (b[:, 1] > ponto[1])
    altura = np.where(cruza, b[:, 1] - a[:, 1], 1.0)
    onde = (b[:, 0] - a[:, 0]) * (ponto[1] - a[:, 1]) / altura + a[:, 0]
    return bool((cruza & (ponto[0] < onde)).sum() % 2)


def os_postes(lugares, trecho, fileiras, vias):
    pontos = np.array([ponto[:2] for ponto in trecho.pontos["postes"]] + postes_de_patio(fileiras) + postes_do_terminal(trecho, vias))
    linhas, s, d = lugares.de(pontos)
    fora = ((d < lugares.bordas[linhas, 0]) | (d > lugares.bordas[linhas, 1])) & (s > DE) & (s < ATE) & (np.abs(d) < LADO_ATE)
    return dm(pontos[fora])


def e_montado_a_mao(predio):
    nome, contorno, _, lado, marcas = predio
    if nome in FORA_DO_JOGO:
        return False
    if marcas["building"] in TETO_SOLTO or "name" in marcas or "BarraShopping" in str(marcas):
        return True
    e_torre = marcas["building"] == "yes" and "building:levels" in marcas        # os condomínios de 7, 10 e 20 andares
    return marcas["building"] not in NAO_E_DA_FRENTE and not e_torre and abs(lado) < FRENTE_DE_RUA


def os_predios(trecho):
    """O contorno e as marcas de quem o jogo monta à mão; os outros continuam no predios.json."""
    achados = []
    for nome, contorno, km, lado, marcas in filter(e_montado_a_mao, trecho.predios):
        curto = {"i": nome, "c": dm(contorno), "k": round(km, 3), "d": round(lado, 1), "t": marcas["building"]}
        for chave, letra in (("name", "n"), ("building:levels", "v"), ("height", "a"), ("shop", "s"), ("amenity", "s")):
            if chave in marcas:
                curto[letra] = marcas[chave]
        achados.append(curto)
    return achados


def as_passarelas(lugares, trecho):
    """As passarelas que não atravessam a avenida (essas já estão no coisas.json): as do shopping e as do terminal."""
    achadas = []
    for via in trecho.vias:
        if nivel(via.marcas) <= 0 or via.marcas["highway"] not in ("footway", "steps", "pedestrian"):
            continue
        _, s, d = lugares.de(via.pontos)
        if DE < s.mean() < ATE and np.abs(d).max() < LADO_ATE:
            achadas.append({"p": dm(so_as_quinas(via.pontos) if len(via.pontos) > 2 else via.pontos), "e": int(via.marcas["highway"] == "steps")})
    return achadas


def nome_da_via(via):
    if via.marcas.get("footway") == "crossing":
        return "zebra"
    return "corredor" if via.e_corredor else via.tipo


def reparte_por_pedaco(lugares, listas):
    """{ número do pedaço: { nome: [coisas] } }. Cada coisa vem com o ponto que diz de que pedaço ela é."""
    pedacos = {}
    for nome, pares in listas.items():
        if not pares:
            continue
        _, s, _ = lugares.de(np.array([ponto for ponto, _ in pares]))
        for metros, (_, coisa) in zip(s, pares):
            pedacos.setdefault(int(metros // METROS_DO_PEDACO), {}).setdefault(nome, []).append(coisa)
    return pedacos


def graus(direcao):
    """O rumo em graus: 0 é o norte, 90 o leste."""
    return round(math.degrees(math.atan2(direcao[0], -direcao[1])))


def onde_fica(coisa):
    """O ponto que representa a coisa: o meio do desenho dela; na lista curta, o começo."""
    if isinstance(coisa, dict):
        return no_meio(coisa.get("p") or coisa["c"])
    return no_meio(coisa[:2])


def no_meio(decimetros):
    return np.asarray(decimetros, dtype=np.float64).reshape(-1, 2).mean(axis=0) / 10


def resumo(numero_de):
    print("trecho do shopping: " + ", ".join(f"{quantos} {nome}" for nome, quantos in numero_de.items()))


def exporta(avenida, perfil, pasta, grava):
    """Grava os dois arquivos e devolve os contornos dos prédios que saem do predios.json."""
    trecho, lugares = le_o_trecho(avenida), Lugares(avenida, perfil)
    trecho.predios = [predio for predio in trecho.predios if predio[0] != "w430893901"]
    vias, areas = as_vias(lugares, trecho), areas_em_ordem(trecho)
    mapa = desenha_o_chao(lugares, areas, vias, trecho.predios)
    fileiras = acha_as_vagas(trecho, [lugares.faixa_da_avenida(0.5)])
    guias, predios = as_guias(lugares, mapa, areas, vias), os_predios(trecho)
    listas = {
        "vias": [{"t": nome_da_via(via), "l": round(via.largura * 10), "f": via.faixas, "m": int(via.mao_unica), "p": dm(pontos)} for via, pontos in vias],
        "areas": [{"t": area.tipo, "p": dm(area.contorno)} for area in areas],
        "vagas": [[*dm(centro), graus(frente), graus(direcao), quantas, round(fundura * 10)] for centro, direcao, frente, quantas, fundura in fileiras],
        "guias": [dm(guia) for guia in guias], "grades": as_grades(lugares, mapa), "cancelas": as_cancelas(lugares, trecho, vias),
        "plantas": as_plantas(lugares, mapa, trecho, fileiras), "postes": np.reshape(os_postes(lugares, trecho, fileiras, vias), (-1, 2)).tolist(), "passarelas": as_passarelas(lugares, trecho), "predios": predios,
    }
    agulhas, caminhos = as_agulhas(lugares, trecho), rotas(vias)
    pedacos = reparte_por_pedaco(lugares, {nome: [(onde_fica(coisa), coisa) for coisa in lista] for nome, lista in listas.items()})
    grava("trecho.json", {
        "de": DE, "ate": ATE, "ladoAte": LADO_ATE, "vaos": VAOS, "vaoComLateral": VAO_COM_LATERAL, "pontas": [SEM_LATERAL[0][0], SEM_LATERAL[1][1]], "agulhas": agulhas,
        "rotas": [{"p": dm(so_as_quinas(pontos)), "l": round(largura * 10), "f": faixas} for pontos, largura, faixas in caminhos],
         "pedacos": pedacos,
        "chao": {"x0": float(mapa.origem[0]), "z0": float(mapa.origem[1]), "tom": TOM, "tipos": TIPOS_DO_CHAO},
    })
    mapa.imagem.save(pasta / "trecho.png", optimize=True)
    resumo({**{nome: len(lista) for nome, lista in listas.items()}, "vagas": sum(f[3] for f in fileiras), "agulhas": len(agulhas), "caminhos de carro": len(caminhos)})
    return [contorno for nome, contorno, *_ in trecho.predios if nome in {predio["i"] for predio in predios} | set(FORA_DO_JOGO)]
