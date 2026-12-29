"""O recuo da frente das lojas: entre a calçada e a vitrine há sempre um pátio calçado, com uma ou duas fileiras de carro.
O mapa quase nunca desenha isso, mas é o que se vê na avenida inteira.

Só usa numpy.
"""
from dataclasses import dataclass

import numpy as np

from chao_do_detalhe import TETO_SOLTO, em_passos
from coisas_do_detalhe import os_postos
from le_o_detalhe import Area
from predios_da_avenida import numero_da_marca
from tabelas_do_detalhe import BARRASHOPPING
from vagas_do_detalhe import LARGURA_DA_VAGA, Chao, cabe, junta_as_seguidas, ocupa_a_fileira

COMERCIO = ("commercial", "retail", "office", "supermarket", "kiosk", "warehouse", "industrial", "hotel")
MAIOR_RECUO = 34.0                  # m da calçada à vitrine: mais que isso já é outro lugar
MENOR_RECUO = 1.0
MENOR_FRENTE = 7.0                  # m
MAIS_ANDARES = 5                    # prédio sem nome mais alto que isso é de morar
FUNDURA = 4.8                       # m da vaga
CABE_UMA_FILEIRA, CABEM_DUAS = 7.0, 16.0
MURO_FECHA = 0.4                    # parte da frente: com mais muro que isso o lugar é fechado
PASSO = 2                           # m: de quanto em quanto a régua da avenida anda
EM_VOLTA_DO_POSTO = 9.0             # m de cimento em volta da cobertura das bombas
PORTA_A_PARTIR_DE = 7               # vagas: fileira comprida deixa a do meio livre, na frente da porta


@dataclass
class Frente:
    de: float                       # m do percurso
    ate: float
    calcada: float                  # m de lado da beira de fora da calçada
    vitrine: float                  # m de lado da parede
    contorno: np.ndarray


def e_comercio(marcas):
    tipo, andares = marcas["building"], numero_da_marca(marcas.get("building:levels", "")) or 0
    return tipo in COMERCIO or "shop" in marcas or "office" in marcas or tipo == "yes" and (andares < MAIS_ANDARES or "name" in marcas)


def as_frentes(lugares, parte):
    """O pedaço de cada loja que se vê da calçada: quem está atrás de outro prédio não tem frente."""
    frentes, muros = [], pontos_dos_muros(lugares, parte)
    for sinal in (-1, 1):
        for de, paredes in paredes_da_rua(lugares, parte, sinal):
            ate, meio = de + len(paredes) * PASSO, de + len(paredes) * PASSO / 2
            beira = float(lugares.bordas[int(meio / 2), 0 if sinal < 0 else 1])
            recuo = float(paredes.min()) - abs(beira)
            serve = MENOR_RECUO < recuo < MAIOR_RECUO and ate - de > MENOR_FRENTE and not BARRASHOPPING[0] < meio < BARRASHOPPING[1]
            if serve and not tem_muro(muros, de, ate, beira, recuo):
                frentes.append(Frente(de, ate, beira, beira + sinal * recuo, desenha(lugares, de, beira, sinal * (paredes + 0.6))))
    return frentes


def paredes_da_rua(lugares, parte, sinal):
    """[(metro em que começa, a que distância está a parede a cada PASSO)]: um item por prédio de comércio que dá pra rua."""
    comeco, tamanho = parte.de - 60, int((parte.ate - parte.de + 120) / PASSO)
    perto, dono = np.full(tamanho, np.inf), np.full(tamanho, -1)
    for i, (_, contorno, _, lado, marcas) in enumerate(parte.predios):
        if lado * sinal > 0 and marcas["building"] not in TETO_SOLTO:
            _, s, d = lugares.de(em_passos(np.vstack((contorno, contorno[:1])), 1.0))
            casas, longe = np.round((s - comeco) / PASSO).astype(int), np.abs(d)
            serve = (casas >= 0) & (casas < tamanho) & (d * sinal > 0)
            for casa, distancia in zip(casas[serve], longe[serve]):
                if distancia < perto[casa]:
                    perto[casa], dono[casa] = distancia, i
    trocas = np.flatnonzero(np.diff(np.concatenate(([-2], dono, [-2]))) != 0)
    return [(float(comeco + a * PASSO), perto[a:b]) for a, b in zip(trocas, trocas[1:]) if dono[a] >= 0 and e_comercio(parte.predios[dono[a]][4])]


def pontos_dos_muros(lugares, parte):
    """Os muros todos, de metro em metro: (m do percurso, m de lado)."""
    passos = [a + (b - a) * np.linspace(0, 1, max(2, int(np.hypot(*(b - a)))))[:, None] for _, pontos in parte.muros for a, b in zip(pontos, pontos[1:])]
    if not passos:
        return np.zeros(0), np.zeros(0)
    _, s, d = lugares.de(np.vstack(passos))
    return s, d


