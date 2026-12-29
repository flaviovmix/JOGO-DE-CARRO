"""Conserta a altura da avenida na planície, do começo do Recreio ao Jardim Oceânico.

O relevo público conta telhado e copa de árvore como chão: ali ele ondula entre 4 e 13 m, e o lugar é uma planície
(nenhum morro a menos de 440 m da avenida entre o km 1 e o 24, tirando o do Itanhangá, que está no le_o_detalhe.py). Aqui o chão fica num nível só, com uma emenda comprida
pros dois lados. No BarraShopping a subida dos viadutos é a de verdade: a avenida passa por cima da Ayrton Senna e da entrada de ônibus da Alvorada num viaduto comprido, desce, e
sobe de novo no segundo braço da Ayrton Senna. A "ponte" que o mapa marca na frente do New York City Center é só o
teto da passagem de pedestre: a avenida não sobe nela.

Só usa numpy.
"""
from dataclasses import replace

import numpy as np

from tracado_da_avenida import PONTE_SOBE, suaviza

DE, ATE = 1200.0, 24000.0           # m do percurso: onde o chão é um plano só e o detalhe do mapa entra inteiro
PARTE = 2400.0                      # m: o detalhe é baixado, gerado e carregado em partes (dez pedaços do jogo cada uma)
PARTES = tuple((de, min(ATE, de + PARTE)) for de in np.arange(DE, ATE, PARTE).tolist())
EMENDA = 500.0                      # m de cada lado, até o relevo de sempre
NIVEL = 8.0                         # m
RAMPA = 150.0                       # m de subida até o alto do viaduto
ALISA_A_RAMPA = 28.0                # m

ONDE_O_VIADUTO_MUDA = (16200.0, 17650.0)
VIADUTOS = ((16437.0, 16708.0), (16996.0, 17110.0))      # m: do primeiro ao último vão de cada um
# Os vãos abertos: embaixo deles passa rua. O primeiro é o viaduto da Artur Lício Pontual, antes do Info Barra.
VAOS = ((15098.0, 15152.0), (16437.0, 16502.0), (16676.0, 16710.0), (16996.0, 17024.0), (17064.0, 17112.0))
# Ali a lateral acompanha a avenida no chão, e a rua cruza as duas: o canteiro do meio abre até o nível dela.
VAO_COM_LATERAL = VAOS[0]
# Onde a lateral só pode começar (ou tem que acabar) depois do vão: antes disso a avenida é só o viaduto.
SEM_LATERAL = ((16433.0, 16452.0), (17077.0, 17117.0))
# m: os viadutos em que a central, o BRT e a pista do jogo são um tabuleiro só
SOBEM_JUNTO = ((3180.0, 3680.0), (9080.0, 9520.0), (14900.0, 17640.0), (21600.0, 22160.0), (22480.0, 22850.0), (23900.0, 24650.0))
NO_MESMO_TABULEIRO = ("central-sentido-recreio", "brt-sentido-recreio", "brt-sentido-barra")


def suave(valor):
    valor = np.clip(valor, 0, 1)
    return valor * valor * (3 - 2 * valor)


def quanto_da_planicie(metros):
    """1 dentro da planície, 0 longe dela, com a emenda no meio."""
    return np.minimum(suave((metros - (DE - EMENDA)) / EMENDA), suave(((ATE + EMENDA) - metros) / EMENDA))


def subida_dos_viadutos(metros):
    """De 0 a 1: quanto da altura de viaduto a avenida tem em cada ponto."""
    subida = np.zeros_like(metros)
    for de, ate in VIADUTOS:
        subida = np.maximum(subida, suave(np.minimum((metros - (de - RAMPA)) / RAMPA, ((ate + RAMPA) - metros) / RAMPA)))
    return subida


def aplaina(avenida):
    """A mesma avenida com o chão plano e os viadutos no lugar."""
    metros, altura = avenida.pista.metros, avenida.pista.meio[:, 2]
    peso = quanto_da_planicie(metros)
    chao = avenida.chao * (1 - peso) + NIVEL * peso
    muda = (metros > ONDE_O_VIADUTO_MUDA[0]) & (metros < ONDE_O_VIADUTO_MUDA[1])
    ponte = np.where(muda, subida_dos_viadutos(metros), avenida.ponte)
    viaduto = np.maximum(suaviza(ponte * PONTE_SOBE, ALISA_A_RAMPA), 0)
    acima = np.where(muda, viaduto, np.maximum(altura - avenida.chao, 0))
    meio = avenida.pista.meio.copy()
    meio[:, 2] = np.where(peso > 0, chao + acima, altura)
    return replace(avenida, pista=replace(avenida.pista, meio=meio), chao=chao, ponte=ponte)


