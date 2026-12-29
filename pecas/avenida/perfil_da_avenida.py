"""O corte atravessado da Avenida das Américas (etapa 3, 24/11/2026): em cada ponto da pista, as tiras de uma
calçada à outra, cada uma com as bordas (metros de lado, positivo pra direita de quem dirige) e a altura do
topo nas duas bordas.

Da esquerda pra direita, sempre as mesmas treze tiras; a que não existe naquele trecho fica com largura zero,
encostada na vizinha:

  calçada | lateral Recreio | meio | central Recreio | meio | BRT Recreio | meio (o canteiro central, com as
  estações) | BRT Barra | meio | PISTA DO JOGO | meio | lateral Barra | calçada

"meio" é o que sobra entre duas pistas: canteiro de grama, ou separador de concreto se for estreito. Onde uma rua
cruza a avenida, o meio e a calçada viram asfalto rente ao chão (a tira fica "cortada" ali).

Só usa numpy.
"""
from dataclasses import dataclass, field

import numpy as np

from vizinhas_da_avenida import LARGURA_DA_FAIXA

CALCADA = 3.5                       # m
SOBE_O_CANTEIRO = 0.15              # m acima da pista vizinha: o meio-fio
SOBE_INTEIRO_COM = 0.3              # m de largura: meio mais estreito sobe menos (largura zero não deixa degrau)
SEPARADOR_ATE = 1.5                 # m: meio mais estreito que isso é separador de concreto, não canteiro
FOLGA_ENTRE_PISTAS = 0.6            # m no mínimo entre duas pistas vizinhas
ACOSTAMENTO = 0.5                   # m de asfalto além da última faixa da pista do jogo
MEIA_LARGURA_NO_TUNEL = 7.0         # m: os túneis da etapa 2 continuam com 14 m
ESTREITA_EM = 60.0                  # m depois da boca do túnel a pista chega na largura das faixas
PONTE_DESCOLA_A_PARTIR = 0.05       # m: abaixo disso a pista vizinha fica rente à do jogo
NO_CHAO_ATE = 0.7                   # m acima da rua sem ponte: tira mais alta que isso é ponte, e rua não cruza
CORTE_SOBRA = 2.0                   # m além da rua que cruza, de cada lado
TRAVESSA_A_PISTA_COM = 0.7          # da largura: rua que só encosta na pista não é cruzamento...
CHEGA_NO_MEIO_ATE = 1.0             # m: ...a não ser que chegue no meio dela (no mapa a rua vem partida em duas ali)
JUNTA_CRUZAMENTOS_ATE = 10          # pontos da pista
PLATAFORMA = 4.5                    # m de largura da estação do BRT

ESQUERDA = ("brt-sentido-barra", "brt-sentido-recreio", "central-sentido-recreio", "lateral-sentido-recreio")
DIREITA = ("lateral-sentido-barra",)
SENTIDO = {"central-sentido-recreio": -1, "lateral-sentido-recreio": -1, "lateral-sentido-barra": 1, "pista-do-jogo": 1}


@dataclass
class Tira:
    nome: str
    tipo: str               # "pista", "brt", "meio" ou "calcada"
    esquerda: np.ndarray    # [ponto] m
    direita: np.ndarray
    altura_esquerda: np.ndarray     # [ponto] m, o topo na borda
    altura_direita: np.ndarray
    faixas: np.ndarray = None
    sentido: int = 0
    cortada: np.ndarray = None      # [ponto] uma rua cruza ali
    sobe_esquerda: np.ndarray = None    # [ponto] m: o meio-fio da borda, da pista vizinha até o topo
    sobe_direita: np.ndarray = None

    def __post_init__(self):
        for nome in ("sobe_esquerda", "sobe_direita"):
            if getattr(self, nome) is None:
                setattr(self, nome, np.zeros(len(self.esquerda)))

    def largura(self):
        return self.direita - self.esquerda

    def altura_na_borda_esquerda(self):
        """Onde a tira encosta na vizinha: o topo menos o meio-fio (o meio-fio é rampa, não degrau)."""
        return self.altura_esquerda - self.sobe_esquerda

    def altura_na_borda_direita(self):
        return self.altura_direita - self.sobe_direita


