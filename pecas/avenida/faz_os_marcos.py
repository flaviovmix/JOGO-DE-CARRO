"""Os marcos da Avenida das Américas: os lugares que ninguém pode errar, pedidos por ele em 25/11/2026 (Recreio
Shopping, Américas Shopping, Mercado Mundial, Rio Design Barra, BarraShopping, Supermercado Guanabara e o metrô do
Jardim Oceânico). Um pedaço da etapa 5 (construções), na frente do resto.

Cada lugar vira:
  o prédio    o contorno de verdade do OpenStreetMap (baixa_os_marcos.py), em pé na altura do mapa (ou na do
              tipo de lugar, quando o mapa não diz), com uma faixa escura no alto e o nome nela, na parede que
              olha pra avenida
  a placa     azul, em dois postes, logo depois da calçada do lado do prédio, virada pra quem vem e um pouco
              pra pista, com o nome em branco: é ela que se lê passando
O metrô do Jardim Oceânico é subterrâneo: o mapa só tem o ponto da entrada, então ganha um pavilhão de entrada
atrás da placa.

As malhas vão no avenida.glb (av-marco-parede, -faixa, -teto, -placa e -poste); o texto, o lugar e o giro de cada
letreiro vão no avenida.json, e o Unreal escreve (monta-a-avenida.py). O contorno de cada prédio sai também pra
faz_as_arvores.py não pôr árvore dentro dele.

Só usa numpy.
"""
import json
import math
from dataclasses import dataclass

import numpy as np

from faz_a_pista import Parte, pro_gltf
from faz_as_arvores import altura_do_chao_em
from faz_o_chao import ponto_da_pista_mais_perto
from tracado_da_avenida import DADOS

ALTURA_DO_ANDAR = 4.5               # m
ALTURA_DO_TIPO = {"shopping": 16.0, "mercado": 9.0, "metro": 4.5}    # m, quando o mapa não diz
ALTURA_DA_FAIXA = {"shopping": 4.0, "mercado": 3.0, "metro": 1.6}    # m: a faixa escura do alto, onde vai o nome
AFUNDA_NO_CHAO = 1.0                # m: o pé do prédio entra no chão, que não é plano
PONTO_PERTO_DEMAIS = 2.0            # m: ponto do contorno mais perto que isso do anterior sai (o telhado fica limpo)
LETRA_POR_ALTURA = 0.62             # largura média de uma letra maiúscula, em alturas de letra (a fonte do Unreal)
LETRA_NA_FRENTE = 0.3               # m: o letreiro fica na frente da parede ou da placa, sem brigar com ela
# A placa da beira da pista, do tamanho do totem de um shopping. Na primeira foto (letra de 1,8 m a 4,5 m do chão)
# ela era pequena e as árvores do canteiro tapavam: agora fica acima das copas, e nome comprido vai em duas linhas.
PLACA_DEPOIS_DA_CALCADA = 4.0       # m depois da beira de fora da calçada
PLACA_LETRA = 2.6                   # m de altura da letra
ESPACO_ENTRE_LINHAS = 1.25          # em alturas de letra
UMA_LINHA_ATE = 12                  # letras: mais que isso, o nome se parte em duas linhas
PLACA_SOBRA = 1.0                   # m em volta do texto
PLACA_DO_CHAO = 10.0                # m do chão até a beira de baixo da placa (acima das copas do canteiro)
PLACA_GROSSURA = 0.4
POSTE_LADO = 0.6
PAREDES_COM_NOME = 2                # o nome vai nas duas paredes que mais olham pra avenida
PAREDE_COM_NOME_A_PARTIR = 15.0     # m de comprimento
PLACA_VIRA_PRA_PISTA = 25.0         # graus: de frente pra quem vem e um pouco pra dentro da pista
# O Mundial e o Guanabara ficam colados na calçada: a placa no ponto do prédio caía dentro dele. Ela anda pra trás
# (pra quem vem) de 4 em 4 m até ficar longe do prédio; assim ela avisa antes de o lugar passar.
PLACA_LONGE_DO_PREDIO = 4.0         # m
PLACA_RECUA_ATE = 120.0             # m
# O pavilhão de entrada do metrô (o mapa só tem o ponto).
PAVILHAO = (14.0, 7.0)              # m: ao longo da pista e de lado
PAVILHAO_DEPOIS_DA_PLACA = 9.0      # m: o meio dele, mais pra fora que a placa
CAMERA_ANTES = 140.0                # m antes do lugar: de onde a foto de cada marco olha
# Na foto do Recreio Shopping uma árvore do canteiro tapava a placa inteira: as árvores a menos disso da linha que
# vai da pista (CAMERA_ANTES metros antes) até a placa saem.
VISADA_LIVRE = 6.0                  # m


