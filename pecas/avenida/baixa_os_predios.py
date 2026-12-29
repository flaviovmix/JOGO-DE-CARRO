"""Baixa uma vez, do OpenStreetMap, o que fica em pé em volta da Avenida das Américas e guarda em dados-do-mapa:

  predios.json    cada prédio até PREDIOS_ATE do caminho: o contorno, os andares ou a altura (quando o mapa diz),
                  o tipo e o nome
  coisas.json     as passarelas, os pontos de ônibus, os postos de gasolina, os estacionamentos, os muros e as
                  torres que o mapa marca perto da avenida

    python -I -X utf8 pecas/avenida/baixa_a_avenida.py    (antes, uma vez: a rota)
    python -I -X utf8 pecas/avenida/baixa_os_predios.py   baixa só o que falta

A pergunta vai em pedaços do caminho: inteira, o servidor público desiste no meio.
Mapa: © colaboradores do OpenStreetMap. Só usa a biblioteca padrão.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from baixa_a_avenida import PASTA, numero_do_no  # noqa: E402
from baixa_a_regiao import desenho_conferido, pergunta_ao_overpass  # noqa: E402

PREDIOS_ATE = 900                   # m de cada lado do caminho
COISAS_ATE = 140
PONTOS_POR_PEDACO = 40              # pontos da rota em cada pergunta
MARCAS_DO_PREDIO = ("building", "building:levels", "height", "name", "amenity", "shop", "office", "building:colour",
                    "building:material", "roof:shape", "building:min_level", "min_height", "tourism", "leisure")
MARCAS_DA_COISA = ("highway", "bridge", "name", "amenity", "barrier", "man_made", "shelter", "layer", "advertising",
                   "leisure", "natural", "public_transport", "brand", "covered", "height")


def linha_do_overpass(pontos):
    return ",".join(f"{lat:.6f},{lon:.6f}" for lon, lat in pontos)


def pergunta_dos_predios(pontos):
    perto = f"(around:{PREDIOS_ATE},{linha_do_overpass(pontos)})"
    return f'[out:json][timeout:170];(way["building"]{perto};relation["building"]{perto};);out geom;'


def pergunta_das_coisas(pontos):
    perto = f"(around:{COISAS_ATE},{linha_do_overpass(pontos)})"
    return (f'[out:json][timeout:170];(way["highway"="footway"]["bridge"]{perto};way["highway"="steps"]["bridge"]{perto};'
            f'way["man_made"="bridge"]{perto};node["highway"="bus_stop"]{perto};nwr["amenity"="fuel"]{perto};'
            f'way["amenity"="parking"]{perto};way["barrier"~"^(wall|fence|hedge)$"]{perto};'
            f'node["man_made"~"^(mast|tower)$"]{perto};nwr["advertising"]{perto};way["leisure"="swimming_pool"]{perto};'
            f');out geom;')


def guardada(arquivo, pergunta):
    """Cada resposta fica guardada com a pergunta dela: rodar de novo só pede o que falta."""
    if arquivo.exists():
        antiga = json.loads(arquivo.read_text(encoding="utf-8"))
        if antiga.get("pergunta") == pergunta:
            return antiga["resposta"]
    resposta = pergunta_ao_overpass(pergunta)
    if "error" in str(resposta.get("remark", "")).lower():
        raise RuntimeError(f"o servidor respondeu com erro (não guardei): {resposta['remark']}")
    arquivo.parent.mkdir(parents=True, exist_ok=True)
    arquivo.write_text(json.dumps({"pergunta": pergunta, "resposta": resposta}), encoding="utf-8")
    return resposta


def pede_em_pedacos(pontos, faz_a_pergunta, nome):
    """Todos os elementos do caminho inteiro, sem repetir o que caiu em dois pedaços."""
    achados = {}
    comecos = range(0, len(pontos) - 1, PONTOS_POR_PEDACO)
    for numero, comeco in enumerate(comecos, start=1):
        pedaco = pontos[comeco:comeco + PONTOS_POR_PEDACO + 1]
        resposta = guardada(PASTA / f"{nome}-partes" / f"{numero:02d}.json", faz_a_pergunta(pedaco))
        for elemento in resposta.get("elements", []):
            achados[(elemento["type"], elemento["id"])] = elemento
        print(f"  {nome}, pedaço {numero} de {len(comecos)}: {len(achados)} até aqui", flush=True)
    return list(achados.values())


def marcas_que_ficam(elemento, quais):
    return {chave: str(valor)[:80] for chave, valor in elemento.get("tags", {}).items() if chave in quais}


def contornos_de(elemento):
    """Os anéis de fora do prédio, cada um como lista de (longitude, latitude)."""
    if elemento["type"] == "way":
        desenho = desenho_conferido(elemento.get("geometry"))
        return [desenho] if desenho else []
    aneis = [desenho_conferido(membro.get("geometry")) for membro in elemento.get("members", [])
             if membro.get("role") in ("outer", "outline", "")]
    return [anel for anel in aneis if anel]


def arruma_os_predios(elementos):
    predios = []
    for elemento in elementos:
        for contorno in contornos_de(elemento):
            if len(contorno) >= 4:
                predios.append({"id": numero_do_no(elemento["id"]), "marcas": marcas_que_ficam(elemento, MARCAS_DO_PREDIO),
                                "contorno": contorno})
    return predios


def arruma_as_coisas(elementos):
    coisas = []
    for elemento in elementos:
        if elemento["type"] == "node":
            desenho = desenho_conferido([elemento, elemento])
            desenho = desenho[:1] if desenho else None
        elif elemento["type"] == "way":
            desenho = desenho_conferido(elemento.get("geometry"))
        else:
            desenho = next(iter(contornos_de(elemento)), None)
        if desenho:
            coisas.append({"id": numero_do_no(elemento["id"]), "marcas": marcas_que_ficam(elemento, MARCAS_DA_COISA),
                           "desenho": desenho})
    return coisas


def main():
    rota = json.loads((PASTA / "rota.json").read_text(encoding="utf-8"))
    predios = arruma_os_predios(pede_em_pedacos(rota["pontos"], pergunta_dos_predios, "predios"))
    (PASTA / "predios.json").write_text(json.dumps(predios, ensure_ascii=False), encoding="utf-8")
    com_altura = sum(1 for predio in predios if "building:levels" in predio["marcas"] or "height" in predio["marcas"])
    print(f"prédios: {len(predios)}, {com_altura} com os andares ou a altura no mapa")
    coisas = arruma_as_coisas(pede_em_pedacos(rota["pontos"], pergunta_das_coisas, "coisas"))
    (PASTA / "coisas.json").write_text(json.dumps(coisas, ensure_ascii=False), encoding="utf-8")
    print(f"coisas: {len(coisas)}")


if __name__ == "__main__":
    main()
