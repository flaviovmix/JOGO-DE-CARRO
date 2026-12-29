"""O que é rente ao chão em volta da avenida: as vias, as agulhas, as áreas, o meio-fio e o mapa do tipo de chão, de metro em
metro (é por ele que a roda sabe onde está).

Só usa numpy e Pillow.
"""
import numpy as np
from PIL import Image, ImageDraw

from aplaina_a_planicie import ATE, DE, VAOS
from le_o_detalhe import LADO_ATE, MARGEM, nivel
from predios_da_avenida import bordas_da_rua, lugar_na_avenida
from tabelas_do_detalhe import PATIO_NO_CANTEIRO

TIPOS_DO_CHAO = ("nada", "asfalto", "calcada", "grama", "predio", "agua")
TOM = 40
FOLGA_DA_CALCADA = 0.4              # m
CALCADA_DA_RUA = 1.7                # m de cada lado das ruas de bairro
LONGE_DA_ZEBRA = 2.4                # m: na faixa de pedestre a guia é rebaixada
TETO_SOLTO = ("roof", "carport")

CHAO_DA_AREA = {"recuo": "calcada", "grama": "grama", "mata": "grama", "jardim": "grama", "lote": "calcada", "patio": "asfalto", "terminal": "asfalto", "praca": "calcada",
                "quadra": "calcada", "areia": "grama", "piscina": "agua", "lago": "agua"}
ORDEM = ("lote", "recuo", "terminal", "patio", "grama", "mata", "jardim", "areia", "praca", "quadra", "lago", "piscina")


def dm(pontos):
    return np.round(np.asarray(pontos, dtype=np.float64).reshape(-1) * 10).astype(int).tolist()


class Lugares:
    """A avenida com as beiras dela: diz se um ponto cai na calçada, na pista ou fora."""

    def __init__(self, avenida, perfil):
        self.avenida, self.bordas = avenida, bordas_da_rua(perfil)
        self.dentro = np.column_stack((perfil.tiras[0].direita, perfil.tiras[-1].esquerda))

    def de(self, pontos):
        linhas, km, lado = lugar_na_avenida(self.avenida, np.asarray(pontos))
        return linhas, km * 1000, lado

    def no_mundo(self, s, d):
        linha = min(len(self.avenida.pista.metros) - 1, int(round(s / 2)))
        return self.avenida.pista.meio[linha, :2] + self.avenida.pista.pro_lado[linha] * d

    def faixa_da_avenida(self, de, ate, folga=0.0):
        """O contorno da avenida entre dois metros, de calçada a calçada."""
        linhas = range(int(de / 2), int(ate / 2), 5)
        de_um_lado = [self.no_mundo(i * 2, self.bordas[i, 0] - folga) for i in linhas]
        do_outro = [self.no_mundo(i * 2, self.bordas[i, 1] + folga) for i in linhas]
        return np.array(de_um_lado + do_outro[::-1])

    def fora_da_avenida(self, pontos, folga=0.5):
        linhas, _, d = self.de(pontos)
        return (d < self.bordas[linhas, 0] - folga) | (d > self.bordas[linhas, 1] + folga)


# --- vias ---------------------------------------------------------------------------------------------------------

def no_vao(s):
    return np.any([(s > de - 6) & (s < ate + 6) for de, ate in VAOS], axis=0)


def passa_por_baixo(via):
    return via.marcas["highway"].startswith("motorway") or via.tipo in ("brt", "servico") or "Senna" in via.marcas.get("name", "")


def pedacos_de_via(lugares, via):
    """Os pedaços da via que aparecem no chão: fora da avenida, em cima da calçada dela ou embaixo do viaduto."""
    linhas, s, d = lugares.de(via.pontos)
    beira_de_dentro = lugares.dentro[linhas]
    fora = (d < beira_de_dentro[:, 0] + FOLGA_DA_CALCADA) | (d > beira_de_dentro[:, 1] - FOLGA_DA_CALCADA)
    vale = (fora | no_vao(s) & passa_por_baixo(via)) & (np.abs(d) < LADO_ATE) & (s > DE) & (s < ATE)
    return [(max(0, de - 1) if np.abs(d[de]) < LADO_ATE - 20 else de, min(len(vale), ate + 1)) for de, ate in seguidos(vale) if ate - de >= 2]