@dataclass
class Marco:
    texto: str
    tipo: str
    contornos: list         # [anel][ponto] (x, y) m, no sentido anti-horário visto de cima
    altura: float           # m
    centro: np.ndarray      # (x, y) m: o meio do lugar (no metrô, o ponto da entrada)
    linha: int              # ponto da pista mais perto do lugar


# --- triângulos -----------------------------------------------------------------------------------------------

def parte_de_triangulos(material, triangulos, normais):
    """triangulos [t][3][3] e normais [t][3], nos eixos do Unreal em metros; vira os que ficaram do avesso."""
    triangulos = np.asarray(triangulos, dtype=np.float64)
    normais = np.repeat(np.asarray(normais, dtype=np.float64)[:, None, :], 3, axis=1)
    lugar, normal = pro_gltf(triangulos), pro_gltf(normais)
    vira = np.einsum("ij,ij->i", np.cross(lugar[:, 1] - lugar[:, 0], lugar[:, 2] - lugar[:, 0]), normal[:, 0]) < 0
    lugar[vira] = lugar[vira][:, ::-1]
    textura = lugar[..., [0, 1]] / 4.0
    return Parte(material, np.concatenate((lugar, normal, textura), axis=2).reshape(-1, 8))


def quadrado(a, b, embaixo, em_cima):
    """Os dois triângulos de um pedaço de parede de a até b (x, y), da altura embaixo até em_cima."""
    p = [np.array((*a, embaixo)), np.array((*b, embaixo)), np.array((*b, em_cima)), np.array((*a, em_cima))]
    return [(p[0], p[1], p[2]), (p[0], p[2], p[3])]


def caixa(meio, rumo, comprimento, largura, embaixo, em_cima):
    """Os 12 triângulos (e as normais) de uma caixa em pé, com a frente pro rumo (x, y)."""
    frente = np.asarray(rumo) / np.linalg.norm(rumo)
    lado = np.array((-frente[1], frente[0]))
    cantos = anti_horario([meio + frente * f * comprimento / 2 + lado * l * largura / 2
                           for f, l in ((1, -1), (1, 1), (-1, 1), (-1, -1))])
    triangulos, normais = paredes_do_anel(cantos, embaixo, em_cima)
    topo, embaixo_ = tampa(cantos, em_cima), tampa(cantos, embaixo)
    return (triangulos + topo + embaixo_,
            normais + [(0, 0, 1)] * len(topo) + [(0, 0, -1)] * len(embaixo_))


# --- o contorno -------------------------------------------------------------------------------------------------

def area_com_sinal(anel):
    x, y = anel[:, 0], anel[:, 1]
    return 0.5 * float(np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y))


def anti_horario(anel):
    """As paredes e o telhado contam com o contorno no sentido anti-horário, visto de cima."""
    anel = np.asarray(anel, dtype=np.float64)
    return anel[::-1] if area_com_sinal(anel) < 0 else anel


def limpa_o_anel(anel):
    """Sem o ponto repetido do fim, sem ponto colado no anterior e no sentido anti-horário."""
    anel = np.asarray(anel, dtype=np.float64)
    if len(anel) > 1 and np.allclose(anel[0], anel[-1]):
        anel = anel[:-1]
    ficam = [anel[0]]
    for ponto in anel[1:]:
        if np.linalg.norm(ponto - ficam[-1]) >= PONTO_PERTO_DEMAIS:
            ficam.append(ponto)
    return anti_horario(ficam)


