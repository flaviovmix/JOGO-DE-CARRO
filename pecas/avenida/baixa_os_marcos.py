"""Baixa uma vez, do OpenStreetMap, o contorno dos lugares que marcam a Avenida das Américas e guarda em
D:/UNREAL/pista-de-teste-do-carro/avenida/marcos.json.

Pedido dele (25/11/2026), depois de jogar: *"quero que tenha pelo menos marcadores importantes"*, nesta ordem, que
é a ordem do caminho. Os números do mapa foram achados pela busca de shoppings, mercados e estações até 1,5 km da
rota (no mesmo dia); o Mundial e o Guanabara têm duas lojas perto da rota, e ficaram as que caem na ordem dele (a
do Mundial no km 9 e a do Guanabara no km 20, e não as do km 24 e do km 6).

    python -I baixa_os_marcos.py

Mapa: © colaboradores do OpenStreetMap. Só usa a biblioteca padrão.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from baixa_a_avenida import PASTA  # noqa: E402
from baixa_a_regiao import pergunta_ao_overpass  # noqa: E402

# (texto da placa, tipo do lugar, elemento do OpenStreetMap). O tipo decide a altura quando o mapa não diz.
MARCOS = (("RECREIO SHOPPING", "shopping", "way", 31366079),
          ("AMÉRICAS SHOPPING", "shopping", "way", 261947913),
          ("MERCADO MUNDIAL", "mercado", "way", 260832039),
          ("RIO DESIGN BARRA", "shopping", "way", 265128754),
          ("BARRASHOPPING", "shopping", "relation", 15800919),
          ("SUPERMERCADO GUANABARA", "mercado", "way", 145177376),
          ("METRÔ JARDIM OCEÂNICO", "metro", "node", 11154498637))
MARCAS_QUE_FICAM = ("name", "height", "building:levels", "shop", "station")


def pergunta():
    pedidos = "".join(f"{tipo}(id:{numero});" for _, _, tipo, numero in MARCOS)
    return f"[out:json][timeout:120];({pedidos});out geom;"


def contornos(elemento):
    """Os anéis de fora, cada um como lista de (longitude, latitude); o nó do metrô vira um ponto só."""
    if elemento["type"] == "node":
        return [[(elemento["lon"], elemento["lat"])]]
    if elemento["type"] == "way":
        return [[(ponto["lon"], ponto["lat"]) for ponto in elemento["geometry"]]]
    return [[(ponto["lon"], ponto["lat"]) for ponto in membro["geometry"]]
            for membro in elemento["members"] if membro.get("role") == "outer" and "geometry" in membro]


def monta_os_marcos(resposta):
    achados = {(elemento["type"], elemento["id"]): elemento for elemento in resposta.get("elements", [])}
    marcos = []
    for texto, tipo_do_lugar, tipo, numero in MARCOS:
        elemento = achados.get((tipo, numero))
        if elemento is None:
            raise RuntimeError(f"o mapa não devolveu {texto} ({tipo} {numero})")
        marcas = {chave: valor for chave, valor in elemento.get("tags", {}).items() if chave in MARCAS_QUE_FICAM}
        marcos.append({"texto": texto, "tipo": tipo_do_lugar, "osm": f"{tipo}/{numero}", "marcas": marcas,
                       "contornos": contornos(elemento)})
    return marcos


def main():
    marcos = monta_os_marcos(pergunta_ao_overpass(pergunta()))
    (PASTA / "marcos.json").write_text(json.dumps(marcos, ensure_ascii=False), encoding="utf-8")
    for marco in marcos:
        pontos = sum(len(anel) for anel in marco["contornos"])
        print(f"{marco['texto']}: {len(marco['contornos'])} contorno(s), {pontos} pontos, marcas {marco['marcas']}")


if __name__ == "__main__":
    main()
