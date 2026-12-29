"""A estrutura da Avenida das Américas (etapa 3, 24/11/2026), em cima do perfil: o chão de cada tira, o meio-fio
entre elas, a mureta onde a tira fica alta (ponte e viaduto) e as estações do BRT.

Devolve as malhas pelo nome:
  av-estrada    a pista do jogo (a mesma de antes, agora com a largura das faixas de verdade)
  av-asfalto    as outras pistas e o asfalto dos cruzamentos
  av-brt        o corredor do BRT (concreto)
  av-canteiro   a grama dos canteiros
  av-concreto   calçada, separador, meio-fio, mureta e a plataforma e as colunas das estações
  av-estacao    o teto das estações

Só usa numpy.
"""
import numpy as np

from faz_a_pista import parte_da_grade
from grade_da_avenida import (LARGURA_MINIMA, caixa_em_pe, junta, normais_de_cima, parede_ao_longo, placa_em_pe,
                              tira_deitada)
from perfil_da_avenida import PLATAFORMA, SEPARADOR_ATE

CHAO_ABAIXO_DA_ESTRADA = 0.06       # o mesmo do faz_a_avenida: a grama de fora fica um tico abaixo
DEGRAU_MINIMO = 0.01                # m: diferença menor que isso não ganha parede
MURETA_A_PARTIR = 1.0               # m de queda: daí pra cima a borda ganha mureta
# O meio-fio sobe em rampa: em pé, a 248 km/h o piloto de teste raspou nele, decolou e saiu 13 m da pista
# (24/11/2026). Em rampa ele continua aparecendo, mas o carro passa por cima.
RAMPA_DO_MEIO_FIO = 0.4             # m
MURETA_ALTURA = 0.9
MURETA_GROSSURA = 0.25
MURETA_ENTERRA = 0.3                # m abaixo do topo: a mureta entra no chão e não sobra fresta embaixo
PLATAFORMA_ACIMA_DO_BRT = 0.95      # m: o piso do ônibus
PLATAFORMA_LONGE_DO_BRT = 0.3       # m de canteiro entre a plataforma e a faixa do ônibus
TETO_ACIMA_DA_PLATAFORMA = 3.2
TETO_SOBRA = 0.8                    # m do teto além da plataforma, de cada lado
TETO_GROSSURA = 0.3
COLUNA_A_CADA = 7.0                 # m
COLUNA_MEIO_LADO = 0.12
RUA_QUE_SAI_ATE = 60.0              # m além da calçada: a rua que cruza continua pela grama até aqui
RUA_ACIMA_DA_GRAMA = 0.03
RUA_ENTRA_NA_CALCADA = 1.0          # m: a rua começa um tico antes da borda, pra não ficar fresta

MATERIAL_DA_PISTA = {"pista": "Asfalto", "brt": "Brt"}
MALHA_DO_MATERIAL = {"Asfalto": "av-asfalto", "Brt": "av-brt", "Grama": "av-canteiro", "Concreto": "av-concreto",
                     "Estacao": "av-estacao"}


def chao_da_tira(avenida, tira, material, quadrado_fica):
    """Quatro colunas: a borda, o fim da rampa do meio-fio, o começo da outra rampa e a outra borda."""
    rampa = np.minimum(RAMPA_DO_MEIO_FIO, np.maximum(tira.largura(), 0) / 2)
    rampa_esquerda = np.where(tira.sobe_esquerda > 0, rampa, 0.0)
    rampa_direita = np.where(tira.sobe_direita > 0, rampa, 0.0)
    lados = np.column_stack((tira.esquerda, tira.esquerda + rampa_esquerda, tira.direita - rampa_direita, tira.direita))
    alturas = np.column_stack((tira.altura_na_borda_esquerda(), tira.altura_esquerda, tira.altura_direita,
                               tira.altura_na_borda_direita()))
    return tira_deitada(avenida, material, lados, alturas, None, quadrado_fica=quadrado_fica)


def no_quadrado(por_ponto, junta_com=np.maximum):
    """De [ponto] pra [quadrado entre dois pontos], juntando os dois pontos de cada quadrado."""
    return junta_com(por_ponto[:-1], por_ponto[1:])


