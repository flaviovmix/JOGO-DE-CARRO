"""A geografia em volta da Avenida das Américas (etapa 4), a partir do que o baixa_a_regiao.py guardou: a altura
do terreno e o tipo de chão de cada pedaço da região, em grades presas ao mundo do Unreal.

  altura   de 20 em 20 m: o relevo largo, sem os prédios da planície (que o relevo conta como morro) e com a
           água cavada abaixo do nível dela
  chao     de 10 em 10 m: o tipo de chão (TIPOS), pelas áreas do OpenStreetMap

Medidas em metros, nos eixos do Unreal (x pro leste, y pro sul), no mesmo lugar da pista (Avenida.do_mapa).

Só usa numpy e Pillow.
"""
import json
import math
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from tracado_da_avenida import DADOS, METROS_POR_GRAU_DE_LATITUDE, METROS_POR_GRAU_DE_LONGITUDE_NO_EQUADOR

ZOOM_DO_RELEVO_LARGO = 13
PASSO_DA_ALTURA = 20.0
PASSO_DO_CHAO = 10.0
# A ordem é a de pintar: quem vem depois ganha onde duas áreas se cruzam.
TIPOS = ("nada", "grama", "restinga", "mangue", "mata", "areia", "pedra", "agua")
LARGURA_DO_RIO = {"river": 15.0, "canal": 12.0}      # m, quando o mapa não diz; córrego e vala ficam de fora

# Os prédios da planície: o relevo é medido por radar e conta prédio e copa como chão. O que é estreito (menos de
# PREDIO_ATE de largura) e está na planície sai; montanha é larga e fica.
PREDIO_ATE = 300.0                  # m
PLANICIE_ATE = 10.0                 # m: abaixo disso, depois de tirar os prédios, é planície pura...
MORRO_A_PARTIR = 25.0               # ...acima disso é morro do relevo, sem tirar nada; no meio, mistura
ALISA_A_PLANICIE = 6                # vezes: a janela quadrada deixava degraus em quadrado na planície
ALISA_O_RELEVO = 1                  # vezes, no fim, no relevo todo
NIVEL_DA_AGUA = 0.3                 # m: o mar e as lagoas
FUNDO_DA_AGUA = -2.5                # m: o chão debaixo da água
MAR_ATE = 0.5                       # m: relevo abaixo disso (fora das áreas de terra do mapa) é mar
ILHA_DE_VERDADE_A_PARTIR = 8.0      # m: terra solta mais baixa que isso é invenção do relevo do mar
MARGEM_DA_AGUA = 1                  # pontos da grade: a beira desce em rampa


@dataclass
class Grade:
    """Uma grade presa ao mundo: o ponto [linha][coluna] fica em (x0 + coluna x passo, y0 + linha x passo)."""
    x0: float
    y0: float
    passo: float
    valores: np.ndarray

    def no_ponto(self, xy):
        """O valor em cada ponto (x, y), misturando os quatro vizinhos; fora da grade vale a borda."""
        xy = np.asarray(xy, dtype=np.float64)
        coluna = np.clip((xy[..., 0] - self.x0) / self.passo, 0, self.valores.shape[1] - 1.001)
        linha = np.clip((xy[..., 1] - self.y0) / self.passo, 0, self.valores.shape[0] - 1.001)
        c, l = coluna.astype(int), linha.astype(int)
        fc, fl = coluna - c, linha - l
        v = self.valores
        em_cima = v[l, c] * (1 - fc) + v[l, c + 1] * fc
        embaixo = v[l + 1, c] * (1 - fc) + v[l + 1, c + 1] * fc
        return em_cima * (1 - fl) + embaixo * fl

    def pontos(self):
        """(x, y) de cada ponto da grade, [linha][coluna][2]."""
        linhas, colunas = self.valores.shape
        x, y = np.meshgrid(self.x0 + np.arange(colunas) * self.passo, self.y0 + np.arange(linhas) * self.passo)
        return np.stack((x, y), axis=2)


@dataclass
class Regiao:
    altura: Grade           # m
    chao: Grade             # número do tipo em TIPOS
    x_de: float             # a caixa da região, em m
    x_ate: float
    y_de: float
    y_ate: float


def pro_mapa(avenida, xy):
    """(x, y) do Unreal pra (longitude, latitude): o contrário de Avenida.do_mapa."""
    leste = xy[..., 0] + avenida.origem[0]
    norte = -(xy[..., 1] + avenida.origem[1])
    lon = leste / (METROS_POR_GRAU_DE_LONGITUDE_NO_EQUADOR * math.cos(math.radians(avenida.latitude_do_meio)))
    return lon, norte / METROS_POR_GRAU_DE_LATITUDE


def caixa_no_mundo(avenida, caixa):
    """A caixa (sul, oeste, norte, leste) em graus pra (x_de, x_ate, y_de, y_ate) em metros."""
    sul, oeste, norte, leste = caixa
    canto_noroeste, canto_sudeste = avenida.do_mapa([(oeste, norte), (leste, sul)])
    return canto_noroeste[0], canto_sudeste[0], canto_noroeste[1], canto_sudeste[1]


