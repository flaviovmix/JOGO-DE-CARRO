"""Baixa uma vez, de fontes públicas, o que o traçado real da Avenida das Américas precisa, e guarda em
D:/UNREAL/pista-de-teste-do-carro/avenida:

  rota.json        o caminho de carro (OSRM, sobre o OpenStreetMap): da boca oeste do túnel da Grota Funda,
                   no tubo que vai pra Barra, até São Conrado depois do Túnel do Joá. Cada ponto é um nó do mapa
  vias.json        as vias do OpenStreetMap que passam por esses nós: nome, túnel, ponte e nível
  entorno.json     o que fica até 130 m do caminho (etapa 3): a mão contrária, as pistas laterais, o corredor
                   do BRT, as ruas que cruzam, as estações do BRT, os semáforos e as faixas de pedestre
  relevo/z_x_y.png os ladrilhos de altura do terreno (terrarium, da AWS, sem chave)

    python -I baixa_a_avenida.py            baixa só o que falta
    python -I baixa_a_avenida.py --de-novo  baixa tudo outra vez

Mapa: © colaboradores do OpenStreetMap. Só usa a biblioteca padrão e o Pillow (pra conferir os ladrilhos).
"""
import io
import json
import math
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

PASTA = Path(__file__).resolve().parents[2] / "dados-do-mapa"
QUEM_PEDE = "map-data-script/1.0"             # genérico: nada do projeto nem de ninguém

# Pontos (longitude, latitude) achados no OpenStreetMap em 24/11/2026.
BOCA_OESTE_DA_GROTA_FUNDA = (-43.53150, -23.01185)   # tubo 161859413, o do sentido Barra
SAO_CONRADO = (-43.27600, -23.00300)                  # depois do Túnel do Joá: a rota passa pelo túnel inteiro
ROTA = ("https://router.project-osrm.org/route/v1/driving/{}?overview=full&geometries=geojson"
        "&annotations=nodes&steps=true")
OVERPASS = "https://overpass-api.de/api/interpreter"
RELEVO = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
ZOOM_DO_RELEVO = 14                                    # uns 9 m por ponto aqui no Rio
CAIXA_DO_RIO = {"lon": (-43.8, -43.1), "lat": (-23.1, -22.7)}
ENTORNO_ATE = 130                                      # m de cada lado do caminho
VIAS_DO_ENTORNO = "^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|busway)(_link)?$"
MARCAS_QUE_FICAM = ("highway", "lanes", "oneway", "bridge", "tunnel", "layer", "name", "public_transport", "crossing")
TENTATIVAS = 4
ESPERA_ENTRE_TENTATIVAS = 30                           # s: o Overpass devolve 504 quando está ocupado


def pede(url, dados=None):
    """Baixa uma vez, tentando de novo se o servidor estiver ocupado."""
    pedido = urllib.request.Request(url, data=dados, headers={"User-Agent": QUEM_PEDE})
    for tentativa in range(1, TENTATIVAS + 1):
        try:
            with urllib.request.urlopen(pedido, timeout=120) as resposta:
                return resposta.read()
        except OSError as erro:
            if tentativa == TENTATIVAS:
                raise
            print(f"  {erro}; tento de novo em {ESPERA_ENTRE_TENTATIVAS} s")
            time.sleep(ESPERA_ENTRE_TENTATIVAS)


def confere_ponto(lon, lat):
    """Tudo que vem de fora passa por aqui: só número, e dentro do Rio."""
    if not all(isinstance(valor, (int, float)) for valor in (lon, lat)):
        raise ValueError(f"ponto que não é número: {lon}, {lat}")
    if not (CAIXA_DO_RIO["lon"][0] < lon < CAIXA_DO_RIO["lon"][1] and CAIXA_DO_RIO["lat"][0] < lat < CAIXA_DO_RIO["lat"][1]):
        raise ValueError(f"ponto fora do Rio: {lon}, {lat}")


def numero_do_no(no):
    """O OSRM manda os nós de número grande como 12152276120.0: volta a ser número inteiro."""
    if isinstance(no, float) and no.is_integer():
        no = int(no)
    if not isinstance(no, int) or no <= 0:
        raise ValueError(f"nó que não é número: {no!r}")
    return no


def baixa_a_rota():
    pontos = ";".join(f"{lon},{lat}" for lon, lat in (BOCA_OESTE_DA_GROTA_FUNDA, SAO_CONRADO))
    resposta = json.loads(pede(ROTA.format(pontos)))
    if resposta.get("code") != "Ok":
        raise RuntimeError(f"a rota não veio: {resposta.get('code')} {resposta.get('message')}")
    trajeto = resposta["routes"][0]
    caminho = trajeto["geometry"]["coordinates"]
    nos = [numero_do_no(no) for perna in trajeto["legs"] for no in perna["annotation"]["nodes"]]
    if len(caminho) != len(nos):
        raise RuntimeError("a rota veio com pontos e nós de tamanhos diferentes")
    for lon, lat in caminho:
        confere_ponto(lon, lat)
    ruas = [{"metros": round(passo["distance"]), "nome": passo["name"], "comeca_em": passo["maneuver"]["location"]}
            for perna in trajeto["legs"] for passo in perna["steps"]]
    for rua in ruas:
        confere_ponto(*rua["comeca_em"])
    return {"pontos": caminho, "nos": nos, "ruas": ruas, "metros": trajeto["distance"]}