def chao_de_cada_tira(avenida, perfil):
    """[(material, parte)]: a pista é asfalto; o meio é grama, separador ou asfalto (cortado); a calçada é
    concreto ou asfalto (cortada). A pista do jogo vai à parte, pra o carro achar ela pelo nome."""
    pecas = []
    for tira in perfil.tiras:
        largura = no_quadrado(tira.largura())
        larga = largura > LARGURA_MINIMA
        if tira.nome == "pista-do-jogo":
            pecas.append(("Estrada", chao_da_tira(avenida, tira, "Asfalto", np.ones_like(larga))))
        elif tira.tipo in MATERIAL_DA_PISTA:
            material = MATERIAL_DA_PISTA[tira.tipo]
            pecas.append((material, chao_da_tira(avenida, tira, material, larga)))
        else:
            cortada = no_quadrado(tira.cortada, np.logical_or)
            inteira = larga & ~cortada
            pecas.append(("Asfalto", chao_da_tira(avenida, tira, "Asfalto", larga & cortada)))
            if tira.tipo == "calcada":
                pecas.append(("Concreto", chao_da_tira(avenida, tira, "Concreto", inteira)))
            else:
                pecas.append(("Grama", chao_da_tira(avenida, tira, "Grama", inteira & (largura >= SEPARADOR_ATE))))
                pecas.append(("Concreto", chao_da_tira(avenida, tira, "Concreto", inteira & (largura < SEPARADOR_ATE))))
    return pecas


def degraus(perfil, avenida):
    """Cada emenda entre duas tiras e as duas bordas de fora: (lado, altura de cá, altura de lá) [ponto], com a
    altura de cá sendo a da esquerda. Fora, do outro lado da calçada, fica a grama."""
    grama = avenida.chao - CHAO_ABAIXO_DA_ESTRADA
    primeira, ultima = perfil.tiras[0], perfil.tiras[-1]
    emendas = [(primeira.esquerda, grama, primeira.altura_na_borda_esquerda())]
    emendas += [(tira.direita, tira.altura_na_borda_direita(), proxima.altura_na_borda_esquerda())
                for tira, proxima in zip(perfil.tiras, perfil.tiras[1:])]
    emendas.append((ultima.direita, ultima.altura_na_borda_direita(), grama))
    return emendas


def meios_fios(avenida, perfil):
    """A parede de cada degrau, olhando pro lado de baixo."""
    paredes = []
    for lado, de_ca, de_la in degraus(perfil, avenida):
        olha = np.where(de_ca > de_la, 1.0, -1.0)
        fica = perfil.fora_do_tunel & (np.abs(de_ca - de_la) > DEGRAU_MINIMO)
        paredes.append(parede_ao_longo(avenida, "Concreto", lado, np.minimum(de_ca, de_la), np.maximum(de_ca, de_la),
                                       olha, fica))
    return paredes


def mureta(avenida, lado, topo, pra_dentro, fica):
    """Mureta de concreto na borda alta: 'pra_dentro' [ponto] = +1 se o lado alto fica à direita da borda."""
    de_dentro = lado + pra_dentro * MURETA_GROSSURA
    em_cima, embaixo = topo + MURETA_ALTURA, topo - MURETA_ENTERRA
    return [parede_ao_longo(avenida, "Concreto", lado, embaixo, em_cima, -pra_dentro, fica),
            parede_ao_longo(avenida, "Concreto", de_dentro, embaixo, em_cima, pra_dentro, fica),
            tira_deitada(avenida, "Concreto", np.column_stack((np.minimum(lado, de_dentro), np.maximum(lado, de_dentro))),
                         np.column_stack((em_cima, em_cima)), fica)]