def tem_muro(muros, de, ate, beira, recuo):
    s, d = muros
    no_recuo = (s >= de) & (s < ate - 0.5) & (d * beira > 0) & (np.abs(d) > abs(beira) - 2) & (np.abs(d) < abs(beira) + recuo)
    tapado = np.zeros(max(1, int(ate - de)), dtype=bool)
    tapado[np.minimum((s[no_recuo] - de).astype(int), len(tapado) - 1)] = True
    return tapado.mean() > MURO_FECHA


def desenha(lugares, de, beira, paredes):
    """Da calçada até a parede, acompanhando a parede."""
    casas = range(len(paredes))
    return np.array([lugares.no_mundo(de + i * PASSO, beira) for i in casas] + [lugares.no_mundo(de + i * PASSO, paredes[i]) for i in reversed(casas)])


def calca_as_frentes(lugares, parte):
    """Põe os recuos nas áreas da parte (embaixo de tudo o que o mapa desenha) e devolve as frentes."""
    frentes = as_frentes(lugares, parte)
    parte.areas = [Area("recuo", frente.contorno, {}) for frente in frentes] + [Area("lote", chao, {}) for chao in chaos_dos_postos(lugares, parte)] + parte.areas
    return frentes


def chaos_dos_postos(lugares, parte):
    """O posto é cimentado da calçada até um pouco depois das bombas."""
    chaos = []
    for posto in os_postos(parte):
        contorno = next((contorno for nome, contorno, *_ in parte.predios if nome == posto["coberto_por"]), posto["meio"][None, :])
        linhas, s, d = lugares.de(contorno)
        sinal = float(np.sign(d.mean()))
        beira = float(lugares.bordas[linhas[0], 0 if sinal < 0 else 1])
        if BARRASHOPPING[0] < s.mean() < BARRASHOPPING[1] or abs(d).min() > abs(beira) + MAIOR_RECUO:
            continue
        de, ate, fundo = s.min() - EM_VOLTA_DO_POSTO, s.max() + EM_VOLTA_DO_POSTO, sinal * (abs(d).max() + EM_VOLTA_DO_POSTO)
        chaos.append(np.array([lugares.no_mundo(de, beira), lugares.no_mundo(ate, beira), lugares.no_mundo(ate, fundo), lugares.no_mundo(de, fundo)]))
    return chaos


def vagas_das_frentes(lugares, parte, frentes, fora):
    if not frentes:
        return []
    chao = Chao(np.vstack([frente.contorno for frente in frentes]))
    for frente in frentes:
        chao.pinta_area(frente.contorno, 1)
    for contorno in [area.contorno for area in parte.areas if area.tipo not in ("recuo", "lote")] + [predio[1] for predio in parte.predios] + fora:
        chao.pinta_area(contorno, 0)
    for via in parte.vias:
        chao.pinta_linha(via.pontos, via.largura, 0)
    chao.pronto()
    return [fileira for frente in frentes for fileira in fileiras_da_frente(lugares, chao, frente)]


def fileiras_da_frente(lugares, chao, frente):
    recuo, sinal = abs(frente.vitrine - frente.calcada), np.sign(frente.vitrine)
    lugares_das_fileiras = []       # (m de lado do meio da vaga, pra que lado o carro olha)
    if recuo > CABE_UMA_FILEIRA:
        lugares_das_fileiras.append((frente.vitrine - sinal * (FUNDURA / 2 + 0.9), sinal))
    if recuo > CABEM_DUAS:
        lugares_das_fileiras.append((frente.calcada + sinal * (FUNDURA / 2 + 0.6), -sinal))
    fileiras = []
    for d, olha in lugares_das_fileiras:
        quantas = int((frente.ate - frente.de - 1) // LARGURA_DA_VAGA)
        if quantas < 2:
            continue
        a, b = (lugares.no_mundo(s, d) for s in (frente.de, frente.ate))
        direcao = (b - a) / np.linalg.norm(b - a)
        pra_frente = np.array((-direcao[1], direcao[0])) * olha
        centros = [a + direcao * (1 + (i + 0.5) * LARGURA_DA_VAGA) for i in range(quantas)]
        servem = [cabe(chao, centro, pra_frente, direcao, FUNDURA) for centro in centros]
        if quantas >= PORTA_A_PARTIR_DE:
            servem[quantas // 2] = False
        fileiras += junta_as_seguidas(centros, servem, direcao, pra_frente, FUNDURA)
    for fileira in fileiras:
        ocupa_a_fileira(chao, *fileira)
    return fileiras
