"""Arruma os caminhos dos carros das ruas de dentro, juntos: tira os repetidos, apara a ponta das alças e acha onde um cruza o
outro, que é onde o jogo faz um esperar o outro passar.

Só usa numpy.
"""
import numpy as np

from chao_do_detalhe import so_as_quinas

ESTICA_A_PONTA = 4.0                # m: a rua que acaba encostada noutra também conta como cruzamento
PASSO = 2.0                         # m entre os pontos com que uma rota é comparada com as outras
MESMA_RUA = 1.5                     # m: mais perto que isso é a mesma rua, que entrou duas vezes na emenda de duas partes
REPETIDA = 0.6                      # parte da rota que tem que estar em cima da outra
LONGE_DA_OUTRA = 3.4                # m: a alça acaba antes de entrar na rua principal, senão um carro para em cima do outro
MAIOR_APARO = 45.0                  # m
MENOR_ROTA = 60.0
MENOR_DISTANCIA = 14.0              # m: dois cruzamentos do mesmo par mais perto que isso são um só


def em_metros(rota):
    return np.array(rota["p"], dtype=np.float64).reshape(-1, 2) / 10


def em_pontinhos(linha):
    pontos = [a + (b - a) * np.arange(0, 1, PASSO / max(np.linalg.norm(b - a), PASSO))[:, None] for a, b in zip(linha, linha[1:])]
    return np.vstack(pontos + [linha[-1:]])


def longe_de(pontos, linha):
    """De cada ponto até a linha."""
    a, d = linha[:-1][None], np.diff(linha, axis=0)[None]
    t = np.clip(((pontos[:, None] - a) * d).sum(axis=2) / np.maximum((d * d).sum(axis=2), 1e-9), 0, 1)
    return np.linalg.norm(pontos[:, None] - a - d * t[..., None], axis=2).min(axis=1)


def arruma_as_rotas(rotas):
    """As mesmas rotas sem as repetidas e com a ponta das alças aparada."""
    linhas = [em_pontinhos(em_metros(rota)) for rota in rotas]
    por_tamanho = sorted(range(len(rotas)), key=lambda i: -len(linhas[i]))
    ficam = []
    for i in por_tamanho:
        if not any((longe_de(linhas[i], linhas[k]) < MESMA_RUA).mean() > REPETIDA for k in ficam if vizinhas(linhas[i], linhas[k])):
            ficam.append(i)
    arrumadas = []
    for i in sorted(ficam):
        encosta = np.zeros(len(linhas[i]), dtype=bool)
        for k in ficam:
            if k != i and vizinhas(linhas[i], linhas[k]):
                encosta |= longe_de(linhas[i], linhas[k]) < LONGE_DA_OUTRA
        comeco, fim = quanto_aparar(encosta), quanto_aparar(encosta[::-1])
        linha = linhas[i][comeco:len(encosta) - fim]
        if len(linha) * PASSO > MENOR_ROTA:
            arrumadas.append({**rotas[i], "p": np.round(so_as_quinas(linha) * 10).astype(int).reshape(-1).tolist()})
    return arrumadas


def quanto_aparar(encosta):
    """Quantos pontinhos da ponta estão em cima de outra rota."""
    livre = np.flatnonzero(~encosta)
    return int(livre[0]) if len(livre) and livre[0] * PASSO <= MAIOR_APARO else 0


def vizinhas(a, b):
    return bool((a.min(axis=0) - 5 <= b.max(axis=0)).all() and (b.min(axis=0) - 5 <= a.max(axis=0)).all())


def os_cruzamentos(rotas):
    """[[rota, metros nela, outra rota, metros na outra]], com os metros em dm. `rotas` são os itens do detalhe.json."""
    linhas = [estica(em_metros(rota)) for rota in rotas]
    andados = [np.concatenate(([0.0], np.cumsum(np.linalg.norm(np.diff(linha, axis=0), axis=1)))) for linha in linhas]
    caixas = [(linha.min(axis=0) - 2, linha.max(axis=0) + 2) for linha in linhas]
    achados = []
    for i in range(len(linhas)):
        for k in range(i + 1, len(linhas)):
            if (caixas[i][0] <= caixas[k][1]).all() and (caixas[k][0] <= caixas[i][1]).all():
                achados += [[i, round(si * 10), k, round(sk * 10)] for si, sk in cruzam(linhas[i], andados[i], linhas[k], andados[k])]
    return achados


def estica(linha):
    comeco, fim = linha[0] - linha[1], linha[-1] - linha[-2]
    return np.vstack((linha[0] + comeco / max(np.linalg.norm(comeco), 1e-6) * ESTICA_A_PONTA, linha[1:-1], linha[-1] + fim / max(np.linalg.norm(fim), 1e-6) * ESTICA_A_PONTA))


def cruzam(a, andado_a, b, andado_b):
    """Todo segmento de uma com todo segmento da outra: [(metros em a, metros em b)], já sem o que a ponta esticada somou."""
    da, db = np.diff(a, axis=0), np.diff(b, axis=0)
    p, q = a[:-1][:, None, :], b[:-1][None, :, :]
    r, s = da[:, None, :], db[None, :, :]
    det = r[..., 0] * s[..., 1] - r[..., 1] * s[..., 0]
    entre = q - p
    com = np.where(np.abs(det) < 1e-9, np.nan, det)
    with np.errstate(invalid="ignore"):
        t = (entre[..., 0] * s[..., 1] - entre[..., 1] * s[..., 0]) / com
        u = (entre[..., 0] * r[..., 1] - entre[..., 1] * r[..., 0]) / com
        serve = (t >= 0) & (t <= 1) & (u >= 0) & (u <= 1)
    achados = []
    for i, k in zip(*np.nonzero(serve)):
        em_a = andado_a[i] + t[i, k] * np.linalg.norm(da[i]) - ESTICA_A_PONTA
        em_b = andado_b[k] + u[i, k] * np.linalg.norm(db[k]) - ESTICA_A_PONTA
        if all(abs(em_a - outro[0]) > MENOR_DISTANCIA for outro in achados):
            achados.append((float(np.clip(em_a, 0, andado_a[-1] - 2 * ESTICA_A_PONTA)), float(np.clip(em_b, 0, andado_b[-1] - 2 * ESTICA_A_PONTA))))
    return achados
