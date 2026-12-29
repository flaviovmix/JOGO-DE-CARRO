"""O chão em volta da Avenida das Américas (etapa 4: morros, vegetação e relevo), por cima da geografia de verdade
(relevo_da_regiao.py):

  perto    a faixa que acompanha a pista, das calçadas até uns 250 m: rente à rua até onde vão as ruas que
           saem (60 m), e daí o relevo de verdade; nos túneis, o morro de verdade por cima do tubo; embaixo das
           pontes, o chão desce até a água
  longe    o relevo da região inteira, de 60 em 60 m: as montanhas, as lagoas e o mar; embaixo da faixa de
           perto ele fica escondido, um pouco abaixo dela
  agua     o mar e as lagoas, um plano só no nível da água, até o horizonte

Até a etapa 3 era um campo verde liso com um morro de 20 m em cima de cada túnel.

Só usa numpy.
"""
from dataclasses import dataclass

import numpy as np

from faz_a_pista import Parte, normais_pra_cima, parte_da_grade
from relevo_da_regiao import NIVEL_DA_AGUA, suave

CHAO_DE_CADA_LADO = (6.5, 9.0, 15.0, 25.0, 40.0, 60.0, 75.0, 95.0, 120.0, 150.0, 190.0, 240.0)   # m do meio
CHAO_ABAIXO_DA_ESTRADA = 0.06
GRAMA_DEPOIS_DA_CALCADA = 2.5       # m: a segunda coluna do chão, logo depois da borda da calçada
CHAO_ATE_A_CURVA = 0.95             # do raio: do lado de dentro da curva o chão não passa do meio dela
COLUNAS_SEPARADAS_POR = 0.5         # m no mínimo entre duas distâncias do chão
RELEVO_COMECA_DEPOIS_DA_CALCADA = 65.0     # m: até aqui o chão é o da rua (as ruas que saem vão até 60 m)
RELEVO_INTEIRO_DEPOIS_DA_CALCADA = 160.0
# m depois da boca: dali pra dentro, em cima do tubo é o morro. Com 60 m o morro subia aos poucos e abria um
# rasgo em cima da boca (foto de 25/11/2026); assim a encosta fica cortada atrás da fachada.
RELEVO_SOBE_DENTRO_DO_TUNEL_EM = 4.0
TETO_DO_TUBO = 7.0                  # m acima da pista (o TUBO do faz_a_avenida.py)
MORRO_EM_CIMA_DO_TUBO = 2.0         # m de terra no mínimo por cima do tubo
PONTE_ACIMA_DO_CHAO = 2.0           # m: embaixo da ponte o chão fica pelo menos isso abaixo da pista
PASSO_DE_LONGE = 60.0               # m
LONGE_ESCONDIDO_ABAIXO = 25.0       # m abaixo do relevo, onde a faixa de perto cobre com folga
LONGE_NA_BEIRA_ABAIXO = 2.0         # m abaixo, na beira da faixa de perto
BEIRA_DA_FAIXA = 1.5                # passos de longe: a beira da faixa de perto, onde o longe só desce um pouco
SAIA_DA_REGIAO = -40.0              # m: a borda da região desce pra debaixo da água, sem paredão no horizonte
AGUA_ALEM_DA_REGIAO = 40000.0       # m de água além da caixa da região, pra todo lado
PASSO_DA_BUSCA = 5                  # pontos da pista: a busca do ponto mais perto anda de 10 em 10 m
BUSCA_EM_BLOCOS_DE = 1000           # pontos por vez: 1000 x 2500 distâncias são uns 40 MB


@dataclass
class ChaoDePerto:
    parte: Parte
    bordas: np.ndarray      # [ponto][lado] m do meio até a beira de fora da calçada: [:, 0] à esquerda, [:, 1] à direita
    ate_onde: np.ndarray    # [ponto][lado] m do meio até onde a faixa vai


def dentro_de_tunel(avenida):
    dentro = np.zeros(len(avenida.pista.meio), dtype=bool)
    for tunel in avenida.tuneis:
        dentro[tunel.de:tunel.ate + 1] = True
    return dentro


def metros_dentro_do_tunel(avenida):
    """[ponto] quantos metros dentro do túnel, contados da boca mais perto (0 fora dele)."""
    metros = np.zeros(len(avenida.pista.meio))
    andado = avenida.pista.metros
    for tunel in avenida.tuneis:
        trecho = slice(tunel.de, tunel.ate + 1)
        metros[trecho] = np.minimum(andado[trecho] - andado[tunel.de], andado[tunel.ate] - andado[trecho])
    return metros


