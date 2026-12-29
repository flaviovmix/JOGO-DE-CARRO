"""A pintura do chão da Avenida das Américas (etapa 3, 24/11/2026), na malha av-pintura: em cada pista, a linha
contínua das duas bordas e as linhas tracejadas entre as faixas; em cada cruzamento, a faixa de pedestre dos
dois lados da rua e a linha de retenção antes dela, no sentido de quem chega. O BRT ganha só a linha das
bordas (sem ela, na foto, o corredor parecia calçada).

Tracejado de 4 m com 8 m de espaço, como nas vias de 60 a 80 km/h; faixa de pedestre com listras de 0,5 m.

Só usa numpy.
"""
import numpy as np

from grade_da_avenida import chapa_deitada, junta, tira_deitada

ACIMA_DO_ASFALTO = 0.02             # m
LINHA = 0.15                        # m de largura de cada linha
BORDA_PRA_DENTRO = 0.3              # m da beira do asfalto até a linha da borda
TRACO, CICLO_DO_TRACO = 4.0, 12.0   # m
ZEBRA_COMPRIDA = 4.0                # m ao longo da pista
LISTRA = 0.5                        # m de listra e 0,5 de espaço
LONGE_DO_CRUZAMENTO = 1.0           # m entre a rua que cruza e a faixa de pedestre
RETENCAO_ANTES_DA_ZEBRA = 1.6       # m
RETENCAO_GROSSURA = 0.4             # m
SEM_TRACO_PERTO_DO_CRUZAMENTO = 4   # pontos da pista além da zebra
LARGURA_PRA_PINTAR = 2.0            # m: asfalto mais estreito que isso fica sem pintura
ACOSTAMENTO_DE_CADA_PISTA = {"pista-do-jogo": 0.5}
ACOSTAMENTO_DAS_OUTRAS = 0.3
MATERIAL = "Pintura"


def linhas_dos_cruzamentos(perfil, tira, quantas):
    """[ponto] True perto dos cruzamentos dessa pista: ali não tem tracejado nem borda."""
    perto = np.zeros(quantas, dtype=bool)
    sobra = round(ZEBRA_COMPRIDA / 2) + SEM_TRACO_PERTO_DO_CRUZAMENTO
    for cruzamento in (c for c in perfil.cruzamentos if c.tira == tira.nome):
        perto[max(0, cruzamento.de - sobra):cruzamento.ate + sobra + 1] = True
    return perto


def uma_linha(avenida, centro, altura, fica):
    lados = np.column_stack((centro - LINHA / 2, centro + LINHA / 2))
    return tira_deitada(avenida, MATERIAL, lados, np.column_stack((altura, altura)), fica)


def bordas(avenida, tira, altura, fica):
    return [uma_linha(avenida, tira.esquerda + BORDA_PRA_DENTRO, altura, fica),
            uma_linha(avenida, tira.direita - BORDA_PRA_DENTRO, altura, fica)]


def tracejados(avenida, tira, altura, fica):
    """As linhas entre as faixas: k de 1 até faixas - 1, cada uma na sua fração da largura útil."""
    acostamento = ACOSTAMENTO_DE_CADA_PISTA.get(tira.nome, ACOSTAMENTO_DAS_OUTRAS)
    faixas = np.maximum(np.nan_to_num(tira.faixas), 1)
    util = tira.largura() - 2 * acostamento
    no_traco = np.mod(avenida.pista.metros, CICLO_DO_TRACO) < TRACO - 0.01
    no_traco &= faixas == np.append(faixas[1:], faixas[-1])
    partes = []
    for numero in range(1, int(faixas.max())):
        centro = tira.esquerda + acostamento + util * numero / faixas
        partes.append(uma_linha(avenida, centro, altura, fica & no_traco & (numero < faixas)))
    return partes