def muretas(avenida, perfil):
    """Onde a borda de uma tira fica alta (degrau ou meio inclinado de mais de MURETA_A_PARTIR)."""
    partes = []
    for lado, de_ca, de_la in degraus(perfil, avenida):
        fica = perfil.fora_do_tunel & (np.abs(de_ca - de_la) > MURETA_A_PARTIR)
        alto_a_esquerda = de_ca > de_la
        partes += mureta(avenida, lado, np.maximum(de_ca, de_la), np.where(alto_a_esquerda, -1.0, 1.0), fica)
    for tira in (tira for tira in perfil.tiras if tira.tipo == "meio"):
        queda = tira.altura_esquerda - tira.altura_direita
        fica = perfil.fora_do_tunel & (np.abs(queda) > MURETA_A_PARTIR) & ~tira.cortada
        lado_alto = np.where(queda > 0, tira.esquerda, tira.direita)
        # A mureta fica em cima da pista alta, do lado de fora do canteiro que desce.
        partes += mureta(avenida, lado_alto, np.maximum(tira.altura_esquerda, tira.altura_direita),
                         np.where(queda > 0, -1.0, 1.0), fica)
    return partes


def lados_da_plataforma(plataforma, canteiro, linhas):
    """A plataforma no canteiro, longe das faixas do ônibus; a largura de uma estação tirada do mapa."""
    esquerda = np.maximum(plataforma.centro - PLATAFORMA / 2, canteiro.esquerda[linhas] + PLATAFORMA_LONGE_DO_BRT)
    direita = np.minimum(plataforma.centro + PLATAFORMA / 2, canteiro.direita[linhas] - PLATAFORMA_LONGE_DO_BRT)
    return esquerda, direita


def uma_estacao(avenida, perfil, plataforma):
    """A plataforma (caixa de concreto), as colunas e o teto: [(material, parte)]."""
    canteiro, brt = perfil.tira("meio-3"), perfil.tira("brt-sentido-barra")
    linhas = np.arange(plataforma.de, plataforma.ate + 1)
    so_aqui = np.zeros(len(avenida.pista.meio), dtype=bool)
    so_aqui[linhas] = True
    esquerda, direita = (np.zeros(len(so_aqui)) for _ in range(2))
    esquerda[linhas], direita[linhas] = lados_da_plataforma(plataforma, canteiro, linhas)
    base = np.maximum(canteiro.altura_esquerda, canteiro.altura_direita)
    piso = brt.altura_esquerda + PLATAFORMA_ACIMA_DO_BRT
    teto = piso + TETO_ACIMA_DA_PLATAFORMA
    pecas = [("Concreto", tira_deitada(avenida, "Concreto", np.column_stack((esquerda, direita)), np.column_stack((piso, piso)), so_aqui)),
             ("Concreto", parede_ao_longo(avenida, "Concreto", esquerda, base, piso, -np.ones(len(so_aqui)), so_aqui)),
             ("Concreto", parede_ao_longo(avenida, "Concreto", direita, base, piso, np.ones(len(so_aqui)), so_aqui))]
    pecas += pontas_da_plataforma(avenida, plataforma, esquerda, direita, base, piso)
    pecas += colunas_e_teto(avenida, plataforma, esquerda, direita, piso, teto, so_aqui)
    return pecas


def pontas_da_plataforma(avenida, plataforma, esquerda, direita, base, piso):
    pecas = []
    for linha, olha in ((plataforma.de, -1), (plataforma.ate, 1)):
        metro = avenida.pista.metros[linha]
        pecas.append(("Concreto", placa_em_pe(avenida, "Concreto", metro, (esquerda[linha], direita[linha]),
                                              (base[linha], piso[linha]), olha)))
    return pecas