def distancias_do_chao(avenida, lado, borda):
    """[ponto][coluna]: começa na borda da calçada [ponto] e segue CHAO_DE_CADA_LADO, apertado do lado de
    dentro das curvas pra não passar do meio delas."""
    distancias = np.tile(np.asarray(CHAO_DE_CADA_LADO), (len(avenida.pista.meio), 1))
    raio = avenida.pista.raio_da_curva
    rumo = np.unwrap(np.arctan2(avenida.pista.rumo[:, 1], avenida.pista.rumo[:, 0]))
    vira_pra_esse_lado = np.sign(np.gradient(rumo)) == lado
    limite = np.where(vira_pra_esse_lado, CHAO_ATE_A_CURVA * raio, np.inf)
    limite = np.lib.stride_tricks.sliding_window_view(np.pad(limite, 150, mode="edge"), 301).min(axis=1)
    distancias = np.minimum(distancias, np.maximum(limite[:, None], CHAO_DE_CADA_LADO[1]))
    distancias[:, 0] = np.maximum(distancias[:, 0], borda)
    distancias[:, 1] = np.maximum(distancias[:, 1], borda + GRAMA_DEPOIS_DA_CALCADA)
    for coluna in range(1, distancias.shape[1]):     # duas colunas no mesmo lugar dão triângulo sem normal
        distancias[:, coluna] = np.maximum(distancias[:, coluna], distancias[:, coluna - 1] + COLUNAS_SEPARADAS_POR)
    return distancias


def quanto_de_relevo(avenida, distancias, borda):
    """[ponto][coluna] de 0 (o chão da rua) a 1 (o relevo de verdade)."""
    depois_da_calcada = distancias - borda[:, None]
    relevo = suave(depois_da_calcada, RELEVO_COMECA_DEPOIS_DA_CALCADA, RELEVO_INTEIRO_DEPOIS_DA_CALCADA)
    no_tunel = suave(metros_dentro_do_tunel(avenida), 0.0, RELEVO_SOBE_DENTRO_DO_TUNEL_EM)
    relevo = np.maximum(relevo, no_tunel[:, None])
    na_ponte = np.clip(avenida.ponte, 0, 1)
    return np.maximum(relevo, na_ponte[:, None])


def com_terra_por_cima_do_tubo(alturas, pista):
    return np.maximum(alturas, pista + TETO_DO_TUBO + MORRO_EM_CIMA_DO_TUBO)


def alturas_do_chao(avenida, regiao, plano, distancias, borda):
    """[ponto][coluna]: a mistura do chão da rua com o relevo; por cima do tubo, terra de sobra."""
    rua = avenida.chao[:, None] - CHAO_ABAIXO_DA_ESTRADA
    relevo = quanto_de_relevo(avenida, distancias, borda)
    alturas = rua + (regiao.altura.no_ponto(plano) - CHAO_ABAIXO_DA_ESTRADA - rua) * relevo
    tunel = dentro_de_tunel(avenida)
    pista = avenida.pista.meio[:, 2:3]
    # Dentro do túnel o chão inteiro fica por cima do tubo. Até a etapa 3 as duas primeiras colunas ficavam na
    # altura da rua, e o paredão delas até o morro virava duas faixas de pedra subindo o morro (foto de 25/11/2026).
    alturas[tunel] = com_terra_por_cima_do_tubo(alturas[tunel], pista[tunel])
    return alturas


def faz_a_tampa_do_tunel(avenida, regiao, tunel, bordas):
    """A terra por cima do tubo, entre as duas primeiras colunas do chão (a beira da rua, 7 m no túnel). Sem ela,
    o morro tinha um vão aberto em cima do túnel (foto de 25/11/2026); só até 6,5 m ficava uma fresta."""
    linhas = np.arange(tunel.de, tunel.ate + 1)
    esquerda, direita = (np.maximum(borda[linhas], CHAO_DE_CADA_LADO[0]) for borda in bordas)
    de_lado = np.column_stack((-esquerda, (direita - esquerda) / 2, direita))
    pista = avenida.pista
    plano = pista.meio[linhas, None, :2] + de_lado[..., None] * pista.pro_lado[linhas, None, :]
    alturas = com_terra_por_cima_do_tubo(regiao.altura.no_ponto(plano) - CHAO_ABAIXO_DA_ESTRADA, pista.meio[linhas, 2:3])
    pontos = np.concatenate((plano, alturas[..., None]), axis=2)
    return parte_da_grade("Terreno", pontos, normais_pra_cima(pontos), plano)


def faz_um_lado_do_chao(avenida, regiao, lado, borda):
    distancias = distancias_do_chao(avenida, lado, borda)
    plano = avenida.pista.meio[:, None, :2] + lado * distancias[..., None] * avenida.pista.pro_lado[:, None, :]
    pontos = np.concatenate((plano, alturas_do_chao(avenida, regiao, plano, distancias, borda)[..., None]), axis=2)
    return parte_da_grade("Terreno", pontos, normais_pra_cima(pontos), plano), distancias[:, -1]


def faz_o_chao_embaixo_da_pista(avenida, regiao, bordas):
    """O chão por baixo da rua, de uma calçada à outra: só aparece embaixo das pontes, onde desce até o relevo
    (a água do canal) sem encostar na pista."""
    esquerda, direita = bordas
    lados = np.column_stack((-esquerda, np.zeros(len(esquerda)), direita))
    plano = avenida.pista.meio[:, None, :2] + lados[..., None] * avenida.pista.pro_lado[:, None, :]
    rua = avenida.chao[:, None] - CHAO_ABAIXO_DA_ESTRADA
    embaixo_da_ponte = np.minimum(regiao.altura.no_ponto(plano), avenida.pista.meio[:, 2:3] - PONTE_ACIMA_DO_CHAO)
    na_ponte = np.clip(avenida.ponte, 0, 1)[:, None]
    alturas = rua + (embaixo_da_ponte - rua) * na_ponte
    pontos = np.concatenate((plano, alturas[..., None]), axis=2)
    return parte_da_grade("Terreno", pontos, normais_pra_cima(pontos), plano)