@dataclass
class Cruzamento:
    tira: str               # a pista que a rua atravessa
    de: int                 # pontos da pista ocupados pela rua
    ate: int
    so_pedestre: bool = False   # faixa de pedestre sem rua: uma zebra só, no meio


@dataclass
class Plataforma:
    nome: str
    de: int
    ate: int
    centro: float           # m de lado


@dataclass
class Perfil:
    tiras: list             # da esquerda pra direita
    fora_do_tunel: np.ndarray
    cruzamentos: list = field(default_factory=list)
    plataformas: list = field(default_factory=list)
    travessias: list = field(default_factory=list)      # as ruas que cruzam, pra continuar pra fora da calçada

    def tira(self, nome):
        return next(tira for tira in self.tiras if tira.nome == nome)


def pontos_fora_dos_tuneis(avenida):
    fora = np.ones(len(avenida.pista.meio), dtype=bool)
    for tunel in avenida.tuneis:
        fora[tunel.de:tunel.ate + 1] = False
    fora[[0, -1]] = False
    return fora


def metros_ate_o_tunel(avenida, fora):
    """Quantos metros cada ponto está do túnel mais perto, ao longo da pista."""
    metros = avenida.pista.metros
    dentro = metros[~fora]
    perto = np.searchsorted(dentro, metros).clip(1, len(dentro) - 1)
    return np.minimum(np.abs(metros - dentro[perto - 1]), np.abs(metros - dentro[perto]))


def meia_largura_da_pista(avenida, faixas, fora):
    """Pelas faixas do mapa; perto dos túneis, vai dos 14 m do túnel pra largura de verdade aos poucos."""
    de_verdade = faixas * LARGURA_DA_FAIXA / 2 + ACOSTAMENTO
    fracao = np.clip(metros_ate_o_tunel(avenida, fora) / ESTREITA_EM, 0, 1)
    suave = fracao * fracao * (3 - 2 * fracao)
    return np.where(fora, MEIA_LARGURA_NO_TUNEL + (de_verdade - MEIA_LARGURA_NO_TUNEL) * suave, MEIA_LARGURA_NO_TUNEL)


def base_da_rua(avenida):
    """A altura da rua sem a subida de ponte e viaduto: é ali que passa a rua que cruza no mesmo nível."""
    pista = avenida.pista.meio[:, 2]
    return pista - np.clip(pista - avenida.chao, 0, None) * avenida.ponte


def altura_de_cada_vizinha(avenida, vizinha):
    """Na ponte, a vizinha que também é ponte sobe junto com a pista do jogo; a que não é fica embaixo."""
    pista = avenida.pista.meio[:, 2]
    subida = np.clip(pista - base_da_rua(avenida) - PONTE_DESCOLA_A_PARTIR, 0, None)
    return pista - (1 - np.clip(vizinha.ponte, 0, 1)) * subida


def so_onde_cabe(vizinhas, fora):
    """Onde a vizinha existe de verdade: fora dos túneis, com largura, e o BRT entre a pista do jogo e a central
    (perto do Terminal Alvorada o corredor sai da avenida e passa por fora da central)."""
    existe = {nome: vizinha.existe() & fora & (np.nan_to_num(vizinha.direita - vizinha.esquerda) > 0.05)
              for nome, vizinha in vizinhas.items()}
    central = vizinhas["central-sentido-recreio"]
    for nome in ("brt-sentido-barra", "brt-sentido-recreio"):
        por_fora = existe["central-sentido-recreio"] & (np.nan_to_num(vizinhas[nome].direita) < np.nan_to_num(central.esquerda))
        existe[nome] &= ~por_fora
    return existe


