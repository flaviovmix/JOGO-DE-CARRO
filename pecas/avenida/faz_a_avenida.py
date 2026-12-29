"""Faz as peças da Avenida das Américas (o traçado real e a estrutura da rua, ainda sem prédio nenhum) e grava em
D:/UNREAL/pista-de-teste-do-carro/pecas:

  avenida.glb    as malhas:
                   av-estrada   a pista do jogo, com a largura das faixas do mapa (14 m nos túneis)
                   av-asfalto   a mão contrária, as pistas laterais e o asfalto dos cruzamentos
                   av-brt       o corredor do BRT
                   av-canteiro  a grama dos canteiros
                   av-concreto  calçada, separador, meio-fio, mureta e as plataformas das estações
                   av-estacao   o teto das estações do BRT
                   av-pintura   as linhas, as faixas de pedestre e as linhas de retenção
                   av-chao      o chão dos dois lados, depois da calçada: rente à rua e depois o relevo de
                                verdade, com o morro de verdade em cima dos túneis (faz_o_chao.py)
                   av-longe     o relevo da região inteira: montanhas, lagoas e mar
                   av-agua      o mar e as lagoas, no nível da água, até o horizonte
                   av-tunel     os dois túneis (Grota Funda na largada, Joá na chegada), com a fachada da boca
                                e a parede do fim
                   av-luz       a faixa de luz no teto dos túneis
                   av-marco-*   os marcos (25/11/2026, pedido dele): o prédio de cada lugar conhecido, com a
                                faixa do nome, e a placa azul da beira da pista (faz_os_marcos.py)
  avenida.json   o que os roteiros do Unreal usam: a largada, a chegada, o meio da pista, o nome dos túneis e
                 onde ficam as estações e os cruzamentos (pras câmeras de foto), onde fica a cobertura e os
                 letreiros dos marcos
  cobertura.png  a cor do chão da região vista de cima (pinta_a_regiao.py)
  arvores.glb    as quatro formas de árvore, e arvores.json com o lugar de cada cópia (faz_as_arvores.py)

    python -I baixa_a_avenida.py     (uma vez: baixa a rota, as vias, o entorno e o relevo)
    python -I baixa_a_regiao.py      (uma vez: a geografia em volta, etapa 4)
    python -I baixa_os_marcos.py     (uma vez: o contorno dos lugares que marcam a avenida)
    python -I faz_a_avenida.py

Etapa 2 do caminho até a nota dez (conversa dele com a Luna, 24/11/2026): o traçado, com os túneis marcando o
começo e o fim. Etapa 3 (mesmo dia): faixas, canteiro, calçada, BRT e cruzamentos, tirados do mapa
(vizinhas_da_avenida.py, perfil_da_avenida.py, faz_a_estrutura.py e faz_a_pintura.py). Etapa 4 (25/11/2026):
morros, vegetação e relevo (relevo_da_regiao.py, faz_o_chao.py, pinta_a_regiao.py e faz_as_arvores.py).

Só usa numpy e Pillow.
"""
import json
import sys
from pathlib import Path

import numpy as np

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
sys.path.insert(0, str(AQUI))
from faz_a_estrutura import faz_a_estrutura  # noqa: E402
from faz_a_pintura import faz_a_pintura  # noqa: E402
from faz_a_pista import Parte, faixa_ao_longo, parte_da_grade  # noqa: E402
from faz_as_arvores import faz_as_formas, faz_os_lugares  # noqa: E402
from faz_o_chao import faz_a_agua, faz_o_chao_de_perto, faz_o_relevo_de_longe  # noqa: E402
from faz_os_marcos import VISADA_LIVRE, dentro_do_anel, distancia_ate_o_anel, faz_os_marcos  # noqa: E402
from glb import grava_as_malhas  # noqa: E402
from perfil_da_avenida import monta_o_perfil  # noqa: E402
from pinta_a_regiao import pinta_a_regiao  # noqa: E402
from relevo_da_regiao import monta_a_regiao  # noqa: E402
from tracado_da_avenida import DADOS, TUNEL_DA_CHEGADA, TUNEL_DA_LARGADA, monta_a_avenida  # noqa: E402
from vizinhas_da_avenida import acha_a_vizinhanca  # noqa: E402

SAIDA = Path("D:/UNREAL/pista-de-teste-do-carro/pecas")
RUA_PELO_MENOS_ATE = 6.5            # m do meio: a rua (e o chão começa) pelo menos aqui, mesmo sem calçada