def zebra(avenida, tira, de, ate, altura):
    """Faixa de pedestre entre dois pontos da pista: listras ao longo da pista, lado a lado."""
    largura = np.median(tira.largura()[de:ate + 1]) - 2 * BORDA_PRA_DENTRO
    listras = max(1, int(largura // (2 * LISTRA)))
    fracoes = np.linspace(0.0, 1.0, 2 * listras)
    linhas = np.arange(len(avenida.pista.meio))
    lados = tira.esquerda[:, None] + BORDA_PRA_DENTRO + fracoes[None, :] * largura
    alturas = np.repeat(altura[:, None], len(fracoes), axis=1)
    fica_linha = (linhas >= de) & (linhas <= ate)
    uma_sim_uma_nao = np.arange(len(fracoes) - 1) % 2 == 0
    return tira_deitada(avenida, MATERIAL, lados, alturas, fica_linha, uma_sim_uma_nao)


def retencao(avenida, tira, linha, sentido, altura):
    """A linha de retenção atravessada, antes da faixa de pedestre de quem chega."""
    metro = avenida.pista.metros[linha] - sentido * RETENCAO_ANTES_DA_ZEBRA
    metros = (metro, metro - sentido * RETENCAO_GROSSURA)
    lados = (tira.esquerda[linha] + BORDA_PRA_DENTRO, tira.direita[linha] - BORDA_PRA_DENTRO)
    return chapa_deitada(avenida, MATERIAL, sorted(metros), lados, altura[linha])


def faixa_de_pedestre_sozinha(avenida, tira, linha, comprida, altura):
    """A zebra centrada no ponto da faixa de pedestre e a retenção antes dela, no sentido da pista."""
    ultima = len(avenida.pista.meio) - 1
    de, ate = max(0, linha - comprida // 2), min(ultima, linha + comprida - comprida // 2)
    chegada = de if tira.sentido > 0 else ate
    return [zebra(avenida, tira, de, ate, altura), retencao(avenida, tira, chegada, tira.sentido, altura)]


def cruzamentos_da_pista(avenida, perfil, tira, altura):
    """Zebra antes e depois de cada cruzamento; retenção antes da zebra de quem chega."""
    passo = avenida.pista.metros[1] - avenida.pista.metros[0]
    comprida = round(ZEBRA_COMPRIDA / passo)
    longe = max(1, round(LONGE_DO_CRUZAMENTO / passo))
    ultima = len(avenida.pista.meio) - 1
    partes = []
    for cruzamento in (c for c in perfil.cruzamentos if c.tira == tira.nome):
        if cruzamento.so_pedestre:
            partes += faixa_de_pedestre_sozinha(avenida, tira, cruzamento.de, comprida, altura)
            continue
        antes = (max(0, cruzamento.de - longe - comprida), max(0, cruzamento.de - longe))
        depois = (min(ultima, cruzamento.ate + longe), min(ultima, cruzamento.ate + longe + comprida))
        partes += [zebra(avenida, tira, *antes, altura), zebra(avenida, tira, *depois, altura)]
        chegada = antes[0] if tira.sentido > 0 else depois[1]
        partes.append(retencao(avenida, tira, chegada, tira.sentido, altura))
    return partes


def faz_a_pintura(avenida, perfil):
    partes = []
    quantas = len(avenida.pista.meio)
    for tira in (tira for tira in perfil.tiras if tira.tipo == "brt"):
        altura = tira.altura_esquerda + ACIMA_DO_ASFALTO
        partes += bordas(avenida, tira, altura, tira.largura() > LARGURA_PRA_PINTAR)
    for tira in (tira for tira in perfil.tiras if tira.tipo == "pista"):
        altura = tira.altura_esquerda + ACIMA_DO_ASFALTO
        fica = (tira.largura() > LARGURA_PRA_PINTAR) & ~linhas_dos_cruzamentos(perfil, tira, quantas)
        partes += bordas(avenida, tira, altura, fica) + tracejados(avenida, tira, altura, fica)
        partes += cruzamentos_da_pista(avenida, perfil, tira, altura)
    return {"av-pintura": junta(MATERIAL, partes)}