def arruma_um_lado(nomes, vizinhas, existe, alturas, borda_da_pista, altura_da_pista, lado):
    """Põe as vizinhas de um lado em fila a partir da pista do jogo, sem uma passar por cima da outra.
    lado = -1 pra esquerda. A que não existe fica com largura zero, encostada na próxima que existe pra fora."""
    lugares = {}
    limite, altura_do_limite = borda_da_pista.copy(), altura_da_pista.copy()
    for nome in nomes:
        vizinha = vizinhas[nome]
        de_dentro, de_fora = (vizinha.direita, vizinha.esquerda) if lado < 0 else (vizinha.esquerda, vizinha.direita)
        empurra = np.maximum(0, lado * (limite + lado * FOLGA_ENTRE_PISTAS - de_dentro))
        de_dentro, de_fora = de_dentro + lado * empurra, de_fora + lado * empurra
        # Onde nasce ou acaba, sai de dentro da vizinha de dentro (o limite), em vez de surgir no lugar dela.
        de_dentro = limite + vizinha.presenca * (de_dentro - limite)
        de_fora = limite + vizinha.presenca * (de_fora - limite)
        tem = existe[nome]
        lugares[nome] = [np.where(tem, de_dentro, np.nan), np.where(tem, de_fora, np.nan), alturas[nome].copy()]
        limite = np.where(tem, de_fora, limite)
        altura_do_limite = np.where(tem, alturas[nome], altura_do_limite)
    encosta, altura_de_quem_encosta = limite, altura_do_limite
    for nome in reversed(nomes):
        de_dentro, de_fora, altura = lugares[nome]
        tem = existe[nome]
        lugares[nome] = [np.where(tem, de_dentro, encosta), np.where(tem, de_fora, encosta),
                         np.where(tem, altura, altura_de_quem_encosta)]
        encosta = np.where(tem, de_dentro, encosta)
        altura_de_quem_encosta = np.where(tem, altura, altura_de_quem_encosta)
    return lugares, limite, altura_do_limite


def tira_de_pista(nome, tipo, de_um_lado, do_outro, altura, faixas=None):
    esquerda, direita = np.minimum(de_um_lado, do_outro), np.maximum(de_um_lado, do_outro)
    return Tira(nome, tipo, esquerda, direita, altura, altura.copy(), faixas, SENTIDO.get(nome, 0),
                np.zeros(len(altura), dtype=bool))


def tira_do_meio(nome, da_esquerda, da_direita):
    """O que sobra entre duas tiras de pista: sobe o meio-fio, menos se for estreito."""
    largura = np.maximum(da_direita.esquerda - da_esquerda.direita, 0)
    sobe = SOBE_O_CANTEIRO * np.clip(largura / SOBE_INTEIRO_COM, 0, 1)
    return Tira(nome, "meio", da_esquerda.direita.copy(), da_esquerda.direita + largura,
                da_esquerda.altura_direita + sobe, da_direita.altura_esquerda + sobe, cortada=np.zeros(len(largura), dtype=bool),
                sobe_esquerda=sobe, sobe_direita=sobe.copy())


def tira_da_calcada(nome, borda, altura, lado, fora):
    largura = CALCADA * fora
    outra = borda + lado * largura
    sobe = SOBE_O_CANTEIRO * fora
    topo = altura + sobe
    nada = np.zeros(len(borda))
    # O meio-fio fica do lado da pista; do lado de fora a calçada cai em degrau na grama.
    sobe_esquerda, sobe_direita = (nada, sobe) if lado < 0 else (sobe, nada)
    return Tira(nome, "calcada", np.minimum(borda, outra), np.maximum(borda, outra), topo, topo.copy(),
                cortada=np.zeros(len(borda), dtype=bool), sobe_esquerda=sobe_esquerda, sobe_direita=sobe_direita)


