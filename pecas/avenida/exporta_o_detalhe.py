"""Grava o que há em volta da avenida na planície, com o detalhe todo, pro jogo da web, em web/dados/avenida:

  detalhe.json       o que o jogo precisa saber logo: as partes, os vãos dos viadutos, as agulhas, os caminhos dos
                     carros e os nomes que vão nos letreiros
  detalhe/NN.json    uma parte de 2,4 km, carregada quando o carro chega perto. Por pedaço de 240 m: as vias com a mão e
                     a largura, as áreas do chão, as vagas, as guias, as grades, as cancelas, as plantas, os postes e o
                     contorno dos prédios montados à mão
  detalhe/NN.png     o tipo de chão da parte, de metro em metro: cada tom de cinza é um tipo

Quem chama é o exporta_pra_web.py, com a avenida já aplainada. Medidas em decímetros, nos eixos dos outros arquivos.
"""
import json
from concurrent.futures import ProcessPoolExecutor

import numpy as np

from aplaina_a_planicie import ATE, DE, PARTES, SEM_LATERAL, VAO_COM_LATERAL, VAOS
from casas_do_detalhe import as_casas
from chao_do_detalhe import TIPOS_DO_CHAO, TOM, Lugares, areas_em_ordem, as_agulhas, as_guias, as_vias, desenha_o_chao, dm, nome_da_via, so_as_quinas
from coisas_do_detalhe import as_cancelas, as_grades, as_passarelas, as_plantas, graus, os_postes, os_predios, os_que_faltam, os_taxis
from frentes_do_detalhe import calca_as_frentes, vagas_das_frentes
from cruzamentos_das_rotas import arruma_as_rotas, os_cruzamentos
from le_o_detalhe import LADO_ATE, MORRO_PERTO, apara, le_a_parte, limite_do_lado
from predios_da_avenida import area_de
from rotas_do_detalhe import rotas
from tabelas_do_detalhe import FORA_DO_JOGO
from vagas_do_detalhe import acha_as_vagas

METROS_DO_PEDACO = 240              # os mesmos pedaços que o jogo monta e desmonta
AO_MESMO_TEMPO = 4                  # processos


def onde_fica(coisa):
    """O ponto que representa a coisa: o meio do desenho dela; na lista curta, o começo."""
    decimetros = coisa.get("p") or coisa["c"] if isinstance(coisa, dict) else coisa[:2]
    return np.asarray(decimetros, dtype=np.float64).reshape(-1, 2).mean(axis=0) / 10


