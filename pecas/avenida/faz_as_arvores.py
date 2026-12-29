"""As árvores da Avenida das Américas (etapa 4): as quatro formas e onde cada cópia fica.

  formas    palmeira, copa (árvore de rua), mata (árvore do morro) e arbusto (restinga e mangue), em
            arvores.glb, cada uma com o tronco e a folha
  lugares   em arvores.json, em centímetros: (x, y, z, giro em graus, tamanho)
              canteiros    palmeiras no canteiro central do BRT e árvores de copa nos outros canteiros largos
              do mapa      as árvores marcadas uma a uma no OpenStreetMap e as fileiras, fora das pistas
              da região    espalhadas pelo tipo de chão até uns 900 m da pista: mata no morro, arbusto na
                           restinga e no mangue, copa rala na grama e na cidade

As formas são simples (poucas faces): no Unreal cada tipo vira um tanque de cópias.

Só usa numpy.
"""
from dataclasses import dataclass

import numpy as np

from faz_a_pista import Parte, parte_da_grade
from faz_o_chao import (CHAO_ABAIXO_DA_ESTRADA, RELEVO_COMECA_DEPOIS_DA_CALCADA, RELEVO_INTEIRO_DEPOIS_DA_CALCADA,
                        dentro_de_tunel, ponto_da_pista_mais_perto)
from relevo_da_regiao import NIVEL_DA_AGUA, TIPOS, suave

SORTEIO = 20261125                  # o mesmo sorteio dá as mesmas árvores a cada rodada
AFUNDA_NO_CHAO = 0.4                # m: a base entra no chão, que entre duas colunas da grade não é exato
LONGE_DA_BEIRA_DO_CANTEIRO = 1.5    # m
CANTEIRO_LARGO_A_PARTIR = 3.5       # m
PALMEIRA_A_CADA = 12.0              # m ao longo do canteiro central
COPA_A_CADA = 16.0                  # m ao longo dos outros canteiros
FILEIRA_A_CADA = 8.0                # m entre duas árvores de uma fileira do mapa
ESPALHA_ATE = 900.0                 # m da pista
FORA_DA_CALCADA = 6.0               # m: as espalhadas começam depois disso, pra não cair na rua que sai
ESPACO_DO_TIPO = {"mata": 9.0, "restinga": 13.0, "mangue": 11.0, "grama": 55.0, "nada": 48.0}    # m entre cópias
FORMA_DO_TIPO = {"mata": "arv-mata", "restinga": "arv-arbusto", "mangue": "arv-arbusto", "grama": "arv-copa",
                 "nada": "arv-copa"}
TAMANHO_DE_CADA_FORMA = {"arv-palmeira": (0.85, 1.15), "arv-copa": (0.75, 1.3), "arv-mata": (0.7, 1.4),
                         "arv-arbusto": (0.6, 1.4)}
LADOS_DO_TRONCO = 7
FOLHAS_DA_PALMEIRA = 12             # com 9 folhas estreitas, de baixo elas pareciam soltas no ar


@dataclass
class Copias:
    forma: str
    lugares: np.ndarray     # [cópia][3] m


# --- as formas ------------------------------------------------------------------------------------------------

def tronco(altura, raio_embaixo, raio_em_cima, entorta=0.0):
    """Um cilindro de LADOS_DO_TRONCO lados, de pé no zero; 'entorta' leva o topo pro lado (m)."""
    alturas = np.linspace(0, altura, 5)
    volta = np.linspace(0, 2 * np.pi, LADOS_DO_TRONCO + 1)
    raio = np.interp(alturas, (0, altura), (raio_embaixo, raio_em_cima))
    deslocado = entorta * (alturas / altura) ** 2
    x = deslocado[:, None] + raio[:, None] * np.cos(volta)[None, :]
    y = raio[:, None] * np.sin(volta)[None, :]
    pontos = np.stack((x, y, np.broadcast_to(alturas[:, None], x.shape)), axis=2)
    normais = np.stack((np.cos(volta)[None, :].repeat(5, 0), np.sin(volta)[None, :].repeat(5, 0), np.zeros(x.shape)), axis=2)
    textura = np.stack(np.broadcast_arrays(alturas[:, None], volta[None, :]), axis=2)
    return parte_da_grade("Tronco", pontos, normais, textura)