# O túnel, visto de frente: (de lado, pra cima) em metros a partir do meio da pista.
# A parede fica na borda da pista: com ela a 8 m aparecia a grama entre o asfalto e a parede.
TUBO = ((-7.0, 0.0), (-7.0, 5.0), (-5.5, 7.0), (5.5, 7.0), (7.0, 5.0), (7.0, 0.0))
ALTURA_DO_MORRO = 20.0              # m acima da pista: a fachada da boca vai até um pouco acima disso
FACHADA_LARGURA = 70.0              # m pra cada lado do meio
FACHADA_ACIMA_DO_MORRO = 2.0
LUZ_LARGURA = 0.8
LUZ_ABAIXO_DO_TETO = 0.02
CARRO_NASCE_ACIMA = 0.6
NOME_CURTO = {TUNEL_DA_LARGADA: "Túnel da Grota Funda", TUNEL_DA_CHEGADA: "Túnel do Joá"}


def junta(material, partes):
    return Parte(material, np.vstack([parte.cantos for parte in partes]))


def bordas_da_rua(perfil):
    """Até onde vai a rua de cada lado, em metros do meio (positivos): a borda de fora das duas calçadas."""
    return (np.maximum(-perfil.tiras[0].esquerda, RUA_PELO_MENOS_ATE),
            np.maximum(perfil.tiras[-1].direita, RUA_PELO_MENOS_ATE))


def no_lugar_do_tunel(avenida, linhas, de_lado, pra_cima):
    """Pontos [linha][coluna] de uma grade presa à pista: de_lado e pra_cima em metros, [coluna] ou [linha][coluna]."""
    pista = avenida.pista
    de_lado, pra_cima = np.broadcast_arrays(np.atleast_2d(de_lado), np.atleast_2d(pra_cima))
    de_lado = np.broadcast_to(de_lado, (len(linhas), de_lado.shape[1]))
    pra_cima = np.broadcast_to(pra_cima, de_lado.shape)
    plano = pista.meio[linhas, None, :2] + de_lado[..., None] * pista.pro_lado[linhas, None, :]
    return np.concatenate((plano, pista.meio[linhas, None, 2:3] + pra_cima[..., None]), axis=2)


def normais_pra_dentro(pontos, eixo):
    """Normal de cada ponto do tubo, virada pro eixo dele (quem olha é quem está dentro)."""
    normal = np.cross(np.gradient(pontos, axis=0), np.gradient(pontos, axis=1))
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True) + 1e-12
    pra_dentro = np.einsum("ijk,ijk->ij", normal, eixo - pontos) < 0
    normal[pra_dentro] *= -1
    return normal


def faz_o_tubo(avenida, tunel):
    linhas = np.arange(tunel.de, tunel.ate + 1)
    de_lado, pra_cima = np.asarray(TUBO).T
    pontos = no_lugar_do_tunel(avenida, linhas, de_lado, pra_cima)
    eixo = no_lugar_do_tunel(avenida, linhas, np.zeros(1), np.full(1, 3.5))
    andado = avenida.pista.metros[linhas]
    em_volta = np.concatenate(([0.0], np.cumsum(np.hypot(np.diff(de_lado), np.diff(pra_cima)))))
    textura = np.stack(np.broadcast_arrays(andado[:, None], em_volta[None, :]), axis=2)
    return parte_da_grade("Tunel", pontos, normais_pra_dentro(pontos, eixo), textura)


def placa_de_pe(avenida, linha, de_lado, pra_cima, pra_onde_olha):
    """Uma placa em pé atravessada na pista, no ponto 'linha': de_lado e pra_cima são (de, até) em metros."""
    lados, alturas = np.meshgrid(np.asarray(de_lado, float), np.asarray(pra_cima, float), indexing="ij")
    return placa_pelos_cantos(avenida, linha, lados, alturas, pra_onde_olha)


def canto_da_boca(avenida, linha, lado, pra_onde_olha):
    """O triângulo entre o canto chanfrado do teto do tubo e o canto reto do buraco da fachada (por ali aparecia
    a grama de trás). Grade 2 x 2 com dois cantos no mesmo lugar: o segundo triângulo some."""
    parede, chanfro = TUBO[-1][0], TUBO[3][0]
    comeco_do_chanfro, teto = TUBO[-2][1], TUBO[3][1]
    lados = lado * np.array(((chanfro, chanfro), (parede, parede)))
    alturas = np.array(((teto, teto), (comeco_do_chanfro, teto)))
    return placa_pelos_cantos(avenida, linha, lados, alturas, pra_onde_olha)


def placa_pelos_cantos(avenida, linha, lados, alturas, pra_onde_olha):
    """Placa em pé pelos quatro cantos [2][2] (de lado e pra cima, em metros), virada pra 'pra_onde_olha'."""
    pontos = no_lugar_do_tunel(avenida, np.full(2, linha), lados, alturas)
    frente = np.append(avenida.pista.rumo[linha], 0.0) * pra_onde_olha
    normais = np.broadcast_to(frente, pontos.shape).copy()
    return parte_da_grade("Tunel", pontos, normais, np.stack((lados, alturas), axis=2))