def reparte_por_pedaco(lugares, parte, listas):
    """{ número do pedaço: { nome: [coisas] } }, só com o que é desta parte."""
    pedacos = {}
    for nome, coisas in listas.items():
        if not coisas:
            continue
        _, metros, lados = lugares.de(np.array([onde_fica(coisa) for coisa in coisas]))
        no_plano = np.abs(lados) < limite_do_lado(metros, lados)
        for s, serve, coisa in zip(metros, no_plano, coisas):
            if serve and parte.de <= s < parte.ate:
                pedacos.setdefault(int(s // METROS_DO_PEDACO), {}).setdefault(nome, []).append(coisa)
    return pedacos


def as_areas_da_parte(lugares, parte, areas):
    """Cada área cortada por pedaço de 240 m: a lagoa e o bosque aparecem aos poucos, junto com o que está em volta."""
    listas = []
    for area in areas:
        _, s, _ = lugares.de(area.contorno)
        for de in np.arange(max(parte.de, s.min() // METROS_DO_PEDACO * METROS_DO_PEDACO), min(parte.ate, s.max() + 1), METROS_DO_PEDACO):
            pedaco = apara(lugares.avenida, area.contorno, de, de + METROS_DO_PEDACO)
            if len(pedaco) > 2 and area_de(pedaco) > 3:
                listas.append((int(de // METROS_DO_PEDACO), {"t": area.tipo, "p": dm(pedaco)}))
    return listas


def exporta_a_parte(tarefa):
    """Uma parte inteira: grava os dois arquivos dela e devolve o que vai no detalhe.json."""
    numero, de, ate, avenida, perfil, pasta = tarefa
    parte, lugares = le_a_parte(avenida, numero, de, ate), Lugares(avenida, perfil)
    parte.predios = [predio for predio in parte.predios if predio[0] not in FORA_DO_JOGO] + os_que_faltam(lugares, parte)
    frentes = calca_as_frentes(lugares, parte)
    vias, areas = as_vias(lugares, parte), areas_em_ordem(parte)
    mapa = desenha_o_chao(lugares, parte, areas, vias)
    da_avenida = [lugares.faixa_da_avenida(max(0, de - 200), ate + 200, 0.5)]
    fileiras = acha_as_vagas(parte, da_avenida)
    das_lojas = vagas_das_frentes(lugares, parte, frentes, da_avenida)
    predios = os_predios(lugares, parte)
    listas = {
        "vias": [{"t": nome_da_via(via), "l": round(via.largura * 10), "f": via.faixas, "m": int(via.mao_unica), "p": dm(pontos)} for via, pontos in vias],
        "vagas": [[*dm(centro), graus(frente), graus(direcao), quantas, round(fundura * 10)] for centro, direcao, frente, quantas, fundura in fileiras + das_lojas],
        "taxis": os_taxis(lugares, parte),
        "guias": [dm(guia) for guia in as_guias(lugares, mapa, areas, vias)], "grades": as_grades(lugares, mapa, parte), "cancelas": as_cancelas(lugares, parte, vias),
        "plantas": as_plantas(lugares, mapa, parte, fileiras, vias), "postes": os_postes(lugares, parte, fileiras, vias), "passarelas": as_passarelas(lugares, parte), "predios": predios, "casas": as_casas(lugares, mapa, parte, vias),
    }
    pedacos = reparte_por_pedaco(lugares, parte, listas)
    for pedaco, area in as_areas_da_parte(lugares, parte, areas):
        pedacos.setdefault(pedaco, {}).setdefault("areas", []).append(area)
    conteudo = {"chao": {"x0": float(mapa.origem[0]), "z0": float(mapa.origem[1])}, "pedacos": pedacos}
    texto = json.dumps(conteudo, ensure_ascii=False, separators=(",", ":"))
    (pasta / f"{numero:02d}.json").write_text(texto, encoding="utf-8", newline="\n")
    mapa.imagem.save(pasta / f"{numero:02d}.png", optimize=True)
    montados = {predio["i"] for predio in predios}
    contagem = {nome: sum(len(pedaco.get(nome, [])) for pedaco in pedacos.values()) for nome in (*listas, "areas")}
    contagem["vagas"] = sum(fileira[4] for pedaco in pedacos.values() for fileira in pedaco.get("vagas", []))
    return {
        "numero": numero, "contagem": contagem, "tamanho": len(texto), "agulhas": as_agulhas(lugares, parte), "nomes": os_nomes(pedacos), "rotas": as_rotas(lugares, parte, vias),
        "contornos": [contorno for nome, contorno, *_ in parte.predios if nome in montados],
    }


def as_rotas(lugares, parte, vias):
    achadas = []
    for pontos, largura, faixas in rotas(vias):
        s = float(lugares.de(pontos)[1].mean())
        if parte.de <= s < parte.ate:
            achadas.append({"p": dm(so_as_quinas(pontos)), "l": round(largura * 10), "f": faixas, "s": round(s)})
    return achadas


def os_nomes(pedacos):
    """O que se lê nas fachadas: o nome do prédio e o das lojas dele."""
    predios = [predio for pedaco in pedacos.values() for predio in pedaco.get("predios", [])]
    return sorted({nome for predio in predios for nome in [*predio.get("l", []), *([predio["n"]] if "n" in predio else [])]})


def exporta(avenida, perfil, pasta, grava, so_estas=None):
    """Grava tudo e devolve os contornos dos prédios que saem do predios.json."""
    pasta_das_partes = pasta / "detalhe"
    pasta_das_partes.mkdir(exist_ok=True)
    tarefas = [(numero, de, ate, avenida, perfil, pasta_das_partes) for numero, (de, ate) in enumerate(PARTES) if so_estas is None or numero in so_estas]
    with ProcessPoolExecutor(AO_MESMO_TEMPO) as fila:
        prontas = list(fila.map(exporta_a_parte, tarefas))
    for pronta in prontas:
        print(f"  parte {pronta['numero']}: {pronta['tamanho'] / 1024:.0f} KB; " + ", ".join(f"{quantos} {nome}" for nome, quantos in pronta["contagem"].items()))
    if so_estas is None:
        as_rotas_todas = arruma_as_rotas([rota for pronta in prontas for rota in pronta["rotas"]])
        grava("detalhe.json", {
            "de": DE, "ate": ATE, "ladoAte": LADO_ATE, "partes": [{"de": de, "ate": ate} for de, ate in PARTES], "chao": {"tom": TOM, "tipos": TIPOS_DO_CHAO},
            "vaos": VAOS, "vaoComLateral": VAO_COM_LATERAL, "pontas": [SEM_LATERAL[0][0], SEM_LATERAL[1][1]],
            "agulhas": [agulha for pronta in prontas for agulha in pronta["agulhas"]], "rotas": as_rotas_todas, "cruzamentos": os_cruzamentos(as_rotas_todas), "morroPerto": MORRO_PERTO,
            "nomes": sorted({nome for pronta in prontas for nome in pronta["nomes"]}),
        })
    return [contorno for pronta in prontas for contorno in pronta["contornos"]]