def bola(meio, raio, achata, sorteio):
    """Uma copa: esfera de grade, achatada e com o contorno mexido pra não ficar redonda demais."""
    altura_do_ponto, volta = np.meshgrid(np.linspace(0, np.pi, 7), np.linspace(0, 2 * np.pi, 10), indexing="ij")
    direcao = np.stack((np.sin(altura_do_ponto) * np.cos(volta), np.sin(altura_do_ponto) * np.sin(volta),
                        np.cos(altura_do_ponto)), axis=2)
    mexe = 1 + 0.18 * sorteio.uniform(-1, 1, direcao.shape[:2])
    mexe[:, -1] = mexe[:, 0]
    mexe[[0, -1], :] = mexe[[0, -1], :1]
    pontos = np.asarray(meio) + direcao * (raio * mexe)[..., None] * np.array((1.0, 1.0, achata))
    textura = np.stack((volta, altura_do_ponto), axis=2)
    return parte_da_grade("Folha", pontos, direcao, textura)


def folha_de_palmeira(topo, rumo, comprimento, largura):
    """Uma folha que sai do topo do tronco e cai em arco, de dois lados."""
    ao_longo = np.linspace(0, 1, 6)
    frente = np.array((np.cos(rumo), np.sin(rumo), 0.0))
    de_lado = np.array((-np.sin(rumo), np.cos(rumo), 0.0))
    meio = (np.asarray(topo) + ao_longo[:, None] * comprimento * frente
            + (0.9 * ao_longo - 1.6 * ao_longo ** 2)[:, None] * np.array((0, 0, comprimento * 0.5)))
    meia = largura / 2 * np.sin(np.pi * np.clip(ao_longo * 0.9 + 0.1, 0, 1))
    pontos = meio[:, None, :] + np.array((-1.0, 0.0, 1.0))[None, :, None] * meia[:, None, None] * de_lado
    pontos[:, 1, 2] += 0.12                         # o talo no meio, um tico mais alto: a folha fica em V
    normais = np.broadcast_to(np.array((0.0, 0.0, 1.0)), pontos.shape)
    textura = np.stack(np.broadcast_arrays(ao_longo[:, None], np.array((0.0, 0.5, 1.0))[None, :]), axis=2)
    return parte_da_grade("Folha", pontos, normais, textura)


def junta(partes, material):
    escolhidas = [parte.cantos for parte in partes if parte.material == material]
    return Parte(material, np.vstack(escolhidas))


def forma_da_palmeira(sorteio):
    altura = 11.0
    partes = [tronco(altura, 0.26, 0.17, entorta=0.6)]
    topo = (0.6, 0.0, altura)
    partes.append(bola((0.6, 0.0, altura + 0.2), 0.7, 0.9, sorteio))      # o tufo de onde saem as folhas
    for numero in range(FOLHAS_DA_PALMEIRA):
        rumo = numero * 2 * np.pi / FOLHAS_DA_PALMEIRA + sorteio.uniform(-0.15, 0.15)
        partes.append(folha_de_palmeira(topo, rumo, sorteio.uniform(3.6, 4.4), 1.5))
    return [junta(partes, "Tronco"), junta(partes, "Folha")]


def forma_da_copa(sorteio):
    partes = [tronco(4.0, 0.22, 0.14)]
    for meio, raio in (((0, 0, 5.2), 2.6), ((1.3, 0.6, 4.6), 1.9), ((-1.1, -0.9, 4.8), 2.0)):
        partes.append(bola(meio, raio, 0.75, sorteio))
    return [junta(partes, "Tronco"), junta(partes, "Folha")]


def forma_da_mata(sorteio):
    partes = [tronco(7.0, 0.3, 0.18), bola((0, 0, 8.5), 3.4, 0.7, sorteio), bola((0.8, 0.5, 10.2), 2.2, 0.8, sorteio)]
    return [junta(partes, "Tronco"), junta(partes, "Folha")]


def forma_do_arbusto(sorteio):
    partes = [tronco(0.8, 0.1, 0.07), bola((0, 0, 1.1), 1.4, 0.65, sorteio)]
    return [junta(partes, "Tronco"), junta(partes, "Folha")]


def faz_as_formas():
    sorteio = np.random.default_rng(SORTEIO)
    return {"arv-palmeira": forma_da_palmeira(sorteio), "arv-copa": forma_da_copa(sorteio),
            "arv-mata": forma_da_mata(sorteio), "arv-arbusto": forma_do_arbusto(sorteio)}


# --- os lugares -----------------------------------------------------------------------------------------------