def seguidos(vale):
    """[(de, até)] de cada fila de verdadeiros."""
    mudancas = np.flatnonzero(np.diff(np.concatenate(([0], np.asarray(vale).astype(int), [0]))))
    return list(zip(mudancas[::2], mudancas[1::2]))


def as_vias(lugares, parte):
    achadas = []
    for via in parte.vias:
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


def nome_da_via(via):
    if via.marcas.get("footway") == "crossing":
        return "zebra"
    return "corredor" if via.e_corredor else via.tipo


def as_agulhas(lugares, parte):
    """As pistinhas que ligam a central à lateral por cima do canteiro, em metros do percurso e de lado."""
    agulhas = [{"l": round(largura * 10), "p": dm([(de, d), (ate, d)])} for de, ate, d, largura in PATIO_NO_CANTEIRO if parte.de <= de < parte.ate]
    for via in parte.vias:
        if not via.marcas["highway"].endswith("_link") or nivel(via.marcas) != 0:
            continue
        linhas, s, d = lugares.de(via.pontos)
        na_avenida = (d > lugares.dentro[linhas, 0]) & (d < lugares.dentro[linhas, 1]) & (s > DE) & (s < ATE)
        if na_avenida.sum() < 3 or np.ptp(s[na_avenida]) < 2.0 * np.ptp(d[na_avenida]) or not parte.de <= s[na_avenida].mean() < parte.ate:
            continue
        s, d = s[na_avenida], d[na_avenida]
        ordem = np.argsort(s)
        agulhas.append({"l": round(min(via.largura, 7.7) * 10), "p": dm(np.column_stack((s[ordem], d[ordem])))})
    return agulhas


# --- áreas e o mapa do chão ---------------------------------------------------------------------------------------

def areas_em_ordem(parte):
    return sorted((area for area in parte.areas if area.tipo in ORDEM), key=lambda area: ORDEM.index(area.tipo))


class MapaDoChao:
    """O tipo de chão, de metro em metro, da parte e da margem dela."""

    def __init__(self, lugares, parte):
        cantos = lugares.faixa_da_avenida(max(0, parte.de - MARGEM), parte.ate + MARGEM, LADO_ATE + 10)
        self.origem = np.floor(cantos.min(axis=0))
        colunas, linhas = np.ceil(cantos.max(axis=0) - self.origem).astype(int)
        self.imagem = Image.new("L", (int(colunas), int(linhas)), 0)
        self.lapis = ImageDraw.Draw(self.imagem)
        self.valores = None

    def pronto(self):
        self.valores = np.asarray(self.imagem)
        return self

    def pinta(self, contorno, tipo):
        self.lapis.polygon([tuple(p) for p in np.asarray(contorno) - self.origem], fill=TIPOS_DO_CHAO.index(tipo) * TOM)

    def pinta_linha(self, pontos, largura, tipo):
        self.lapis.line([tuple(p) for p in np.asarray(pontos) - self.origem], fill=TIPOS_DO_CHAO.index(tipo) * TOM, width=max(1, round(largura)), joint="curve")

    def le(self, pontos):
        colunas, linhas = np.floor(np.asarray(pontos) - self.origem).astype(int).T
        return self.valores[linhas.clip(0, self.valores.shape[0] - 1), colunas.clip(0, self.valores.shape[1] - 1)] // TOM

    def tem(self, pontos, *tipos):
        return np.isin(self.le(pontos), [TIPOS_DO_CHAO.index(tipo) for tipo in tipos])