def dentro_do_anel(pontos, anel):
    """[ponto] se cada (x, y) cai dentro do anel (a regra do raio que cruza as bordas)."""
    x, y = pontos[:, 0:1], pontos[:, 1:2]
    a, b = anel, np.roll(anel, -1, axis=0)
    cruza = (a[:, 1] > y) != (b[:, 1] > y)
    com_cuidado = np.where(cruza, (b[:, 1] - a[:, 1]), 1.0)
    x_do_cruzamento = a[:, 0] + (y - a[:, 1]) * (b[:, 0] - a[:, 0]) / com_cuidado
    return (np.sum(cruza & (x < x_do_cruzamento), axis=1) % 2) == 1


def e_orelha(anel, i, j, k):
    a, b, c = anel[i], anel[j], anel[k]
    if (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) <= 0:
        return False                                    # canto pra dentro: não é orelha
    resto = np.array([anel[n] for n in range(len(anel)) if n not in (i, j, k)])
    return not len(resto) or not dentro_do_anel(resto, np.array((a, b, c))).any()


def corta_em_triangulos(anel):
    """O telhado: corta orelhas até sobrar um triângulo (o contorno de um shopping não é convexo)."""
    sobram, triangulos = list(range(len(anel))), []
    while len(sobram) > 3:
        for posicao in range(len(sobram)):
            i, j, k = sobram[posicao - 1], sobram[posicao], sobram[(posicao + 1) % len(sobram)]
            if e_orelha(anel, i, j, k):
                triangulos.append((i, j, k))
                sobram.pop(posicao)
                break
        else:
            break                                       # contorno torto: o resto fica sem telhado
    if len(sobram) == 3:
        triangulos.append(tuple(sobram))
    return triangulos


def tampa(anel, altura):
    anel = np.asarray(anel)
    return [tuple(np.array((*anel[n], altura)) for n in trio) for trio in corta_em_triangulos(anel)]


def paredes_do_anel(anel, embaixo, em_cima):
    triangulos, normais = [], []
    for a, b in zip(anel, np.roll(anel, -1, axis=0)):
        para_fora = np.array((b[1] - a[1], -(b[0] - a[0]), 0.0))
        para_fora /= max(np.linalg.norm(para_fora), 1e-9)
        triangulos += quadrado(a, b, embaixo, em_cima)
        normais += [para_fora] * 2
    return triangulos, normais


# --- de onde vêm os marcos -------------------------------------------------------------------------------------

def altura_do_lugar(marcas, tipo):
    if "height" in marcas:
        return float(marcas["height"])
    if "building:levels" in marcas:
        return float(marcas["building:levels"]) * ALTURA_DO_ANDAR
    return ALTURA_DO_TIPO[tipo]


def le_os_marcos(avenida):
    marcos = []
    for lido in json.loads((DADOS / "marcos.json").read_text(encoding="utf-8")):
        aneis = [avenida.do_mapa(anel) for anel in lido["contornos"]]
        centro = np.vstack(aneis).mean(axis=0)
        linha = int(ponto_da_pista_mais_perto(avenida, centro[None, :])[0])
        contornos = [limpa_o_anel(anel) for anel in aneis if len(anel) >= 4]
        marcos.append(Marco(lido["texto"], lido["tipo"], contornos, altura_do_lugar(lido["marcas"], lido["tipo"]),
                            centro, linha))
    return marcos


def lado_e_distancia(avenida, linha, xy):
    """De que lado da pista (0 esquerda, 1 direita) e a quantos metros do meio fica um ponto."""
    de_lado = float(np.dot(np.asarray(xy) - avenida.pista.meio[linha, :2], avenida.pista.pro_lado[linha]))
    return int(de_lado > 0), de_lado