def monta_as_tiras(avenida, vizinhanca, fora):
    """As treze tiras, da esquerda pra direita."""
    vizinhas = vizinhanca.vizinhas
    existe = so_onde_cabe(vizinhas, fora)
    alturas = {nome: altura_de_cada_vizinha(avenida, vizinha) for nome, vizinha in vizinhas.items()}
    meia = meia_largura_da_pista(avenida, vizinhanca.faixas_da_pista, fora)
    altura_da_pista = avenida.pista.meio[:, 2]
    esquerda, borda_esquerda, altura_esquerda = arruma_um_lado(ESQUERDA, vizinhas, existe, alturas, -meia, altura_da_pista, -1)
    direita, borda_direita, altura_direita = arruma_um_lado(DIREITA, vizinhas, existe, alturas, meia, altura_da_pista, 1)
    pistas = {nome: tira_de_pista(nome, "brt" if nome.startswith("brt") else "pista", *lugar, vizinhas[nome].faixas)
              for nome, lugar in {**esquerda, **direita}.items()}
    pistas["pista-do-jogo"] = tira_de_pista("pista-do-jogo", "pista", -meia, meia, altura_da_pista, vizinhanca.faixas_da_pista)
    em_fila = [pistas[nome] for nome in reversed(ESQUERDA)] + [pistas["pista-do-jogo"]] + [pistas[nome] for nome in DIREITA]
    tiras = [tira_da_calcada("calcada-esquerda", borda_esquerda, altura_esquerda, -1, fora)]
    for numero, (tira, proxima) in enumerate(zip(em_fila, em_fila[1:]), start=1):
        tiras += [tira, tira_do_meio(f"meio-{numero}", tira, proxima)]
    tiras += [em_fila[-1], tira_da_calcada("calcada-direita", borda_direita, altura_direita, 1, fora)]
    return tiras


def tira_que_tem(tiras, linhas, lado):
    """Pra cada ponto (linha, lado) de uma rua, o número da tira onde ele cai (-1 se cai fora de todas)."""
    qual = np.full(len(linhas), -1)
    for numero, tira in enumerate(tiras):
        dentro = (lado >= tira.esquerda[linhas]) & (lado <= tira.direita[linhas]) & (tira.largura()[linhas] > 0.05)
        qual[dentro & (qual < 0)] = numero
    return qual


def corta_onde_a_rua_passa(tira, linhas, meia_largura, avenida):
    """O meio e a calçada viram asfalto onde a rua passa no chão."""
    topo = (tira.altura_esquerda + tira.altura_direita) / 2
    no_chao = topo - base_da_rua(avenida) < NO_CHAO_ATE
    alcance = int(np.ceil((meia_largura + CORTE_SOBRA) / 2.0))
    for linha in np.unique(linhas):
        if no_chao[linha]:
            tira.cortada[max(0, linha - alcance):linha + alcance + 1] = True


def cruzamento_da_pista(tira, linhas, lado, meia_largura, avenida):
    """A rua atravessa a pista se passa no mesmo nível por quase toda a largura dela; aí vira Cruzamento (zebra
    e retenção)."""
    largura = np.median(tira.largura()[linhas])
    em_ponte = np.median(tira.altura_esquerda[linhas] - base_da_rua(avenida)[linhas]) >= NO_CHAO_ATE
    meio_da_pista = (tira.esquerda[linhas] + tira.direita[linhas]) / 2
    chega_no_meio = np.abs(lado - meio_da_pista).min() < CHEGA_NO_MEIO_ATE
    if em_ponte or (lado.max() - lado.min() < TRAVESSA_A_PISTA_COM * largura and not chega_no_meio):
        return None
    alcance = int(np.ceil(meia_largura / 2.0))
    return Cruzamento(tira.nome, int(linhas.min()) - alcance, int(linhas.max()) + alcance)


def aplica_as_travessias(tiras, travessias, avenida):
    cruzamentos = []
    for travessia in travessias:
        qual = tira_que_tem(tiras, travessia.linha, travessia.lado)
        for numero in np.unique(qual[qual >= 0]):
            tira, destes = tiras[numero], qual == numero
            if tira.tipo in ("meio", "calcada"):
                corta_onde_a_rua_passa(tira, travessia.linha[destes], travessia.meia_largura, avenida)
            elif tira.tipo == "pista":
                cruzamento = cruzamento_da_pista(tira, travessia.linha[destes], travessia.lado[destes],
                                                 travessia.meia_largura, avenida)
                cruzamentos += [cruzamento] if cruzamento else []
    return junta_os_cruzamentos(cruzamentos)