def desenha_o_chao(lugares, parte, areas, vias):
    mapa = MapaDoChao(lugares, parte)
    for area in areas:
        mapa.pinta(area.contorno, CHAO_DA_AREA[area.tipo])
    for via, pontos in vias:
        if via.tipo == "rua":
            mapa.pinta_linha(pontos, via.largura + CALCADA_DA_RUA * 2, "calcada")
    for via, pontos in sorted(vias, key=lambda par: par[0].tipo != "calcada"):
        mapa.pinta_linha(pontos, via.largura, "calcada" if via.tipo in ("calcada", "ciclovia") else "asfalto")
    for _, contorno, _, _, marcas in parte.predios:
        if marcas["building"] not in TETO_SOLTO:
            mapa.pinta(contorno, "predio")
    return mapa.pronto()


# --- meio-fio -----------------------------------------------------------------------------------------------------

def as_guias(lugares, mapa, areas, vias):
    """O meio-fio: na beira de toda grama que encosta em asfalto e na beira das ruas. Onde outra via entra, ele abre."""
    das_zebras = [pontos for via, pontos in vias if nome_da_via(via) == "zebra"]
    zebras = np.vstack(das_zebras) if das_zebras else np.zeros((0, 2))
    linhas = []                     # (linha, a que distância olhar, que chãos pedem guia, de que lado)
    for area in areas:
        if area.tipo in ("grama", "jardim", "praca") and len(area.contorno) > 2:
            linhas.append((np.vstack((area.contorno, area.contorno[:1])), 1.6, ("asfalto",), 0))
    for via, pontos in vias:
        if via.tipo in ("avenida", "rua") or via.tipo == "servico" and not via.e_corredor:
            linhas += [(ao_lado(pontos, sinal * (via.largura / 2 + 0.1)), 1.3, ("nada", "grama", "calcada", "predio"), sinal) for sinal in (-1, 1)]
    return [guia for linha in linhas for guia in guias_da_linha(lugares, mapa, zebras, *linha)]


def ao_lado(pontos, quanto):
    frente = np.gradient(pontos, axis=0)
    frente /= np.maximum(np.linalg.norm(frente, axis=1, keepdims=True), 1e-6)
    return pontos + np.column_stack((-frente[:, 1], frente[:, 0])) * quanto


def em_passos(linha, passo):
    """A linha com pontos no meio das retas, de mais ou menos `passo` em `passo` metros."""
    pontos = [linha[0]]
    for a, b in zip(linha, linha[1:]):
        quantos = max(1, int(np.linalg.norm(b - a) // passo))
        pontos += [a + (b - a) * i / quantos for i in range(1, quantos + 1)]
    return np.array(pontos)


def guias_da_linha(lugares, mapa, zebras, linha, longe, encostam, so_deste_lado):
    """Os pedaços da linha que têm, a `longe` metros, um dos chãos pedidos (de um lado, ou de qualquer um)."""
    pontos = em_passos(linha, 3.0)
    if len(pontos) < 3:
        return []
    serve = np.zeros(len(pontos), dtype=bool)
    for sinal in (so_deste_lado,) if so_deste_lado else (-1, 1):
        serve |= mapa.tem(ao_lado(pontos, sinal * longe), *encostam)
    if len(zebras):
        serve &= np.array([np.hypot(*(zebras - ponto).T).min() > LONGE_DA_ZEBRA for ponto in pontos])
    serve &= lugares.fora_da_avenida(pontos, 0.3)
    return [so_as_quinas(pontos[de:ate]) for de, ate in seguidos(serve) if ate - de >= 2]


def so_as_quinas(pontos):
    """Tira os pontos do meio das retas."""
    ficam = [pontos[0]]
    for ponto, depois in zip(pontos[1:], pontos[2:]):
        a, b = ponto - ficam[-1], depois - ponto
        if abs(a[0] * b[1] - a[1] * b[0]) > 0.02 * np.linalg.norm(a) * np.linalg.norm(b):
            ficam.append(ponto)
    return np.array(ficam + [pontos[-1]])