def faz_a_fachada(avenida, linha, pra_onde_olha):
    """A parede da boca, com o buraco do tubo: esquerda, direita e o pedaço de cima."""
    topo = ALTURA_DO_MORRO + FACHADA_ACIMA_DO_MORRO
    boca_lado, boca_alto = TUBO[-1][0], TUBO[2][1]
    return [placa_de_pe(avenida, linha, (-FACHADA_LARGURA, -boca_lado), (0.0, topo), pra_onde_olha),
            placa_de_pe(avenida, linha, (boca_lado, FACHADA_LARGURA), (0.0, topo), pra_onde_olha),
            placa_de_pe(avenida, linha, (-boca_lado, boca_lado), (boca_alto, topo), pra_onde_olha),
            canto_da_boca(avenida, linha, -1, pra_onde_olha), canto_da_boca(avenida, linha, 1, pra_onde_olha)]


def faz_os_tuneis(avenida):
    """Os dois tubos; a fachada onde o carro sai da Grota Funda e onde ele chega no Joá; a parede das pontas."""
    largada, chegada = avenida.tuneis[0], avenida.tuneis[-1]
    ultimo = len(avenida.pista.meio) - 1
    partes = [faz_o_tubo(avenida, tunel) for tunel in avenida.tuneis]
    partes += faz_a_fachada(avenida, largada.ate, pra_onde_olha=1)
    partes += faz_a_fachada(avenida, chegada.de, pra_onde_olha=-1)
    boca = (-TUBO[-1][0], TUBO[-1][0])
    partes.append(placa_de_pe(avenida, 0, boca, (0.0, TUBO[2][1]), pra_onde_olha=1))
    partes.append(placa_de_pe(avenida, ultimo, boca, (0.0, TUBO[2][1]), pra_onde_olha=-1))
    return junta("Tunel", partes)


def faz_a_luz(avenida):
    partes = []
    for tunel in avenida.tuneis:
        linhas = np.arange(tunel.de, tunel.ate + 1)
        teto = TUBO[2][1] - LUZ_ABAIXO_DO_TETO
        pontos, textura = faixa_ao_longo(avenida.pista, (-LUZ_LARGURA / 2, LUZ_LARGURA / 2), (0.0, 1.0), teto, linhas)
        normais = np.zeros_like(pontos)
        normais[..., 2] = -1.0
        partes.append(parte_da_grade("LuzDoTunel", pontos, normais, textura))
    return junta("LuzDoTunel", partes)


def em_centimetros(ponto):
    return [round(float(valor) * 100) for valor in ponto]


def rumo_em_graus(avenida, linha):
    return round(float(np.degrees(np.arctan2(avenida.pista.rumo[linha, 1], avenida.pista.rumo[linha, 0]))), 2)


def no_meio_do_json(avenida, linha):
    """O número do ponto do 'meio' do json (da largada, de dois em dois) mais perto de um ponto da pista."""
    return max(0, round((linha - avenida.largada) / 2))