def chao_em(avenida, regiao, chao_de_perto, xy):
    xy = np.asarray(xy, dtype=np.float64).reshape(-1, 2)
    linhas = ponto_da_pista_mais_perto(avenida, xy)
    de_lado = np.einsum("ij,ij->i", xy - avenida.pista.meio[linhas, :2], avenida.pista.pro_lado[linhas])
    return altura_do_chao_em(avenida, regiao, chao_de_perto, xy, linhas, de_lado)


# --- o prédio e o nome na faixa ----------------------------------------------------------------------------------

def paredes_que_olham_pra_pista(avenida, anel, linha):
    """As paredes que olham pro meio da pista, da que quem passa vê mais de frente e mais larga pra menos."""
    alvo = avenida.pista.meio[linha, :2]
    paredes = []
    for a, b in zip(anel, np.roll(anel, -1, axis=0)):
        comprimento = float(np.linalg.norm(b - a))
        para_fora = np.array((b[1] - a[1], -(b[0] - a[0]))) / max(comprimento, 1e-9)
        olha = float(np.dot(para_fora, (alvo - (a + b) / 2) / np.linalg.norm(alvo - (a + b) / 2)))
        if olha > 0.3 and comprimento >= PAREDE_COM_NOME_A_PARTIR:
            paredes.append((comprimento * olha, (a + b) / 2, para_fora, comprimento))
    paredes.sort(key=lambda parede: -parede[0])
    return [parede[1:] for parede in paredes[:PAREDES_COM_NOME]]


def linhas_do_nome(texto):
    """O nome numa linha, ou partido no espaço mais perto do meio quando é comprido."""
    if len(texto) <= UMA_LINHA_ATE or " " not in texto:
        return [texto]
    espacos = [n for n, letra in enumerate(texto) if letra == " "]
    corte = min(espacos, key=lambda n: abs(n - len(texto) / 2))
    return [texto[:corte], texto[corte + 1:]]


def letreiro(texto, xy, z, para_onde_olha, maior_letra, largura_que_cabe):
    """O texto (as linhas separadas por quebra de linha), o lugar (z é o meio do texto), o giro e o tamanho da
    letra, em centímetros, pro Unreal escrever."""
    maior_linha = max(len(linha) for linha in texto.split("\n"))
    tamanho = min(maior_letra, largura_que_cabe / (maior_linha * LETRA_POR_ALTURA))
    lugar = np.asarray(xy) + np.asarray(para_onde_olha) * LETRA_NA_FRENTE
    giro = math.degrees(math.atan2(para_onde_olha[1], para_onde_olha[0]))
    return {"texto": texto, "lugar": [round(float(v) * 100) for v in (*lugar, z)],
            "giro": round(giro, 2), "tamanhoDaLetra": round(tamanho * 100)}


def faz_o_predio(avenida, regiao, chao_de_perto, marco, malhas):
    """As paredes, a faixa e o telhado de cada contorno; devolve os letreiros da faixa."""
    faixa = ALTURA_DA_FAIXA[marco.tipo]
    maior_anel = max(marco.contornos, key=lambda anel: abs(area_com_sinal(anel)))
    nomes_na_faixa = []
    for anel in marco.contornos:
        chao = chao_em(avenida, regiao, chao_de_perto, anel)
        embaixo, em_cima = float(chao.min()) - AFUNDA_NO_CHAO, float(chao.max()) + marco.altura
        for material, de, ate in (("av-marco-parede", embaixo, em_cima - faixa), ("av-marco-faixa", em_cima - faixa, em_cima)):
            triangulos, normais = paredes_do_anel(anel, de, ate)
            malhas[material].append(parte_de_triangulos(material, triangulos, normais))
        telhado = tampa(anel, em_cima)
        malhas["av-marco-teto"].append(parte_de_triangulos("av-marco-teto", telhado, [(0, 0, 1)] * len(telhado)))
        paredes = paredes_que_olham_pra_pista(avenida, anel, marco.linha) if anel is maior_anel else []
        for meio, para_fora, comprimento in paredes:
            nomes_na_faixa.append(letreiro(marco.texto, meio, em_cima - faixa / 2, para_fora, faixa * 0.7, comprimento * 0.9))
    return nomes_na_faixa


