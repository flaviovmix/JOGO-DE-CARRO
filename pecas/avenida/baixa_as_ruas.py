"""Baixa uma vez, do OpenStreetMap, o que falta pra vizinhança da avenida ter cara de bairro, e guarda em
dados-do-mapa:

  ruas.json    as ruas do bairro até RUAS_ATE do caminho: o desenho, o tipo e se é ponte ou túnel
  picos.json   os picos da região com a altitude de verdade (o relevo público apara a ponta dos picos finos)

    python -I -X utf8 pecas/avenida/baixa_a_avenida.py    (antes, uma vez: a rota)
    python -I -X utf8 pecas/avenida/baixa_as_ruas.py

Mapa: © colaboradores do OpenStreetMap. Só usa a biblioteca padrão.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from baixa_a_avenida import PASTA, confere_ponto  # noqa: E402
from baixa_a_regiao import caixa_da_regiao, desenho_conferido, pergunta_ao_overpass  # noqa: E402
from baixa_os_predios import linha_do_overpass, marcas_que_ficam, pede_em_pedacos  # noqa: E402

RUAS_ATE = 600                      # m de cada lado do caminho
TIPOS_DE_RUA = "^(primary|secondary|tertiary|unclassified|residential|living_street|service)(_link)?$"
MARCAS_DA_RUA = ("highway", "lanes", "bridge", "tunnel", "layer", "service")


def pergunta_das_ruas(pontos):
    perto = f"(around:{RUAS_ATE},{linha_do_overpass(pontos)})"
    return f'[out:json][timeout:170];way["highway"~"{TIPOS_DE_RUA}"]{perto};out geom;'


def arruma_as_ruas(elementos):
    ruas = []
    for elemento in elementos:
        desenho = desenho_conferido(elemento.get("geometry"))
        if desenho:
            ruas.append({"marcas": marcas_que_ficam(elemento, MARCAS_DA_RUA), "desenho": desenho})
    return ruas


def altitude(marcas):
    try:
        metros = float(str(marcas.get("ele", "")).replace(",", ".").split()[0])
    except (IndexError, ValueError):
        return None
    return metros if 20 < metros < 1100 else None      # o pico mais alto da cidade tem 1.025 m


def baixa_os_picos(caixa):
    texto_da_caixa = ",".join(f"{valor:.5f}" for valor in caixa)
    resposta = pergunta_ao_overpass(f'[out:json][timeout:90];node["natural"="peak"]({texto_da_caixa});out;')
    picos = []
    for elemento in resposta.get("elements", []):
        marcas = elemento.get("tags", {})
        metros = altitude(marcas)
        if metros is None:
            continue
        confere_ponto(elemento["lon"], elemento["lat"])
        picos.append({"nome": str(marcas.get("name", ""))[:60], "altitude": metros, "lugar": (elemento["lon"], elemento["lat"])})
    return picos


def grava(nome, conteudo):
    (PASTA / nome).write_text(json.dumps(conteudo, ensure_ascii=False), encoding="utf-8")


def main():
    pontos = json.loads((PASTA / "rota.json").read_text(encoding="utf-8"))["pontos"]
    ruas = arruma_as_ruas(pede_em_pedacos(pontos, pergunta_das_ruas, "ruas"))
    grava("ruas.json", ruas)
    print(f"ruas: {len(ruas)}")
    picos = baixa_os_picos(caixa_da_regiao(pontos))
    grava("picos.json", picos)
    print(f"picos: {len(picos)}; os mais altos: " + ", ".join(f"{p['nome']} {p['altitude']:.0f}" for p in sorted(picos, key=lambda p: -p["altitude"])[:8]))


if __name__ == "__main__":
    main()