def abre_os_vaos(avenida, perfil):
    """Tira do caminho o que taparia os vãos: o canteiro em ladeira e a lateral que o corte põe cedo demais."""
    metros = avenida.pista.metros
    for de, ate in SOBEM_JUNTO:
        nivela_o_tabuleiro(perfil, (metros > de) & (metros < ate))
    for de, ate in SEM_LATERAL:
        linhas = (metros > de) & (metros < ate)
        encolhe_o_lado(perfil, linhas, ("meio-1", "lateral-sentido-recreio"), "calcada-esquerda", perfil.tira("central-sentido-recreio"), -1)
        encolhe_o_lado(perfil, linhas, ("meio-5", "lateral-sentido-barra"), "calcada-direita", perfil.tira("pista-do-jogo"), 1)
    no_vao = (metros > VAO_COM_LATERAL[0]) & (metros < VAO_COM_LATERAL[1])
    for nome in ("meio-1", "meio-5"):
        canteiro = perfil.tira(nome)
        for altura in (canteiro.altura_esquerda, canteiro.altura_direita):
            altura[no_vao] = avenida.chao[no_vao]
        canteiro.sobe_esquerda[no_vao] = canteiro.sobe_direita[no_vao] = 0
        canteiro.cortada[no_vao] = True


def nivela_o_tabuleiro(perfil, linhas):
    """A central e o BRT na altura da pista do jogo: o mapa marca a ponte deles em pedaços, e cada um subia só um tanto."""
    pista = perfil.tira("pista-do-jogo").altura_esquerda
    for nome in NO_MESMO_TABULEIRO:
        tira = perfil.tira(nome)
        tira.altura_esquerda[linhas] = tira.altura_direita[linhas] = pista[linhas]
    for lateral, calcada in (("lateral-sentido-recreio", "calcada-esquerda"), ("lateral-sentido-barra", "calcada-direita")):
        sem_lateral = linhas & (perfil.tira(lateral).largura() < 0.05)
        for nome, sobe in ((lateral, 0.0), (calcada, perfil.tira(calcada).sobe_esquerda + perfil.tira(calcada).sobe_direita)):
            tira = perfil.tira(nome)
            altura = (pista + sobe)[sem_lateral]
            tira.altura_esquerda[sem_lateral] = altura
            tira.altura_direita[sem_lateral] = altura
    for antes, canteiro, depois in zip(perfil.tiras, perfil.tiras[1:], perfil.tiras[2:]):
        if canteiro.tipo == "meio":
            canteiro.altura_esquerda[linhas] = (antes.altura_direita - antes.sobe_direita + canteiro.sobe_esquerda)[linhas]
            canteiro.altura_direita[linhas] = (depois.altura_esquerda - depois.sobe_esquerda + canteiro.sobe_direita)[linhas]


def encolhe_o_lado(perfil, linhas, somem, calcada, vizinha, lado):
    """O canteiro e a lateral ficam sem largura, e a calçada encosta na pista que sobrou."""
    beira = vizinha.esquerda if lado < 0 else vizinha.direita
    altura = vizinha.altura_esquerda if lado < 0 else vizinha.altura_direita
    for nome in somem:
        tira = perfil.tira(nome)
        tira.esquerda[linhas] = tira.direita[linhas] = beira[linhas]
        tira.altura_esquerda[linhas] = tira.altura_direita[linhas] = altura[linhas]
        tira.sobe_esquerda[linhas] = tira.sobe_direita[linhas] = 0
    passeio = perfil.tira(calcada)
    largura = passeio.direita[linhas] - passeio.esquerda[linhas]
    passeio.esquerda[linhas] = beira[linhas] - (largura if lado < 0 else 0)
    passeio.direita[linhas] = beira[linhas] + (0 if lado < 0 else largura)
    sobe = passeio.sobe_direita[linhas] + passeio.sobe_esquerda[linhas]
    passeio.altura_esquerda[linhas] = passeio.altura_direita[linhas] = altura[linhas] + sobe