# --- a placa da beira da pista ----------------------------------------------------------------------------------

def onde_fica_a_placa(avenida, chao_de_perto, marco, linha):
    """Do lado do prédio, logo depois da calçada, no ponto 'linha' da pista."""
    lado, _ = lado_e_distancia(avenida, marco.linha, marco.centro)
    sinal = 1.0 if lado else -1.0
    distancia = chao_de_perto.bordas[linha, lado] + PLACA_DEPOIS_DA_CALCADA
    meio = avenida.pista.meio[linha, :2] + avenida.pista.pro_lado[linha] * sinal * distancia
    angulo = math.radians(PLACA_VIRA_PRA_PISTA)
    olha = -avenida.pista.rumo[linha] * math.cos(angulo) - avenida.pista.pro_lado[linha] * sinal * math.sin(angulo)
    return meio, olha / np.linalg.norm(olha), sinal


def distancia_ate_o_anel(pontos, anel):
    """[ponto] m de cada (x, y) até a borda do anel; zero dentro dele."""
    a, b = anel, np.roll(anel, -1, axis=0)
    ab = b - a
    t = np.clip(np.einsum("pij,ij->pi", pontos[:, None, :] - a[None], ab) / np.maximum((ab ** 2).sum(axis=1), 1e-9), 0, 1)
    perto = a[None] + t[..., None] * ab[None]
    distancia = np.linalg.norm(pontos[:, None, :] - perto, axis=2).min(axis=1)
    return np.where(dentro_do_anel(pontos, anel), 0.0, distancia)


def linha_da_placa(avenida, chao_de_perto, marco):
    """O ponto da pista onde a placa fica: o do lugar, ou o primeiro pra trás em que ela não encosta no prédio."""
    metros = avenida.pista.metros
    largura = largura_da_placa(marco)
    linha = marco.linha
    while metros[marco.linha] - metros[linha] <= PLACA_RECUA_ATE:
        meio, olha, _ = onde_fica_a_placa(avenida, chao_de_perto, marco, linha)
        de_lado = np.array((-olha[1], olha[0]))
        pontas = np.array([meio + de_lado * ponta * largura / 2 for ponta in (-1, 0, 1)])
        if all(distancia_ate_o_anel(pontas, anel).min() >= PLACA_LONGE_DO_PREDIO for anel in marco.contornos):
            return linha
        linha = int(np.searchsorted(metros, metros[linha] - 4.0))
    print(f"  atenção: a placa de {marco.texto} não achou lugar longe do prédio")
    return marco.linha


def largura_da_placa(marco):
    return max(len(linha) for linha in linhas_do_nome(marco.texto)) * LETRA_POR_ALTURA * PLACA_LETRA + 2 * PLACA_SOBRA


def altura_da_placa(marco):
    return len(linhas_do_nome(marco.texto)) * ESPACO_ENTRE_LINHAS * PLACA_LETRA + 2 * PLACA_SOBRA


def faz_a_placa(avenida, regiao, chao_de_perto, marco, malhas):
    """A placa e os postes; devolve o letreiro e o meio da placa (x, y)."""
    meio, olha, _ = onde_fica_a_placa(avenida, chao_de_perto, marco, linha_da_placa(avenida, chao_de_perto, marco))
    chao = float(chao_em(avenida, regiao, chao_de_perto, meio)[0])
    largura = largura_da_placa(marco)
    de_lado = np.array((-olha[1], olha[0]))
    baixo, alto = chao + PLACA_DO_CHAO, chao + PLACA_DO_CHAO + altura_da_placa(marco)
    triangulos, normais = caixa(meio, olha, PLACA_GROSSURA, largura, baixo, alto)
    malhas["av-marco-placa"].append(parte_de_triangulos("av-marco-placa", triangulos, normais))
    for ponta in (-1, 1):
        poste = meio + de_lado * ponta * (largura / 2 - PLACA_SOBRA / 2)
        triangulos, normais = caixa(poste, olha, POSTE_LADO, POSTE_LADO, chao - AFUNDA_NO_CHAO, baixo)
        malhas["av-marco-poste"].append(parte_de_triangulos("av-marco-poste", triangulos, normais))
    frente = meio + olha * PLACA_GROSSURA / 2
    nome = letreiro("\n".join(linhas_do_nome(marco.texto)), frente, (baixo + alto) / 2, olha, PLACA_LETRA, largura)
    return nome, meio