def colunas_e_teto(avenida, plataforma, esquerda, direita, piso, teto, so_aqui):
    metros = avenida.pista.metros
    pecas = []
    for metro in np.arange(metros[plataforma.de] + 1.0, metros[plataforma.ate] - 0.5, COLUNA_A_CADA):
        linha = int(np.searchsorted(metros, metro))
        for lado in (esquerda[linha] + 0.3, direita[linha] - 0.3):
            pecas += [("Concreto", parte) for parte in caixa_em_pe(avenida, "Concreto", metro, lado, COLUNA_MEIO_LADO,
                                                                   (piso[linha], teto[linha]))]
    lados = np.column_stack((esquerda - TETO_SOBRA, direita + TETO_SOBRA))
    for altura in (teto, teto + TETO_GROSSURA):
        pecas.append(("Estacao", tira_deitada(avenida, "Estacao", lados, np.column_stack((altura, altura)), so_aqui)))
    for lado, olha in ((lados[:, 0], -1.0), (lados[:, 1], 1.0)):
        pecas.append(("Estacao", parede_ao_longo(avenida, "Estacao", lado, teto, teto + TETO_GROSSURA,
                                                 np.full(len(so_aqui), olha), so_aqui)))
    for linha, olha in ((plataforma.de, -1), (plataforma.ate, 1)):
        pecas.append(("Estacao", placa_em_pe(avenida, "Estacao", metros[linha], tuple(lados[linha]),
                                             (teto[linha], teto[linha] + TETO_GROSSURA), olha)))
    return pecas


def trechos_seguidos(fica):
    """Os pedaços de índices seguidos onde 'fica' é verdade."""
    mudancas = np.flatnonzero(np.diff(np.concatenate(([0], fica.astype(int), [0]))))
    return [np.arange(de, ate) for de, ate in zip(mudancas[::2], mudancas[1::2])]


def rua_pelo_desenho(avenida, linhas, meio, meia_largura):
    """Uma rua deitada na grama seguindo o desenho do mapa (meio [ponto] em x, y); a altura vem do chão no
    ponto da pista mais perto de cada ponto dela."""
    rumo = np.gradient(meio, axis=0)
    rumo /= np.linalg.norm(rumo, axis=1, keepdims=True) + 1e-9
    de_lado = np.column_stack((-rumo[:, 1], rumo[:, 0]))
    cantos = meio[:, None, :] + np.array((-meia_largura, meia_largura))[None, :, None] * de_lado[:, None, :]
    altura = avenida.chao[linhas] - CHAO_ABAIXO_DA_ESTRADA + RUA_ACIMA_DA_GRAMA
    pontos = np.concatenate((cantos, np.repeat(altura[:, None, None], 2, axis=1)), axis=2)
    andado = np.concatenate(([0.0], np.cumsum(np.linalg.norm(np.diff(meio, axis=0), axis=1))))
    textura = np.stack(np.broadcast_arrays(andado[:, None], np.array((-meia_largura, meia_largura))[None, :]), axis=2)
    return parte_da_grade("Asfalto", pontos, normais_de_cima(pontos), textura)


def ruas_que_saem(avenida, perfil):
    """Cada rua que cruza continua pra fora da calçada, pela grama, até RUA_QUE_SAI_ATE."""
    bordas = (-perfil.tiras[0].esquerda, perfil.tiras[-1].direita)
    partes = []
    for travessia in perfil.travessias:
        linhas, lados = travessia.linha, travessia.lado
        borda = np.where(lados < 0, bordas[0][linhas], bordas[1][linhas])
        distancia = np.abs(lados) - borda
        fica = perfil.fora_do_tunel[linhas] & (distancia > -RUA_ENTRA_NA_CALCADA) & (distancia < RUA_QUE_SAI_ATE)
        partes += [rua_pelo_desenho(avenida, linhas[trecho], travessia.lugar[trecho], travessia.meia_largura)
                   for trecho in trechos_seguidos(fica) if len(trecho) >= 3]
    return partes


def faz_a_estrutura(avenida, perfil):
    """{nome da malha: [partes]}, uma parte por malha."""
    pecas = chao_de_cada_tira(avenida, perfil)
    pecas += [("Concreto", parte) for parte in meios_fios(avenida, perfil) + muretas(avenida, perfil)]
    pecas += [("Asfalto", parte) for parte in ruas_que_saem(avenida, perfil)]
    for plataforma in perfil.plataformas:
        pecas += uma_estacao(avenida, perfil, plataforma)
    malhas = {"av-estrada": junta("Asfalto", [parte for material, parte in pecas if material == "Estrada"])}
    for material, nome in MALHA_DO_MATERIAL.items():
        malhas[nome] = junta(material, [parte for qual, parte in pecas if qual == material])
    return malhas