def lugares_da_estrutura(avenida, perfil):
    """As estações e os cruzamentos da pista do jogo, pelo número do ponto do 'meio' do json."""
    estacoes = [{"nome": p.nome, "meio": no_meio_do_json(avenida, (p.de + p.ate) // 2)} for p in perfil.plataformas]
    cruzamentos = [no_meio_do_json(avenida, (c.de + c.ate) // 2) for c in perfil.cruzamentos
                   if c.tira == "pista-do-jogo" and not c.so_pedestre]
    return sorted(estacoes, key=lambda e: e["meio"]), sorted(cruzamentos)


def descreve_a_avenida(avenida, perfil, cobertura):
    """Em centímetros, como o Unreal conta. 'meio' vai da largada à chegada, de dois em dois pontos.
    'cobertura': onde fica a imagem da cor do chão (o canto de cima à esquerda e o tamanho)."""
    pista, largada, chegada = avenida.pista, avenida.largada, avenida.chegada
    estacoes, cruzamentos = lugares_da_estrutura(avenida, perfil)
    da_pista = perfil.tira("pista-do-jogo")
    nasce = pista.meio[largada] + np.array((0.0, 0.0, CARRO_NASCE_ACIMA))
    percurso = slice(largada, chegada + 1, 2)
    return {"largada": em_centimetros(nasce), "rumoDaLargada": rumo_em_graus(avenida, largada),
            "chegada": em_centimetros(pista.meio[chegada]), "rumoDaChegada": rumo_em_graus(avenida, chegada),
            "percursoEmMetros": round(float(pista.metros[chegada] - pista.metros[largada]), 1),
            "meiaLarguraEmCm": round(float(np.median(da_pista.direita[perfil.fora_do_tunel])) * 100),
            "alturaDaFachadaEmCm": round((ALTURA_DO_MORRO + FACHADA_ACIMA_DO_MORRO) * 100),
            "tuneis": [{"nome": NOME_CURTO.get(tunel.nome, tunel.nome), "de": tunel.de, "ate": tunel.ate} for tunel in avenida.tuneis],
            "meio": np.round(pista.meio[percurso] * 100).astype(int).tolist(),
            "raioEmMetros": pista.raio_da_curva[percurso].round(1).tolist(),
            "estacoes": estacoes, "cruzamentos": cruzamentos,
            "cobertura": {"cantoEmCm": em_centimetros(cobertura[0]), "tamanhoEmCm": em_centimetros(cobertura[1]),
                          "corMediaDaGrama": list(cobertura[2])}}


def faz_as_malhas(avenida, perfil, regiao, chao_de_perto):
    return {**faz_a_estrutura(avenida, perfil), **faz_a_pintura(avenida, perfil),
            "av-chao": [chao_de_perto.parte],
            "av-longe": [faz_o_relevo_de_longe(avenida, regiao, chao_de_perto.ate_onde)],
            "av-agua": [faz_a_agua(regiao)],
            "av-tunel": [faz_os_tuneis(avenida)], "av-luz": [faz_a_luz(avenida)]}


def fora_dos_marcos(lugares, contornos, visadas):
    """Tira as árvores que cairiam dentro de um prédio dos marcos (furavam o telhado) ou na frente de uma placa."""
    for forma, copias in lugares.items():
        tabela = np.asarray(copias)
        xy = tabela[:, :2] / 100
        sai = np.zeros(len(tabela), dtype=bool)
        for anel in contornos:
            sai |= dentro_do_anel(xy, anel)
        for linha in visadas:
            sai |= distancia_ate_o_anel(xy, linha) < VISADA_LIVRE
        lugares[forma] = tabela[~sai].tolist()
    return lugares


def grava_as_arvores(avenida, perfil, regiao, chao_de_perto, contornos_dos_predios, visadas):
    grava_as_malhas(SAIDA / "arvores.glb", faz_as_formas())
    do_mapa = json.loads((DADOS / "arvores.json").read_text(encoding="utf-8"))
    lugares = fora_dos_marcos(faz_os_lugares(avenida, perfil, regiao, chao_de_perto, do_mapa), contornos_dos_predios, visadas)
    (SAIDA / "arvores.json").write_text(json.dumps(lugares), encoding="utf-8")
    print("árvores: " + ", ".join(f"{len(copias)} {forma}" for forma, copias in lugares.items()))


def conta_o_que_fez(malhas, perfil, avenida, quantas):
    for nome, partes in malhas.items():
        print(f"{nome}: {sum(len(parte.cantos) for parte in partes) // 3} triângulos")
    de_rua = sum(not c.so_pedestre for c in perfil.cruzamentos)
    print(f"{len(perfil.plataformas)} estações do BRT, {de_rua} cruzamentos de rua e "
          f"{len(perfil.cruzamentos) - de_rua} faixas de pedestre sozinhas (contando todas as pistas)")
    percurso = avenida.pista.metros[avenida.chegada] - avenida.pista.metros[avenida.largada]
    print(f"{quantas} malhas em {SAIDA / 'avenida.glb'}; da largada à boca do Túnel do Joá: {percurso / 1000:.2f} km")


def marcos_no_json(avenida, marcos):
    """A linha da pista e a da câmera de cada marco viram o número do ponto do 'meio' do json."""
    return [{**marco, "meio": no_meio_do_json(avenida, marco["linha"]), "camera": no_meio_do_json(avenida, marco["camera"])}
            for marco in marcos]


def main():
    avenida = monta_a_avenida()
    perfil = monta_o_perfil(avenida, acha_a_vizinhanca(avenida))
    regiao = monta_a_regiao(avenida)
    chao_de_perto = faz_o_chao_de_perto(avenida, regiao, bordas_da_rua(perfil))
    malhas_dos_marcos, marcos, contornos_dos_predios, visadas = faz_os_marcos(avenida, regiao, chao_de_perto)
    malhas = {**faz_as_malhas(avenida, perfil, regiao, chao_de_perto), **malhas_dos_marcos}
    SAIDA.mkdir(parents=True, exist_ok=True)
    quantas = grava_as_malhas(SAIDA / "avenida.glb", malhas)
    cobertura = pinta_a_regiao(regiao, SAIDA / "cobertura.png")
    descricao = {**descreve_a_avenida(avenida, perfil, cobertura), "marcos": marcos_no_json(avenida, marcos)}
    (SAIDA / "avenida.json").write_text(json.dumps(descricao, ensure_ascii=False), encoding="utf-8")
    grava_as_arvores(avenida, perfil, regiao, chao_de_perto, contornos_dos_predios, visadas)
    conta_o_que_fez(malhas, perfil, avenida, quantas)


if __name__ == "__main__":
    main()