def grade_vazia(caixa_xy, passo, tipo=np.float64):
    x_de, x_ate, y_de, y_ate = caixa_xy
    linhas, colunas = int((y_ate - y_de) // passo) + 1, int((x_ate - x_de) // passo) + 1
    return Grade(x_de, y_de, passo, np.zeros((linhas, colunas), dtype=tipo))


# --- a altura ---------------------------------------------------------------------------------------------------

def mosaico_do_relevo():
    """Os ladrilhos do relevo largo colados numa imagem só de alturas, e o número do primeiro ladrilho (x, y)."""
    arquivos = sorted((DADOS / "relevo-largo").glob(f"{ZOOM_DO_RELEVO_LARGO}_*_*.png"))
    if not arquivos:
        raise FileNotFoundError("faltou o relevo largo: rodar antes o baixa_a_regiao.py")
    numeros = [tuple(int(parte) for parte in arquivo.stem.split("_")[1:]) for arquivo in arquivos]
    x_de, y_de = min(x for x, _ in numeros), min(y for _, y in numeros)
    x_ate, y_ate = max(x for x, _ in numeros), max(y for _, y in numeros)
    alturas = np.zeros(((y_ate - y_de + 1) * 256, (x_ate - x_de + 1) * 256))
    for arquivo, (x, y) in zip(arquivos, numeros):
        cores = np.asarray(Image.open(arquivo).convert("RGB"), dtype=np.float64)
        linha, coluna = (y - y_de) * 256, (x - x_de) * 256
        alturas[linha:linha + 256, coluna:coluna + 256] = cores[..., 0] * 256 + cores[..., 1] + cores[..., 2] / 256 - 32768
    return alturas, (x_de, y_de)


def relevo_bruto(avenida, grade):
    """A altura do relevo em cada ponto da grade, lida no mosaico (terrarium: altura = R x 256 + G + B / 256 - 32768)."""
    alturas, (x_de, y_de) = mosaico_do_relevo()
    lon, lat = pro_mapa(avenida, grade.pontos())
    quantos = 2 ** ZOOM_DO_RELEVO_LARGO * 256
    px = (lon + 180.0) / 360.0 * quantos - x_de * 256 - 0.5
    py = (1.0 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2.0 * quantos - y_de * 256 - 0.5
    mosaico = Grade(0.0, 0.0, 1.0, alturas)
    return mosaico.no_ponto(np.stack((px, py), axis=-1))


def janela(valores, largura, eixo, conta):
    """Mínimo ou máximo corrido numa direção, com 'largura' pontos."""
    meia = largura // 2
    largura_do_pad = [(0, 0), (0, 0)]
    largura_do_pad[eixo] = (meia, meia)
    esticado = np.pad(valores, largura_do_pad, mode="edge")
    return conta(np.lib.stride_tricks.sliding_window_view(esticado, largura, axis=eixo), axis=-1)


def sem_o_que_e_estreito(valores, largura):
    """Abertura (mínimo e depois máximo, nas duas direções): some o morrinho mais estreito que a janela."""
    minimo = janela(janela(valores, largura, 0, np.min), largura, 1, np.min)
    return janela(janela(minimo, largura, 0, np.max), largura, 1, np.max)


def suave(valor, de, ate):
    fracao = np.clip((valor - de) / (ate - de), 0, 1)
    return fracao * fracao * (3 - 2 * fracao)


def alisa(valores, vezes):
    for _ in range(vezes):
        esticado = np.pad(valores, 1, mode="edge")
        valores = (esticado[:-2, 1:-1] + esticado[2:, 1:-1] + esticado[1:-1, :-2] + esticado[1:-1, 2:] + 4 * valores) / 8
    return valores


def tira_os_predios(bruto, passo):
    largura = int(PREDIO_ATE / passo) | 1
    aberto = alisa(sem_o_que_e_estreito(bruto, largura), ALISA_A_PLANICIE)
    morro = suave(aberto, PLANICIE_ATE, MORRO_A_PARTIR)
    return alisa(aberto * (1 - morro) + bruto * morro, ALISA_O_RELEVO)


def cava_a_agua(alturas, agua):
    """agua [linha][coluna] de 0 a 1: o chão desce até o fundo, com a beira em rampa."""
    fundo = np.minimum(alturas, FUNDO_DA_AGUA)
    return alturas + (fundo - alturas) * alisa(agua, MARGEM_DA_AGUA)


# --- o tipo de chão -------------------------------------------------------------------------------------------

def junta_os_pedacos(pedacos):
    """Os pedaços de contorno de uma relação, emendados pelas pontas até fechar; o que não fecha é fechado reto."""
    soltos = [list(map(tuple, pedaco)) for pedaco in pedacos]
    aneis = []
    while soltos:
        anel = soltos.pop(0)
        emendou = True
        while anel[0] != anel[-1] and emendou:
            emendou = False
            for numero, pedaco in enumerate(soltos):
                if pedaco[0] == anel[-1]:
                    anel += pedaco[1:]
                elif pedaco[-1] == anel[-1]:
                    anel += pedaco[-2::-1]
                else:
                    continue
                soltos.pop(numero)
                emendou = True
                break
        aneis.append(anel)
    return aneis


def no_desenho(avenida, grade, desenho):
    """Pontos (lon, lat) do mapa pra pixels da grade."""
    xy = avenida.do_mapa(desenho)
    return [((x - grade.x0) / grade.passo, (y - grade.y0) / grade.passo) for x, y in xy]


def pinta_uma_area(avenida, grade, desenho, area):
    for papel in ("outer", "inner"):
        aneis = junta_os_pedacos([pontos for qual, pontos in area["pedacos"] if qual == papel])
        for anel in aneis:
            if len(anel) >= 3:
                desenho.polygon(no_desenho(avenida, grade, anel), fill=255 if papel == "outer" else 0)


def mascara_do_tipo(avenida, grade, regiao, tipo):
    """255 onde o chão é desse tipo; os rios largos entram na água."""
    imagem = Image.new("L", grade.valores.shape[::-1], 0)
    desenho = ImageDraw.Draw(imagem)
    for area in regiao["areas"]:
        if area["tipo"] == tipo:
            pinta_uma_area(avenida, grade, desenho, area)
    if tipo == "agua":
        for rio in regiao["rios"]:
            largura = largura_do_rio(rio)
            if largura:
                desenho.line(no_desenho(avenida, grade, rio["desenho"]), fill=255, width=max(1, round(largura / grade.passo)))
    return np.asarray(imagem) > 127


def largura_do_rio(rio):
    try:
        return float(rio["largura"])
    except (TypeError, ValueError):
        return LARGURA_DO_RIO.get(rio["tipo"])


def tipos_do_chao(avenida, grade, regiao):
    chao = np.zeros(grade.valores.shape, dtype=np.uint8)
    for numero, tipo in enumerate(TIPOS[1:], start=1):
        chao[mascara_do_tipo(avenida, grade, regiao, tipo)] = numero
    return chao


# --- tudo junto -----------------------------------------------------------------------------------------------

def fracao_do_tipo(chao, tipo, pontos):
    """De 0 a 1: quanto de cada ponto (x, y) é desse tipo de chão."""
    mascara = Grade(chao.x0, chao.y0, chao.passo, (chao.valores == TIPOS.index(tipo)).astype(np.float64))
    return mascara.no_ponto(pontos)


def ilhas_baixas(terra, bruto):
    """A terra baixa que não encosta na terra firme (a do pico mais alto da região) é mar raso: perto
    da costa o relevo baixado inventa chão no mar (uma ilha de 3 km com 3 a 5 m de altura na frente da Barra).
    Tentei antes 'o que fica ao sul da praia é mar': praia de lagoa contava como a do oceano e a planície do
    Recreio virou mar (25/11/2026). A semente do preenchimento era o meio da pista, e ele caiu numa célula de mar:
    o preenchimento pegou o mar e a planície inteira virou água. O pico mais alto é sempre terra firme."""
    linha, coluna = np.unravel_index(np.argmax(np.where(terra, bruto, -np.inf)), bruto.shape)
    semente = (int(coluna), int(linha))
    # .copy(): a imagem tirada direto da grade é só de leitura, e o preenchimento escrevia numa cópia dela
    # (a terra firme saía vazia e toda terra abaixo de 8 m virava mar, 25/11/2026).
    imagem = Image.fromarray(terra.astype(np.uint8) * 255).copy()
    ImageDraw.floodfill(imagem, semente, 128)
    firme = np.asarray(imagem) == 128
    return terra & ~firme & (bruto < ILHA_DE_VERDADE_A_PARTIR)


def agua_na_grade_da_altura(chao, altura, bruto):
    """De 0 a 1 em cada ponto da grade da altura: a água do mapa e o mar (relevo baixo onde o mapa não diz nada
    e as ilhas rasas que não existem)."""
    pontos = altura.pontos()
    mar = (bruto < MAR_ATE) & (fracao_do_tipo(chao, "nada", pontos) > 0.5)
    mar |= ilhas_baixas(~mar, bruto)
    return np.maximum(fracao_do_tipo(chao, "agua", pontos), mar.astype(np.float64))


def monta_a_regiao(avenida):
    regiao = json.loads((DADOS / "regiao.json").read_text(encoding="utf-8"))
    caixa = caixa_no_mundo(avenida, regiao["caixa"])
    chao = grade_vazia(caixa, PASSO_DO_CHAO, np.uint8)
    chao.valores = tipos_do_chao(avenida, chao, regiao)
    altura = grade_vazia(caixa, PASSO_DA_ALTURA)
    bruto = relevo_bruto(avenida, altura)
    agua = agua_na_grade_da_altura(chao, altura, bruto)
    altura.valores = cava_a_agua(tira_os_predios(bruto, PASSO_DA_ALTURA), agua)
    return Regiao(altura=altura, chao=chao, x_de=caixa[0], x_ate=caixa[1], y_de=caixa[2], y_ate=caixa[3])