def contorno_do_pavilhao(avenida, chao_de_perto, marco):
    """O metrô não tem contorno no mapa: um pavilhão de entrada atrás da placa, ao longo da pista."""
    meio, _, sinal = onde_fica_a_placa(avenida, chao_de_perto, marco, marco.linha)
    meio = meio + avenida.pista.pro_lado[marco.linha] * sinal * PAVILHAO_DEPOIS_DA_PLACA
    frente, lado = avenida.pista.rumo[marco.linha], avenida.pista.pro_lado[marco.linha]
    cantos = [meio + frente * f * PAVILHAO[0] / 2 + lado * l * PAVILHAO[1] / 2 for f, l in ((1, -1), (1, 1), (-1, 1), (-1, -1))]
    return anti_horario(cantos)


def camera_do_marco(avenida, marco):
    """O ponto da pista CAMERA_ANTES metros antes da placa: a foto olha dali pra placa."""
    metros = avenida.pista.metros
    return int(np.searchsorted(metros, metros[marco.linha] - CAMERA_ANTES))


# --- tudo junto -------------------------------------------------------------------------------------------------

def confere_a_distancia(avenida, chao_de_perto, marco):
    """Avisa se um prédio encosta na rua (o contorno do mapa às vezes pega o estacionamento)."""
    for anel in marco.contornos:
        linhas = ponto_da_pista_mais_perto(avenida, anel)
        de_lado = np.einsum("ij,ij->i", anel - avenida.pista.meio[linhas, :2], avenida.pista.pro_lado[linhas])
        folga = np.abs(de_lado) - chao_de_perto.bordas[linhas, (de_lado > 0).astype(int)]
        if folga.min() < 2.0:
            print(f"  atenção: {marco.texto} fica a {folga.min():.1f} m da calçada")


def visada(avenida, marco, meio_da_placa):
    """A linha da pista até a placa, como um anel de dois pontos (a distância até ele é a distância até a linha)."""
    return np.array((avenida.pista.meio[camera_do_marco(avenida, marco), :2], meio_da_placa))


def faz_os_marcos(avenida, regiao, chao_de_perto):
    """{malha: [partes]}, a lista dos marcos pro avenida.json, os contornos (pras árvores não nascerem dentro) e
    as visadas (pras árvores não taparem as placas)."""
    malhas = {nome: [] for nome in ("av-marco-parede", "av-marco-faixa", "av-marco-teto", "av-marco-placa", "av-marco-poste")}
    descricao, contornos, visadas = [], [], []
    for marco in le_os_marcos(avenida):
        if marco.tipo == "metro":
            marco.contornos = [contorno_do_pavilhao(avenida, chao_de_perto, marco)]
        confere_a_distancia(avenida, chao_de_perto, marco)
        nome_na_placa, meio_da_placa = faz_a_placa(avenida, regiao, chao_de_perto, marco, malhas)
        letreiros = faz_o_predio(avenida, regiao, chao_de_perto, marco, malhas) + [nome_na_placa]
        visadas.append(visada(avenida, marco, meio_da_placa))
        descricao.append({"texto": marco.texto, "linha": marco.linha, "camera": camera_do_marco(avenida, marco),
                          "letreiros": letreiros})
        contornos += marco.contornos
        km = (avenida.pista.metros[marco.linha] - avenida.pista.metros[avenida.largada]) / 1000
        print(f"{marco.texto}: km {km:.1f}, {len(marco.contornos)} contorno(s), {marco.altura:.0f} m de altura")
    return malhas, descricao, contornos, visadas
