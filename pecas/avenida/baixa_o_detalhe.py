"""Baixa uma vez, do OpenStreetMap, TUDO o que o mapa tem em volta da avenida na planície (do Recreio ao Jardim Oceânico) e
guarda em dados-do-mapa/detalhe/NN.json, com todas as marcas de cada coisa: uma parte por trecho de 2,4 km.

Os outros baixa_*.py guardam recortes da avenida inteira; aqui o detalhe é maior: vaga, corredor de estacionamento, mão
da rua, viaduto, cancela, árvore, loja.

    python -I -X utf8 pecas/avenida/baixa_a_avenida.py    (antes, uma vez: a rota)
    python -I -X utf8 pecas/avenida/baixa_o_detalhe.py    baixa só o que falta

Mapa: © colaboradores do OpenStreetMap. Usa o numpy só pra saber por onde a avenida passa.
"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parent.parent)]
from aplaina_a_planicie import PARTES  # noqa: E402
from baixa_a_avenida import PASTA, confere_ponto  # noqa: E402
from baixa_os_predios import guardada  # noqa: E402
from tracado_da_avenida import METROS_POR_GRAU_DE_LATITUDE, monta_a_avenida  # noqa: E402

SAIDA = PASTA / "detalhe"
LADO = 660.0                        # m de cada lado da avenida
TAMANHO_DA_MARCA = 90               # letras: texto maior que isso não é nome de nada
MAIOR_DESENHO = 6000                # pontos: divisa de município e lagoa inteira não cabem num quarteirão


def caixa_da_parte(avenida, de, ate):
    """Sul, oeste, norte e leste do pedaço da avenida, com folga dos lados."""
    linhas = (avenida.pista.metros >= de - 150) & (avenida.pista.metros <= ate + 150)
    lon_lat = pro_mapa(avenida, avenida.pista.meio[linhas, :2])
    folga = LADO / METROS_POR_GRAU_DE_LATITUDE
    (oeste, sul), (leste, norte) = lon_lat.min(axis=0), lon_lat.max(axis=0)
    return sul - folga, oeste - folga * 0.35, norte + folga, leste + folga * 0.35


def pro_mapa(avenida, pontos):
    """O caminho de volta do do_mapa: metros do jogo pra longitude e latitude. A conta é uma reta, três pontos resolvem."""
    base = np.array(((-43.40, -23.0), (-43.39, -23.0), (-43.40, -22.99)))
    a, b, c = avenida.do_mapa(base)
    passos = np.linalg.solve(np.column_stack((b - a, c - a)), (np.asarray(pontos) - a).T).T
    return base[0] + passos * 0.01


def pergunta_da_caixa(caixa):
    lados = ",".join(f"{valor:.5f}" for valor in caixa)
    return (f'[out:json][timeout:170];(node({lados})[~"^(natural|barrier|highway|man_made|amenity|shop|name)$"~"."];way({lados});'
            f'relation({lados})["type"="multipolygon"];);out geom;')


def ponto_conferido(ponto):
    if ponto is None:
        return None
    confere_ponto(ponto["lon"], ponto["lat"])
    return [round(ponto["lon"], 7), round(ponto["lat"], 7)]


def desenho_do(elemento):
    """O desenho de um caminho (ou do membro de uma relação); ponto sem lugar sai."""
    return [ponto for ponto in map(ponto_conferido, elemento.get("geometry") or []) if ponto]


def marcas_do(elemento):
    return {str(chave)[:60]: str(valor)[:TAMANHO_DA_MARCA] for chave, valor in elemento.get("tags", {}).items()}


def arruma(elemento):
    """Um elemento do Overpass no feitio curto daqui, ou None quando ele não diz nada."""
    marcas = marcas_do(elemento)
    if not marcas:
        return None
    curto = {"tipo": elemento["type"], "id": int(elemento["id"]), "marcas": marcas}
    if elemento["type"] == "node":
        return {**curto, "desenho": [ponto_conferido(elemento)]}
    if elemento["type"] == "way":
        desenho = desenho_do(elemento)
        return {**curto, "desenho": desenho} if desenho else None
    membros = [{"papel": str(membro.get("role", ""))[:20], "desenho": desenho_do(membro)} for membro in elemento.get("members", []) if membro.get("type") == "way"]
    membros = [membro for membro in membros if len(membro["desenho"]) > 1]
    return {**curto, "membros": membros} if membros and sum(len(membro["desenho"]) for membro in membros) < MAIOR_DESENHO else None


def main():
    avenida = monta_a_avenida()
    SAIDA.mkdir(exist_ok=True)
    for numero, (de, ate) in enumerate(PARTES):
        arquivo = SAIDA / f"{numero:02d}.json"
        resposta = guardada(PASTA / "detalhe-partes" / f"{numero:02d}.json", pergunta_da_caixa(caixa_da_parte(avenida, de, ate)))
        coisas = [curto for curto in map(arruma, resposta.get("elements", [])) if curto]
        arquivo.write_text(json.dumps(coisas, ensure_ascii=False), encoding="utf-8")
        print(f"  parte {numero} (km {de / 1000:.1f} a {ate / 1000:.1f}): {len(coisas)} coisas, {arquivo.stat().st_size / 1024:.0f} KB", flush=True)


if __name__ == "__main__":
    main()