def canteiros(perfil):
    """(tira, é o central do BRT) de cada canteiro: as tiras do meio entre duas pistas."""
    tiras = perfil.tiras
    resultado = []
    for numero in range(1, len(tiras) - 1):
        if tiras[numero].tipo == "meio":
            central = tiras[numero - 1].nome == "brt-sentido-recreio" and tiras[numero + 1].nome == "brt-sentido-barra"
            resultado.append((tiras[numero], central))
    return resultado


def linhas_sem_estacao(perfil, quantas):
    livre = np.ones(quantas, dtype=bool)
    for plataforma in perfil.plataformas:
        livre[plataforma.de:plataforma.ate + 1] = False
    return livre


def arvores_de_um_canteiro(avenida, tira, a_cada, livre, sorteio):
    pista = avenida.pista
    passo = max(1, round(a_cada / (pista.metros[1] - pista.metros[0])))
    linhas = np.arange(passo // 2, len(pista.meio), passo)
    largura = tira.largura()[linhas]
    fica = (largura >= CANTEIRO_LARGO_A_PARTIR) & livre[linhas] & ~tira.cortada[linhas] & ~dentro_de_tunel(avenida)[linhas]
    linhas, largura = linhas[fica], largura[fica]
    folga = np.maximum(largura / 2 - LONGE_DA_BEIRA_DO_CANTEIRO, 0)
    de_lado = (tira.esquerda[linhas] + tira.direita[linhas]) / 2 + sorteio.uniform(-1, 1, len(linhas)) * folga
    plano = pista.meio[linhas, :2] + de_lado[:, None] * pista.pro_lado[linhas]
    altura = (tira.altura_esquerda[linhas] + tira.altura_direita[linhas]) / 2
    return np.column_stack((plano, altura))


def arvores_dos_canteiros(avenida, perfil, sorteio):
    livre = linhas_sem_estacao(perfil, len(avenida.pista.meio))
    palmeiras, copas = [], []
    for tira, central in canteiros(perfil):
        if central:
            palmeiras.append(arvores_de_um_canteiro(avenida, tira, PALMEIRA_A_CADA, livre, sorteio))
        else:
            copas.append(arvores_de_um_canteiro(avenida, tira, COPA_A_CADA, livre, sorteio))
    return [Copias("arv-palmeira", np.vstack(palmeiras)), Copias("arv-copa", np.vstack(copas))]


def pontos_das_fileiras(avenida, fileiras):
    pontos = []
    for fileira in fileiras:
        xy = avenida.do_mapa(fileira)
        andado = np.concatenate(([0.0], np.cumsum(np.linalg.norm(np.diff(xy, axis=0), axis=1))))
        a_cada = np.arange(0, andado[-1] + 0.1, FILEIRA_A_CADA)
        pontos.append(np.column_stack([np.interp(a_cada, andado, xy[:, eixo]) for eixo in range(2)]))
    return pontos


def onde_cai_na_rua(avenida, perfil, xy):
    """[ponto] (linha da pista, metros de lado, a tira em que cai ou None) de cada (x, y)."""
    pista = avenida.pista
    linhas = ponto_da_pista_mais_perto(avenida, xy)
    de_lado = np.einsum("ij,ij->i", xy - pista.meio[linhas, :2], pista.pro_lado[linhas])
    tiras = [next((tira for tira in perfil.tiras if tira.esquerda[l] <= lado <= tira.direita[l]), None)
             for l, lado in zip(linhas, de_lado)]
    return linhas, de_lado, tiras


def arvores_do_mapa(avenida, perfil, regiao, chao_de_perto, arvores):
    """As árvores do OpenStreetMap que caem no canteiro, na calçada ou fora da rua (nunca numa pista)."""
    soltas = [avenida.do_mapa(arvores["soltas"])] if arvores["soltas"] else []
    xy = np.vstack(soltas + pontos_das_fileiras(avenida, arvores["fileiras"]))
    linhas, de_lado, tiras = onde_cai_na_rua(avenida, perfil, xy)
    fica = np.array([tira is None or tira.tipo in ("meio", "calcada") for tira in tiras]) & ~dentro_de_tunel(avenida)[linhas]
    altura = altura_do_chao_em(avenida, regiao, chao_de_perto, xy, linhas, de_lado)
    for numero, (linha, tira) in enumerate(zip(linhas, tiras)):
        if tira is not None:
            altura[numero] = (tira.altura_esquerda[linha] + tira.altura_direita[linha]) / 2
    return Copias("arv-copa", np.column_stack((xy, altura))[fica])


def candidatos_espalhados(avenida, espaco, sorteio):
    """Pontos numa grade com sorteio dentro de cada casa, na caixa da pista mais ESPALHA_ATE pra todo lado."""
    meio = avenida.pista.meio[:, :2]
    menor, maior = meio.min(axis=0) - ESPALHA_ATE, meio.max(axis=0) + ESPALHA_ATE
    x, y = np.meshgrid(np.arange(menor[0], maior[0], espaco), np.arange(menor[1], maior[1], espaco))
    return np.column_stack((x.ravel(), y.ravel())) + sorteio.uniform(0, espaco, (x.size, 2))


def do_tipo(regiao, xy, tipo):
    linha = ((xy[:, 1] - regiao.chao.y0) / regiao.chao.passo).astype(int).clip(0, regiao.chao.valores.shape[0] - 1)
    coluna = ((xy[:, 0] - regiao.chao.x0) / regiao.chao.passo).astype(int).clip(0, regiao.chao.valores.shape[1] - 1)
    return regiao.chao.valores[linha, coluna] == TIPOS.index(tipo)


def altura_do_chao_em(avenida, regiao, chao_de_perto, xy, linhas, de_lado):
    """A altura do chão como a faixa de perto faz fora de túnel e de ponte (a rua misturada com o relevo);
    fora da faixa, o relevo."""
    lado = (de_lado > 0).astype(int)
    distancia = np.abs(de_lado)
    depois_da_calcada = distancia - chao_de_perto.bordas[linhas, lado]
    relevo = suave(depois_da_calcada, RELEVO_COMECA_DEPOIS_DA_CALCADA, RELEVO_INTEIRO_DEPOIS_DA_CALCADA)
    rua = avenida.chao[linhas] - CHAO_ABAIXO_DA_ESTRADA
    do_relevo = regiao.altura.no_ponto(xy)
    dentro = distancia < chao_de_perto.ate_onde[linhas, lado]
    return np.where(dentro, rua + (do_relevo - rua) * relevo, do_relevo)


def arvores_espalhadas(avenida, regiao, chao_de_perto, tipo, sorteio):
    xy = candidatos_espalhados(avenida, ESPACO_DO_TIPO[tipo], sorteio)
    xy = xy[do_tipo(regiao, xy, tipo)]
    linhas = ponto_da_pista_mais_perto(avenida, xy)
    de_la = xy - avenida.pista.meio[linhas, :2]
    de_lado = np.einsum("ij,ij->i", de_la, avenida.pista.pro_lado[linhas])
    lado = (de_lado > 0).astype(int)
    perto_o_bastante = np.linalg.norm(de_la, axis=1) < ESPALHA_ATE
    fora_da_rua = np.abs(de_lado) > chao_de_perto.bordas[linhas, lado] + FORA_DA_CALCADA
    longe_do_tunel_e_da_ponte = ~dentro_de_tunel(avenida)[linhas] & (avenida.ponte[linhas] < 0.01)
    fica = perto_o_bastante & fora_da_rua & longe_do_tunel_e_da_ponte
    xy, linhas, de_lado = xy[fica], linhas[fica], de_lado[fica]
    altura = altura_do_chao_em(avenida, regiao, chao_de_perto, xy, linhas, de_lado)
    seco = altura > NIVEL_DA_AGUA + 0.3
    return Copias(FORMA_DO_TIPO[tipo], np.column_stack((xy, altura))[seco])


def lugares_em_centimetros(copias, sorteio):
    """{forma: [[x, y, z, giro, tamanho]]}: z já afundado no chão."""
    por_forma = {}
    for grupo in copias:
        if not len(grupo.lugares):
            continue
        quantas = len(grupo.lugares)
        menor, maior = TAMANHO_DE_CADA_FORMA[grupo.forma]
        lugar = (grupo.lugares - np.array((0.0, 0.0, AFUNDA_NO_CHAO))) * 100
        tabela = np.column_stack((np.round(lugar), sorteio.uniform(0, 360, quantas).round(1),
                                  sorteio.uniform(menor, maior, quantas).round(2)))
        por_forma.setdefault(grupo.forma, []).extend(tabela.tolist())
    return por_forma


def faz_os_lugares(avenida, perfil, regiao, chao_de_perto, arvores_do_osm):
    sorteio = np.random.default_rng(SORTEIO)
    copias = arvores_dos_canteiros(avenida, perfil, sorteio)
    copias.append(arvores_do_mapa(avenida, perfil, regiao, chao_de_perto, arvores_do_osm))
    for tipo in ESPACO_DO_TIPO:
        copias.append(arvores_espalhadas(avenida, regiao, chao_de_perto, tipo, sorteio))
    return lugares_em_centimetros(copias, sorteio)
