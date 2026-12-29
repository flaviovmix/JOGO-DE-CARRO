"""Os moldes de peça que a estrutura e a pintura da avenida dividem: grade presa à pista, parede em pé ao longo
dela, chapa deitada e caixa em pé num metro qualquer da pista. Lado em metros, positivo pra direita de quem
dirige; altura em metros no mundo (não acima da pista).

Só usa numpy.
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from faz_a_pista import Parte, parte_da_grade  # noqa: E402

LARGURA_MINIMA = 0.05               # m: tira mais estreita que isso não vira peça


def grade_presa_a_pista(pista, linhas, lados, alturas):
    """Pontos [linha][coluna][3]: lados e alturas [linha][coluna]."""
    plano = pista.meio[linhas, None, :2] + lados[..., None] * pista.pro_lado[linhas, None, :]
    return np.concatenate((plano, alturas[..., None]), axis=2)


def normais_de_cima(pontos):
    """Normal de cada ponto, sempre do lado de cima; onde a grade não tem largura, reto pra cima."""
    normal = np.cross(np.gradient(pontos, axis=0), np.gradient(pontos, axis=1))
    normal *= np.sign(normal[..., 2:3] + 1e-12)
    tamanho = np.linalg.norm(normal, axis=-1, keepdims=True)
    normal = np.where(tamanho > 1e-9, normal / np.maximum(tamanho, 1e-9), np.array((0.0, 0.0, 1.0)))
    return normal


def quadrados_que_ficam(linha_fica, colunas=1):
    """fica[l][c] da grade: o quadrado entre as linhas l e l+1 entra se as duas linhas entram."""
    entre = linha_fica[:-1] & linha_fica[1:]
    return np.repeat(entre[:, None], colunas, axis=1)


def tira_deitada(avenida, material, lados, alturas, linha_fica, coluna_fica=None, quadrado_fica=None):
    """Uma tira ao longo da pista inteira: lados e alturas [linha][coluna]; só onde linha_fica (ou, se vier,
    só nos quadrados entre dois pontos marcados em quadrado_fica) e, se vier, só nos vãos entre colunas
    marcados em coluna_fica (as listras da faixa de pedestre)."""
    linhas = np.arange(len(avenida.pista.meio))
    fica = quadrados_que_ficam(linha_fica, lados.shape[1] - 1) if quadrado_fica is None else \
        np.repeat(quadrado_fica[:, None], lados.shape[1] - 1, axis=1)
    if not fica.any():
        return None
    pontos = grade_presa_a_pista(avenida.pista, linhas, lados, alturas)
    textura = np.stack(np.broadcast_arrays(avenida.pista.metros[:, None], lados), axis=2)
    if coluna_fica is not None:
        fica &= coluna_fica[None, :]
    return parte_da_grade(material, pontos, normais_de_cima(pontos), textura, fica)


def parede_ao_longo(avenida, material, lado, de_baixo, ate_em_cima, olha_pra, linha_fica):
    """Parede em pé ao longo da pista no 'lado' [linha], de uma altura a outra; olha_pra [linha] = +1 se a
    face olha pra direita de quem dirige."""
    if not linha_fica.any():
        return None
    linhas = np.arange(len(avenida.pista.meio))
    lados = np.column_stack((lado, lado))
    pontos = grade_presa_a_pista(avenida.pista, linhas, lados, np.column_stack((de_baixo, ate_em_cima)))
    pro_lado = np.column_stack((avenida.pista.pro_lado, np.zeros(len(linhas))))
    normais = np.repeat((pro_lado * olha_pra[:, None])[:, None, :], 2, axis=1)
    textura = np.stack(np.broadcast_arrays(avenida.pista.metros[:, None], np.column_stack((de_baixo, ate_em_cima))), axis=2)
    return parte_da_grade(material, pontos, normais, textura, quadrados_que_ficam(linha_fica))


def no_metro(pista, metro):
    """O meio da pista, a direção dela e o lado num metro qualquer, entre dois pontos."""
    depois = int(np.clip(np.searchsorted(pista.metros, metro), 1, len(pista.metros) - 1))
    fracao = (metro - pista.metros[depois - 1]) / (pista.metros[depois] - pista.metros[depois - 1])
    meio = pista.meio[depois - 1] + (pista.meio[depois] - pista.meio[depois - 1]) * fracao
    rumo = pista.rumo[depois - 1] + (pista.rumo[depois] - pista.rumo[depois - 1]) * fracao
    rumo /= np.linalg.norm(rumo)
    return meio, rumo, np.array((-rumo[1], rumo[0]))


def ponto_em(pista, metro, lado, altura):
    meio, _, pro_lado = no_metro(pista, metro)
    return np.append(meio[:2] + lado * pro_lado, altura)


def chapa_deitada(avenida, material, metros, lados, altura):
    """Chapa no chão entre dois metros da pista e dois lados (a faixa de retenção, por exemplo)."""
    pontos = np.array([[ponto_em(avenida.pista, metro, lado, altura) for lado in lados] for metro in metros])
    normais = np.broadcast_to(np.array((0.0, 0.0, 1.0)), pontos.shape).copy()
    textura = np.stack(np.meshgrid(metros, lados, indexing="ij"), axis=2)
    return parte_da_grade(material, pontos, normais, textura)


def placa_em_pe(avenida, material, metro, lados, alturas, olha_pra_frente):
    """Placa em pé atravessada na pista num metro: lados (de, até) e alturas (de baixo, em cima)."""
    pontos = np.array([[ponto_em(avenida.pista, metro, lado, altura) for lado in lados] for altura in alturas])
    _, rumo, _ = no_metro(avenida.pista, metro)
    normais = np.broadcast_to(np.append(rumo * olha_pra_frente, 0.0), pontos.shape).copy()
    textura = np.stack(np.meshgrid(alturas, lados, indexing="ij"), axis=2)
    return parte_da_grade(material, pontos, normais, textura)


def placa_ao_longo(avenida, material, metros, lado, alturas, olha_pra):
    """Placa em pé ao longo da pista, entre dois metros, num lado só."""
    pontos = np.array([[ponto_em(avenida.pista, metro, lado, altura) for altura in alturas] for metro in metros])
    _, _, pro_lado = no_metro(avenida.pista, (metros[0] + metros[1]) / 2)
    normais = np.broadcast_to(np.append(pro_lado * olha_pra, 0.0), pontos.shape).copy()
    textura = np.stack(np.meshgrid(metros, alturas, indexing="ij"), axis=2)
    return parte_da_grade(material, pontos, normais, textura)


def caixa_em_pe(avenida, material, metro, lado, meio_lado, alturas):
    """Coluna quadrada em pé: centro num metro e num lado, meio_lado de cada lado, sem tampa."""
    metros, lados = (metro - meio_lado, metro + meio_lado), (lado - meio_lado, lado + meio_lado)
    return [placa_em_pe(avenida, material, metros[0], lados, alturas, -1),
            placa_em_pe(avenida, material, metros[1], lados, alturas, 1),
            placa_ao_longo(avenida, material, metros, lados[0], alturas, -1),
            placa_ao_longo(avenida, material, metros, lados[1], alturas, 1)]


def junta(material, partes):
    """Várias partes do mesmo material numa só; None e lista vazia ficam de fora."""
    cheias = [parte for parte in partes if parte is not None]
    if not cheias:
        return []
    return [Parte(material, np.vstack([parte.cantos for parte in cheias]))]