def baixa_as_vias(pontos, nos):
    """As vias de carro que passam pelos nós da rota, com os nós de cada uma (pra saber qual liga dois nós).
    Pergunta pela caixa em volta da rota: pela lista de nós o Overpass devolvia 502 (24/11/2026)."""
    lons, lats = [lon for lon, _ in pontos], [lat for _, lat in pontos]
    caixa = f"{min(lats) - 0.005},{min(lons) - 0.005},{max(lats) + 0.005},{max(lons) + 0.005}"
    pergunta = f'[out:json][timeout:90];way[highway~"^(motorway|trunk|primary|secondary)(_link)?$"]({caixa});out body;'
    resposta = json.loads(pede(OVERPASS, urllib.parse.urlencode({"data": pergunta}).encode()))
    da_rota = set(nos)
    vias = [{"id": via["id"], "nos": via["nodes"], "marcas": via.get("tags", {})}
            for via in resposta["elements"] if via.get("type") == "way" and da_rota.intersection(via["nodes"])]
    if not vias:
        raise RuntimeError("o Overpass não devolveu via nenhuma")
    return vias


def pergunta_do_entorno(pontos):
    """Tudo que interessa até ENTORNO_ATE do caminho: o Overpass mede a distância à linha inteira da rota."""
    linha = ",".join(f"{lat:.6f},{lon:.6f}" for lon, lat in pontos)
    perto = f"(around:{ENTORNO_ATE},{linha})"
    return (f'[out:json][timeout:180];(way[highway~"{VIAS_DO_ENTORNO}"]{perto};'
            f'way[public_transport~"^(platform|station)$"]{perto};'
            f'node[highway~"^(traffic_signals|crossing)$"]{perto};);out body geom;')


def so_as_marcas_que_ficam(elemento):
    return {chave: str(valor) for chave, valor in elemento.get("tags", {}).items() if chave in MARCAS_QUE_FICAM}


def via_do_entorno(elemento):
    desenho = [(ponto["lon"], ponto["lat"]) for ponto in elemento.get("geometry", [])]
    for lon, lat in desenho:
        confere_ponto(lon, lat)
    return {"id": numero_do_no(elemento["id"]), "marcas": so_as_marcas_que_ficam(elemento), "desenho": desenho}


def ponto_do_entorno(elemento):
    confere_ponto(elemento["lon"], elemento["lat"])
    return {"id": numero_do_no(elemento["id"]), "marcas": so_as_marcas_que_ficam(elemento),
            "lugar": (elemento["lon"], elemento["lat"])}


def baixa_o_entorno(pontos):
    pergunta = pergunta_do_entorno(pontos)
    resposta = json.loads(pede(OVERPASS, urllib.parse.urlencode({"data": pergunta}).encode()))
    elementos = resposta.get("elements", [])
    vias = [via_do_entorno(e) for e in elementos if e.get("type") == "way" and len(e.get("geometry", [])) >= 2]
    pontos_soltos = [ponto_do_entorno(e) for e in elementos if e.get("type") == "node"]
    if not vias:
        raise RuntimeError("o Overpass não devolveu o entorno")
    return {"vias": vias, "pontos": pontos_soltos}


def ladrilho_de(lon, lat, zoom=ZOOM_DO_RELEVO):
    """O número do ladrilho (x, y) e onde o ponto cai dentro dele, em pixels de 0 a 256."""
    quantos = 2 ** zoom
    x = (lon + 180.0) / 360.0 * quantos
    y = (1.0 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2.0 * quantos
    return x, y


def baixa_o_relevo(pontos):
    pasta = PASTA / "relevo"
    pasta.mkdir(parents=True, exist_ok=True)
    precisa = {tuple(int(valor) for valor in ladrilho_de(lon, lat)) for lon, lat in pontos}
    vizinhos = {(x + dx, y + dy) for x, y in precisa for dx in (-1, 0, 1) for dy in (-1, 0, 1)}
    baixados = 0
    for x, y in sorted(vizinhos):
        arquivo = pasta / f"{ZOOM_DO_RELEVO}_{x}_{y}.png"
        if arquivo.exists():
            continue
        imagem = pede(RELEVO.format(z=ZOOM_DO_RELEVO, x=x, y=y))
        if Image.open(io.BytesIO(imagem)).size != (256, 256):
            raise RuntimeError(f"ladrilho estranho: {x}, {y}")
        arquivo.write_bytes(imagem)
        baixados += 1
    print(f"relevo: {len(vizinhos)} ladrilhos ({baixados} baixados agora)")


def grava(nome, conteudo):
    (PASTA / nome).write_text(json.dumps(conteudo, ensure_ascii=False), encoding="utf-8")


def main():
    de_novo = "--de-novo" in sys.argv[1:]
    PASTA.mkdir(parents=True, exist_ok=True)
    if de_novo or not (PASTA / "rota.json").exists():
        grava("rota.json", baixa_a_rota())
    rota = json.loads((PASTA / "rota.json").read_text(encoding="utf-8"))
    print(f"rota: {rota['metros'] / 1000:.1f} km, {len(rota['pontos'])} pontos")
    for rua in rota["ruas"]:
        print(f"  {rua['metros']:>6} m  {rua['nome']}")
    if de_novo or not (PASTA / "vias.json").exists():
        grava("vias.json", baixa_as_vias(rota["pontos"], rota["nos"]))
    print(f"vias: {len(json.loads((PASTA / 'vias.json').read_text(encoding='utf-8')))}")
    if de_novo or not (PASTA / "entorno.json").exists():
        grava("entorno.json", baixa_o_entorno(rota["pontos"]))
    entorno = json.loads((PASTA / "entorno.json").read_text(encoding="utf-8"))
    print(f"entorno: {len(entorno['vias'])} vias e {len(entorno['pontos'])} semáforos e faixas de pedestre")
    baixa_o_relevo(rota["pontos"])


if __name__ == "__main__":
    main()
