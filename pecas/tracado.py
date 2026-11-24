"""O desenho da pista de teste: trechos de reta e de curva, cada um com a altura em que termina.

Tudo em metros, nos eixos do Unreal (x pra frente na largada, y de lado, z pra cima). A volta fecha
sozinha na conta: a soma das curvas dá uma volta inteira e o último trecho termina na largada.

O que a pista tem pra testar (pedido dele com a Luna, 24/11/2026):
  reta longa (650 m)              velocidade máxima
  curvas abertas (raio 70 a 160)  aderência em velocidade
  grampo e curvas fechadas        frenagem e retomada
  lombada e subida longa          suspensão
  a área de asfalto (fora daqui)  derrapar à vontade

Só usa numpy.
"""
import math
from dataclasses import dataclass

import numpy as np

PASSO = 1.0                 # m entre dois pontos do meio da pista
MEIA_LARGURA = 7.0          # m: a pista tem 14 m de uma borda a outra
CURVA_COM_ZEBRA_ATE = 90.0  # m de raio: curva mais fechada que isso ganha zebra nas duas bordas


@dataclass(frozen=True)
class Reta:
    metros: float
    altura_no_fim: float


@dataclass(frozen=True)
class Curva:
    raio: float
    graus: float            # mais = pra direita de quem dirige (no Unreal o giro positivo vai de x pra y)
    altura_no_fim: float


TRECHOS = (
    Reta(650, 0),                # a reta da largada
    Curva(70, 90, 0),            # aberta e rápida, no fim da reta
    Reta(100, 2),
    Curva(18, 180, 3),           # o grampo
    Reta(40, 3),
    Curva(40, -90, 3),
    Curva(50, -40, 2),           # o S
    Curva(50, 40, 1),
    Reta(150, 10),               # a lombada: sobe 9 m...
    Reta(150, 3),                # ...e desce 7
    Curva(25, -90, 3),           # fechada, logo depois da descida
    Reta(80, 6),
    Curva(160, 180, 12),         # a curva longa, subindo
    Reta(158.4, 3),              # a descida
    Curva(60, 90, 0),            # a última, que entra na reta
    Reta(5.3, 0),
)


def suave(fracao):
    """De 0 a 1 começando e terminando plano: a pista não quebra onde um trecho emenda no outro."""
    return 0.5 - 0.5 * np.cos(np.pi * fracao)


def pontos_do_trecho(trecho, ponto, rumo):
    """Os pontos de um trecho (sem o primeiro, que é o último do anterior) e o rumo no fim dele."""
    if isinstance(trecho, Reta):
        quantos = max(1, round(trecho.metros / PASSO))
        andado = np.arange(1, quantos + 1) * (trecho.metros / quantos)
        return ponto + np.outer(andado, (math.cos(rumo), math.sin(rumo))), rumo
    giro = math.radians(trecho.graus)
    quantos = max(2, round(trecho.raio * abs(giro) / PASSO))
    rumos = rumo + giro * np.arange(1, quantos + 1) / quantos
    lado = math.copysign(trecho.raio, giro)                 # o centro fica do lado pra onde a curva vira
    centro = ponto + lado * np.array((-math.sin(rumo), math.cos(rumo)))
    return centro + lado * np.column_stack((np.sin(rumos), -np.cos(rumos))), rumo + giro


@dataclass
class Pista:
    meio: np.ndarray          # [ponto] = (x, y, z), a volta inteira, sem repetir o primeiro no fim
    rumo: np.ndarray          # [ponto] = (x, y) de comprimento 1, pra onde a pista vai
    pro_lado: np.ndarray      # [ponto] = (x, y) de comprimento 1, da borda esquerda pra direita (de quem dirige)
    metros: np.ndarray        # [ponto] = quanto já andou desde a largada
    raio_da_curva: np.ndarray  # [ponto] = raio do trecho (infinito na reta)

    @property
    def volta(self):
        return float(self.metros[-1] + np.linalg.norm(self.meio[0, :2] - self.meio[-1, :2]))


def monta_a_pista(trechos=TRECHOS):
    ponto, rumo, altura = np.zeros(2), 0.0, 0.0
    planos, alturas, raios = [ponto[None, :]], [np.zeros(1)], [np.array([np.inf])]
    for trecho in trechos:
        novos, rumo = pontos_do_trecho(trecho, ponto, rumo)
        fracao = np.arange(1, len(novos) + 1) / len(novos)
        alturas.append(altura + (trecho.altura_no_fim - altura) * suave(fracao))
        raios.append(np.full(len(novos), trecho.raio if isinstance(trecho, Curva) else np.inf))
        planos.append(novos)
        ponto, altura = novos[-1], trecho.altura_no_fim
    plano = np.vstack(planos)[:-1]           # o último ponto é a largada de novo
    meio = np.column_stack((plano, np.concatenate(alturas)[:-1]))
    raio = np.concatenate(raios)[:-1]
    frente = np.roll(plano, -1, axis=0) - np.roll(plano, 1, axis=0)
    frente /= np.linalg.norm(frente, axis=1, keepdims=True)
    passos = np.linalg.norm(np.diff(plano, axis=0), axis=1)
    return Pista(meio=meio, rumo=frente, pro_lado=np.column_stack((-frente[:, 1], frente[:, 0])),
                 metros=np.concatenate(([0.0], np.cumsum(passos))), raio_da_curva=raio)


def quanto_falta_pra_fechar(pista):
    """Distância entre o último ponto e a largada: tem que ser um passo só."""
    return float(np.linalg.norm(pista.meio[-1, :2] - pista.meio[0, :2]))
