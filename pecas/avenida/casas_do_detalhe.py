"""As casas e os prédios baixos das ruas de dentro. O mapa traz as ruas dos condomínios, mas em muitos deles não desenha casa
nenhuma: aqui elas são inventadas, uma atrás da outra dos dois lados da rua, só onde o mapa não diz que há outra coisa.

Só usa numpy e Pillow.
"""
import math

import numpy as np
from PIL import ImageDraw

from aplaina_a_planicie import ATE, DE
from chao_do_detalhe import TIPOS_DO_CHAO, TOM, dm
from le_o_detalhe import LADO_ATE

CALCADA = 1.8                       # m, da beira da rua
RECUO = 3.6                         # m do muro à parede
FOLGA = 1.2                         # m livres em volta
LONGE_DA_AVENIDA = 9.0              # m da calçada dela
ENTRE_CASAS = (1.6, 3.6)            # m
PASSO = 3.0                         # m andados quando não coube
MENOR_RUA = 24.0                    # m
CASA, PREDIO = 0, 1
CHANCE_DE_PREDIO = {-1: 0.0, 1: 0.4}    # do lado do mar as ruas são de prédio baixo; do lado do morro, condomínio de casas


class Livre:
    """O mapa do chão, de metro em metro, que vai enchendo conforme as casas entram."""

    def __init__(self, mapa):
        self.origem, self.imagem = mapa.origem, mapa.imagem.copy()
        self.lapis, self.valores = ImageDraw.Draw(self.imagem), np.asarray(self.imagem).copy()

    def cabe(self, centro, ao_longo, pro_fundo, frente, fundo):
        u, v = np.meshgrid(np.arange(-frente / 2 - FOLGA, frente / 2 + FOLGA + 0.1, 1.0), np.arange(-fundo / 2 - FOLGA, fundo / 2 + FOLGA + 0.1, 1.0))
        pontos = centro + u.reshape(-1, 1) * ao_longo + v.reshape(-1, 1) * pro_fundo - self.origem
        colunas, linhas = np.floor(pontos).astype(int).T
        if colunas.min() < 0 or linhas.min() < 0 or colunas.max() >= self.valores.shape[1] or linhas.max() >= self.valores.shape[0]:
            return False
        return not self.valores[linhas, colunas].any()

    def ocupa(self, contorno):
        self.lapis.polygon([tuple(p) for p in np.asarray(contorno) - self.origem], fill=TIPOS_DO_CHAO.index("predio") * TOM)
        x0, y0 = np.floor(np.min(contorno, axis=0) - self.origem).astype(int)
        x1, y1 = np.ceil(np.max(contorno, axis=0) - self.origem).astype(int) + 1
        self.valores[y0:y1, x0:x1] = np.asarray(self.imagem.crop((x0, y0, x1, y1)))


def as_casas(lugares, mapa, parte, vias):
    """[x, y, rumo da rua em graus, frente, fundo (dm), andares, casa ou prédio] de cada uma, olhando pra rua dela."""
    livre, sorteio, casas = Livre(mapa), np.random.default_rng(20270101 + int(parte.de)), []
    for via, pontos in vias:
        if via.tipo != "rua":
            continue
        for lado in (-1, 1):
            casas += casas_da_rua(lugares, livre, sorteio, pontos, via.largura, lado)
    return casas


def casas_da_rua(lugares, livre, sorteio, pontos, largura, lado):
    passos = np.linalg.norm(np.diff(pontos, axis=0), axis=1)
    andados = np.concatenate(([0.0], np.cumsum(passos)))
    casas, metros = [], sorteio.uniform(3, 8)
    if andados[-1] < MENOR_RUA:
        return casas
    while metros < andados[-1] - 3:
        i = min(len(passos) - 1, int(np.searchsorted(andados, metros, side="right")) - 1)
        ao_longo = (pontos[i + 1] - pontos[i]) / max(passos[i], 1e-6)
        pro_fundo = np.array((-ao_longo[1], ao_longo[0])) * lado
        na_rua = pontos[i] + ao_longo * (metros - andados[i])
        casa = tenta(lugares, livre, sorteio, na_rua, ao_longo, pro_fundo, largura)
        if casa is None:
            metros += PASSO
            continue
        casas.append(casa)
        metros += casa[3] / 10 + sorteio.uniform(*ENTRE_CASAS)
    return casas


def tenta(lugares, livre, sorteio, na_rua, ao_longo, pro_fundo, largura):
    _, s, d = lugares.de(na_rua[None, :])
    tipo = PREDIO if sorteio.random() < CHANCE_DE_PREDIO[int(np.sign(d[0])) or 1] else CASA
    frente, fundo, andares = (sorteio.uniform(15, 21), sorteio.uniform(13, 17), int(sorteio.integers(3, 6))) if tipo == PREDIO else (sorteio.uniform(9, 13), sorteio.uniform(10, 14), 2)
    centro = na_rua + ao_longo * frente / 2 + pro_fundo * (largura / 2 + CALCADA + RECUO + fundo / 2)
    cantos = np.array([centro + ao_longo * a * frente / 2 + pro_fundo * b * fundo / 2 for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    _, s, d = lugares.de(cantos)
    if s.min() < DE or s.max() > ATE or np.abs(d).max() > LADO_ATE - 4 or not lugares.fora_da_avenida(cantos, LONGE_DA_AVENIDA).all():
        return None
    if not livre.cabe(centro, ao_longo, pro_fundo, frente, fundo):
        return None
    livre.ocupa(cantos)
    # A frente olha pra rua: o contrário de pro_fundo.
    olha = round(math.degrees(math.atan2(-pro_fundo[0], pro_fundo[1])))
    return [*dm(centro), olha, round(frente * 10), round(fundo * 10), andares, tipo]