def faz_o_chao_de_perto(avenida, regiao, bordas):
    """bordas: até onde vai a rua de cada lado, em metros do meio (positivos)."""
    esquerda, ate_a_esquerda = faz_um_lado_do_chao(avenida, regiao, -1, bordas[0])
    direita, ate_a_direita = faz_um_lado_do_chao(avenida, regiao, 1, bordas[1])
    embaixo = faz_o_chao_embaixo_da_pista(avenida, regiao, bordas)
    tampas = [faz_a_tampa_do_tunel(avenida, regiao, tunel, bordas) for tunel in avenida.tuneis]
    parte = Parte("Terreno", np.vstack([esquerda.cantos, direita.cantos, embaixo.cantos] + [t.cantos for t in tampas]))
    return ChaoDePerto(parte, np.column_stack(bordas), np.column_stack((ate_a_esquerda, ate_a_direita)))


# --- o relevo de longe ----------------------------------------------------------------------------------------

def ponto_da_pista_mais_perto(avenida, xy):
    """[ponto] o número do ponto da pista mais perto de cada (x, y), procurando de PASSO_DA_BUSCA em PASSO_DA_BUSCA."""
    amostra = avenida.pista.meio[::PASSO_DA_BUSCA, :2]
    mais_perto = np.empty(len(xy), dtype=int)
    for comeco in range(0, len(xy), BUSCA_EM_BLOCOS_DE):
        bloco = xy[comeco:comeco + BUSCA_EM_BLOCOS_DE]
        distancia = ((bloco[:, None, :] - amostra[None, :, :]) ** 2).sum(axis=2)
        mais_perto[comeco:comeco + BUSCA_EM_BLOCOS_DE] = distancia.argmin(axis=1) * PASSO_DA_BUSCA
    return mais_perto


def quanto_fica_dentro_da_faixa(avenida, xy, ate_onde):
    """[ponto] quantos metros cada (x, y) está pra dentro da beira da faixa de perto (negativo: fora dela)."""
    pista = avenida.pista
    perto = ponto_da_pista_mais_perto(avenida, xy)
    de_la = xy - pista.meio[perto, :2]
    de_lado = np.einsum("ij,ij->i", de_la, pista.pro_lado[perto])
    pra_frente = np.einsum("ij,ij->i", de_la, pista.rumo[perto])
    lado = (de_lado > 0).astype(int)
    dentro = ate_onde[perto, lado] - np.abs(de_lado)
    passou_da_ponta = ((perto == 0) & (pra_frente < 0)) | ((perto >= len(pista.meio) - PASSO_DA_BUSCA) & (pra_frente > 0))
    return np.where(passou_da_ponta, -np.inf, dentro)


def faz_o_relevo_de_longe(avenida, regiao, ate_onde):
    """A grade do relevo de longe: embaixo da faixa de perto ele desce pra não aparecer por cima dela."""
    x = np.arange(regiao.x_de, regiao.x_ate, PASSO_DE_LONGE)
    y = np.arange(regiao.y_de, regiao.y_ate, PASSO_DE_LONGE)
    plano = np.stack(np.meshgrid(x, y), axis=2)
    alturas = regiao.altura.no_ponto(plano)
    dentro = quanto_fica_dentro_da_faixa(avenida, plano.reshape(-1, 2), ate_onde).reshape(alturas.shape)
    alturas -= np.where(dentro > BEIRA_DA_FAIXA * PASSO_DE_LONGE, LONGE_ESCONDIDO_ABAIXO,
                        np.where(dentro > 0, LONGE_NA_BEIRA_ABAIXO, 0.0))
    alturas[[0, -1], :] = SAIA_DA_REGIAO
    alturas[:, [0, -1]] = SAIA_DA_REGIAO
    pontos = np.concatenate((plano, alturas[..., None]), axis=2)
    return parte_da_grade("Terreno", pontos, normais_pra_cima(pontos), plano)


def faz_a_agua(regiao):
    x = np.array((regiao.x_de - AGUA_ALEM_DA_REGIAO, regiao.x_ate + AGUA_ALEM_DA_REGIAO))
    y = np.array((regiao.y_de - AGUA_ALEM_DA_REGIAO, regiao.y_ate + AGUA_ALEM_DA_REGIAO))
    plano = np.stack(np.meshgrid(x, y), axis=2)
    pontos = np.concatenate((plano, np.full(plano.shape[:2] + (1,), NIVEL_DA_AGUA)), axis=2)
    normais = np.zeros_like(pontos)
    normais[..., 2] = 1.0
    return parte_da_grade("Agua", pontos, normais, plano)
