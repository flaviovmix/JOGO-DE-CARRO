"""Os caminhos por onde andam os carros das ruas em volta da avenida (a Ayrton Senna que passa por baixo do viaduto, a
Luís Carlos Prestes, a Salvador Allende, as alças): o mapa corta cada rua em dezenas de pedaços, e aqui eles viram linhas compridas.

Só usa numpy.
"""
import numpy as np

COM_TRANSITO = ("motorway", "motorway_link", "trunk", "secondary", "tertiary")
MENOR_ROTA = 170.0                  # m
QUINA_MAIOR = 0.55                  # rad: acima disso não é a mesma rua seguindo
JUNTA = 1.5                         # m entre o fim de uma e o começo da outra


def direcao(a, b):
    v = b - a
    return v / max(np.linalg.norm(v), 1e-6)


def rotas(pedacos):
    """`pedacos` são (via, pontos) já aparados. Devolve [(pontos, largura, faixas)], cada um andando na mão certa."""
    soltos = [(via, pontos) for via, pontos in pedacos if via.mao_unica and via.marcas["highway"] in COM_TRANSITO and len(pontos) > 1]
    comecos = np.array([pontos[0] for _, pontos in soltos])
    fins = np.array([pontos[-1] for _, pontos in soltos])
    seguinte = {i: quem_segue(i, soltos, comecos, fins) for i in range(len(soltos))}
    tem_antes = {k for k in seguinte.values() if k is not None}
    feitas, usados = [], set()
    # Primeiro as que ninguém alimenta; depois o que sobrar (uma volta fechada não tem começo).
    for i in sorted(range(len(soltos)), key=lambda i: i in tem_antes):
        if i in usados:
            continue
        linha, largura, faixas = [], soltos[i][0].largura, soltos[i][0].faixas
        while i is not None and i not in usados:
            usados.add(i)
            via, pontos = soltos[i]
            linha += list(pontos if not linha else pontos[1:])
            largura, faixas = min(largura, via.largura), min(faixas, via.faixas)
            i = seguinte[i]
        linha = np.array(linha)
        if np.linalg.norm(np.diff(linha, axis=0), axis=1).sum() > MENOR_ROTA:
            feitas.append((linha, largura, faixas))
    return feitas


def quem_segue(i, soltos, comecos, fins):
    perto = np.flatnonzero(np.linalg.norm(comecos - fins[i], axis=1) < JUNTA)
    chega = direcao(soltos[i][1][-2], soltos[i][1][-1])
    candidatos = [(float(np.arccos(np.clip(chega @ direcao(soltos[k][1][0], soltos[k][1][1]), -1, 1))) - soltos[k][0].largura * 0.01, k) for k in perto if k != i]
    candidatos = [par for par in candidatos if par[0] < QUINA_MAIOR]
    return min(candidatos)[1] if candidatos else None