def faixas_de_pedestre(tiras, pedestres, cruzamentos, avenida):
    """Cada faixa de pedestre do mapa em cima de uma pista no chão vira um Cruzamento só de pedestre, a não ser
    que já tenha um cruzamento de rua ali perto (a zebra dele já está pintada)."""
    novas = []
    base = base_da_rua(avenida)
    for pedestre in pedestres:
        qual = tira_que_tem(tiras, np.array([pedestre.linha]), np.array([pedestre.lado]))[0]
        if qual < 0 or tiras[qual].tipo != "pista":
            continue
        tira = tiras[qual]
        if tira.altura_esquerda[pedestre.linha] - base[pedestre.linha] >= NO_CHAO_ATE:
            continue
        perto = any(c.tira == tira.nome and c.de - JUNTA_CRUZAMENTOS_ATE <= pedestre.linha <= c.ate + JUNTA_CRUZAMENTOS_ATE
                    for c in cruzamentos + novas)
        if not perto:
            novas.append(Cruzamento(tira.nome, pedestre.linha, pedestre.linha, so_pedestre=True))
    return cruzamentos + novas


def rebaixa_o_que_foi_cortado(tiras):
    """Onde a rua cruza, o meio e a calçada ficam rentes às pistas do lado, sem meio-fio."""
    for numero, tira in enumerate(tiras):
        if tira.tipo not in ("meio", "calcada"):
            continue
        da_esquerda = tiras[numero - 1].altura_direita if numero > 0 else tiras[numero + 1].altura_esquerda
        da_direita = tiras[numero + 1].altura_esquerda if numero < len(tiras) - 1 else tiras[numero - 1].altura_direita
        tira.altura_esquerda = np.where(tira.cortada, da_esquerda, tira.altura_esquerda)
        tira.altura_direita = np.where(tira.cortada, da_direita, tira.altura_direita)
        tira.sobe_esquerda = np.where(tira.cortada, 0.0, tira.sobe_esquerda)
        tira.sobe_direita = np.where(tira.cortada, 0.0, tira.sobe_direita)


def junta_os_cruzamentos(cruzamentos):
    """Dois cruzamentos colados na mesma pista viram um só (a rua de ida e a de volta, por exemplo)."""
    juntos = []
    for cruzamento in sorted(cruzamentos, key=lambda c: (c.tira, c.de)):
        ultimo = juntos[-1] if juntos else None
        if ultimo and ultimo.tira == cruzamento.tira and cruzamento.de - ultimo.ate <= JUNTA_CRUZAMENTOS_ATE \
                and not ultimo.so_pedestre and not cruzamento.so_pedestre:
            ultimo.ate = max(ultimo.ate, cruzamento.ate)
        else:
            juntos.append(cruzamento)
    return juntos


def plataformas_no_canteiro(estacoes, perfil):
    """Cada estação do BRT no canteiro central; a que não cabe nele fica de fora."""
    canteiro = perfil.tira("meio-3")
    plataformas = []
    for estacao in estacoes:
        linhas = slice(estacao.de, estacao.ate + 1)
        centro = (estacao.lado_de + estacao.lado_ate) / 2
        if np.median(canteiro.largura()[linhas]) >= PLATAFORMA and perfil.fora_do_tunel[linhas].all():
            plataformas.append(Plataforma(estacao.nome, estacao.de, estacao.ate, centro))
    return plataformas


def monta_o_perfil(avenida, vizinhanca):
    fora = pontos_fora_dos_tuneis(avenida)
    tiras = monta_as_tiras(avenida, vizinhanca, fora)
    perfil = Perfil(tiras, fora, travessias=vizinhanca.travessias)
    cruzamentos = aplica_as_travessias(tiras, vizinhanca.travessias, avenida)
    perfil.cruzamentos = faixas_de_pedestre(tiras, vizinhanca.pedestres, cruzamentos, avenida)
    rebaixa_o_que_foi_cortado(tiras)
    perfil.plataformas = plataformas_no_canteiro(vizinhanca.estacoes, perfil)
    return perfil
