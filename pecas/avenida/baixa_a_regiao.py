"""Baixa uma vez, de fontes públicas, a geografia em volta da Avenida das Américas (etapa 4: morros, vegetação e
relevo) e guarda em D:/UNREAL/pista-de-teste-do-carro/avenida:

  regiao.json          do OpenStreetMap, na caixa da região: as áreas de água, mata, restinga, mangue, areia,
                       pedra e grama (cada uma com os pedaços do contorno) e os rios e canais (linhas)
  arvores.json         do OpenStreetMap, até 150 m do caminho: as árvores marcadas uma a uma e as fileiras
  relevo-largo/z_x_y   os ladrilhos de altura da região inteira (terrarium, da AWS, sem chave): as montanhas
                       da Pedra Branca, da Tijuca e da Gávea, que a etapa 2 não precisava

    python -I baixa_a_avenida.py      (antes, uma vez: a rota)
    python -I baixa_a_regiao.py       baixa só o que falta
    python -I baixa_a_regiao.py --de-novo

Mapa: © colaboradores do OpenStreetMap. Só usa a biblioteca padrão e o Pillow (pra conferir os ladrilhos).
"""
import io
import json
import sys
import urllib.parse
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from baixa_a_avenida import OVERPASS, PASTA, RELEVO, confere_ponto, ladrilho_de, numero_do_no, pede  # noqa: E402

# Em 25/11/2026 só o da mail.ru respondia; em 28/12/2026 o oficial responde na hora, então ele vai primeiro.
SERVIDORES_DO_OVERPASS = (OVERPASS, "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
                          "https://overpass.private.coffee/api/interpreter",
                          "https://overpass.kumi.systems/api/interpreter")
ZOOM_DO_RELEVO_LARGO = 13           # uns 17 m por ponto aqui no Rio: basta pra montanha vista de longe
GRAUS_POR_KM_DE_LATITUDE = 1 / 110.54
GRAUS_POR_KM_DE_LONGITUDE = 1 / 102.4  # na latitude do Rio (111,32 x cos 23 graus)
# Quanto a caixa passa do caminho, em km: ao norte ficam os picos da Pedra Branca (uns 8 km) e da Tijuca.
SOBRA_EM_KM = {"norte": 10.0, "sul": 5.0, "oeste": 5.0, "leste": 5.0}
ARVORES_ATE = 150                    # m de cada lado do caminho

# O que entra de cada marca do mapa, e em que tipo de chão vira.
TIPO_DO_CHAO = {("natural", "water"): "agua", ("waterway", "riverbank"): "agua",
                ("natural", "wood"): "mata", ("landuse", "forest"): "mata",
                ("natural", "scrub"): "restinga", ("natural", "heath"): "restinga",
                ("natural", "wetland"): "mangue",
                ("natural", "beach"): "areia", ("natural", "sand"): "areia",
                ("natural", "bare_rock"): "pedra",
                ("natural", "grassland"): "grama", ("landuse", "grass"): "grama", ("landuse", "meadow"): "grama",
                ("landuse", "recreation_ground"): "grama", ("leisure", "park"): "grama",
                ("leisure", "golf_course"): "grama", ("leisure", "pitch"): "grama"}
RIOS = "^(river|canal|stream|drain)$"


def caixa_da_regiao(pontos):
    """(sul, oeste, norte, leste) em graus: o caminho com a sobra de cada lado."""
    lons, lats = [lon for lon, _ in pontos], [lat for _, lat in pontos]
    return (min(lats) - SOBRA_EM_KM["sul"] * GRAUS_POR_KM_DE_LATITUDE,
            min(lons) - SOBRA_EM_KM["oeste"] * GRAUS_POR_KM_DE_LONGITUDE,
            max(lats) + SOBRA_EM_KM["norte"] * GRAUS_POR_KM_DE_LATITUDE,
            max(lons) + SOBRA_EM_KM["leste"] * GRAUS_POR_KM_DE_LONGITUDE)


def perguntas_da_regiao(caixa):
    """Uma pergunta por marca do TIPO_DO_CHAO (como via e como relação) e uma dos rios: a pergunta única com
    tudo dava 502 no Overpass (25/11/2026), e as pequenas passam."""
    texto_da_caixa = ",".join(f"{valor:.5f}" for valor in caixa)
    perguntas = [f'[out:json][timeout:180];(way["{chave}"="{valor}"]({texto_da_caixa});'
                 f'relation["{chave}"="{valor}"]({texto_da_caixa}););out geom;' for chave, valor in TIPO_DO_CHAO]
    perguntas.append(f'[out:json][timeout:180];way["waterway"~"{RIOS}"]({texto_da_caixa});out geom;')
    return perguntas


def pergunta_ao_overpass(pergunta):
    """Pergunta aos espelhos públicos do Overpass e, por último, ao oficial (que deu 502 seguido em 25/11/2026)."""
    dados = urllib.parse.urlencode({"data": pergunta}).encode()
    for servidor in SERVIDORES_DO_OVERPASS:
        try:
            return json.loads(pede(servidor, dados))
        except OSError as erro:
            print(f"  {servidor} não respondeu ({erro}); vou pro próximo")
    raise RuntimeError("nenhum servidor do Overpass respondeu")


def resposta_guardada(numero, pergunta):
    """Cada resposta fica guardada: se uma pergunta falhar, a rodada seguinte não refaz as que já vieram."""
    arquivo = PASTA / "regiao-partes" / f"{numero:02d}.json"
    if arquivo.exists():
        guardada = json.loads(arquivo.read_text(encoding="utf-8"))
        if guardada.get("pergunta") == pergunta:
            return guardada["resposta"]
    resposta = pergunta_ao_overpass(pergunta)
    if "error" in str(resposta.get("remark", "")).lower():
        raise RuntimeError(f"o Overpass respondeu com erro (não guardei): {resposta['remark']}")
    arquivo.parent.mkdir(parents=True, exist_ok=True)
    arquivo.write_text(json.dumps({"pergunta": pergunta, "resposta": resposta}), encoding="utf-8")
    return resposta


def elementos_da_regiao(caixa):
    """Tudo o que as perguntas devolvem, sem repetir o que veio em duas (uma área com duas marcas)."""
    vistos, elementos = set(), []
    for numero, pergunta in enumerate(perguntas_da_regiao(caixa), start=1):
        resposta = resposta_guardada(numero, pergunta)
        novos = [e for e in resposta.get("elements", []) if (e.get("type"), e.get("id")) not in vistos]
        vistos.update((e.get("type"), e.get("id")) for e in novos)
        elementos += novos
        print(f"  pergunta {numero} de {len(TIPO_DO_CHAO) + 1}: {len(novos)} elementos")
    return elementos


def tipo_do_chao(marcas):
    for (chave, valor), tipo in TIPO_DO_CHAO.items():
        if marcas.get(chave) == valor:
            return tipo
    return None


def desenho_conferido(geometria):
    """Os pontos (lon, lat) de uma linha do mapa, ou None se algum não for número ou cair fora do Rio."""
    desenho = [(ponto["lon"], ponto["lat"]) for ponto in geometria or [] if ponto]
    try:
        for lon, lat in desenho:
            confere_ponto(lon, lat)
    except ValueError:
        return None
    return desenho if len(desenho) >= 2 else None


def pedacos_da_area(elemento):
    """[(papel, desenho)]: a via fechada é um pedaço só; a relação traz os pedaços de fora e os buracos."""
    if elemento["type"] == "way":
        desenho = desenho_conferido(elemento.get("geometry"))
        return [("outer", desenho)] if desenho else []
    pedacos = []
    for membro in elemento.get("members", []):
        desenho = desenho_conferido(membro.get("geometry"))
        if membro.get("type") == "way" and membro.get("role") in ("outer", "inner") and desenho:
            pedacos.append((membro["role"], desenho))
    return pedacos


def rio_do_mapa(elemento):
    desenho = desenho_conferido(elemento.get("geometry"))
    if not desenho:
        return None
    marcas = elemento.get("tags", {})
    return {"id": numero_do_no(elemento["id"]), "tipo": marcas.get("waterway"), "largura": marcas.get("width"),
            "desenho": desenho}


def baixa_a_cobertura(caixa):
    areas, rios, descartados = [], [], 0
    for elemento in elementos_da_regiao(caixa):
        marcas = elemento.get("tags", {})
        if elemento.get("type") == "way" and marcas.get("waterway") and not tipo_do_chao(marcas):
            rio = rio_do_mapa(elemento)
            rios += [rio] if rio else []
            descartados += 0 if rio else 1
            continue
        tipo, pedacos = tipo_do_chao(marcas), pedacos_da_area(elemento)
        if tipo and pedacos:
            areas.append({"id": numero_do_no(elemento["id"]), "tipo": tipo, "pedacos": pedacos})
        else:
            descartados += 1
    if not areas:
        raise RuntimeError("o Overpass não devolveu área nenhuma")
    print(f"  {descartados} elementos sem desenho que sirva (fora do Rio ou sem pontos) ficaram de fora")
    return {"caixa": caixa, "areas": areas, "rios": rios}


def pergunta_das_arvores(pontos):
    linha = ",".join(f"{lat:.6f},{lon:.6f}" for lon, lat in pontos)
    perto = f"(around:{ARVORES_ATE},{linha})"
    return f'[out:json][timeout:180];(node["natural"="tree"]{perto};way["natural"="tree_row"]{perto};);out geom;'


def baixa_as_arvores(pontos):
    resposta = pergunta_ao_overpass(pergunta_das_arvores(pontos))
    soltas, fileiras = [], []
    for elemento in resposta.get("elements", []):
        if elemento.get("type") == "node":
            try:
                confere_ponto(elemento.get("lon"), elemento.get("lat"))
            except ValueError:
                continue
            soltas.append((elemento["lon"], elemento["lat"]))
        elif elemento.get("type") == "way" and desenho_conferido(elemento.get("geometry")):
            fileiras.append(desenho_conferido(elemento["geometry"]))
    return {"soltas": soltas, "fileiras": fileiras}


def baixa_o_relevo_largo(caixa):
    """Todos os ladrilhos que cobrem a caixa, no zoom de longe."""
    sul, oeste, norte, leste = caixa
    x_de, y_de = (int(valor) for valor in ladrilho_de(oeste, norte, ZOOM_DO_RELEVO_LARGO))
    x_ate, y_ate = (int(valor) for valor in ladrilho_de(leste, sul, ZOOM_DO_RELEVO_LARGO))
    pasta = PASTA / "relevo-largo"
    pasta.mkdir(parents=True, exist_ok=True)
    baixados = 0
    for x in range(x_de, x_ate + 1):
        for y in range(y_de, y_ate + 1):
            arquivo = pasta / f"{ZOOM_DO_RELEVO_LARGO}_{x}_{y}.png"
            if arquivo.exists():
                continue
            imagem = pede(RELEVO.format(z=ZOOM_DO_RELEVO_LARGO, x=x, y=y))
            if Image.open(io.BytesIO(imagem)).size != (256, 256):
                raise RuntimeError(f"ladrilho estranho: {x}, {y}")
            arquivo.write_bytes(imagem)
            baixados += 1
    quantos = (x_ate - x_de + 1) * (y_ate - y_de + 1)
    print(f"relevo largo: {quantos} ladrilhos de {x_de},{y_de} a {x_ate},{y_ate} ({baixados} baixados agora)")


def grava(nome, conteudo):
    (PASTA / nome).write_text(json.dumps(conteudo, ensure_ascii=False), encoding="utf-8")


def main():
    de_novo = "--de-novo" in sys.argv[1:]
    rota = json.loads((PASTA / "rota.json").read_text(encoding="utf-8"))
    caixa = caixa_da_regiao(rota["pontos"])
    if de_novo or not (PASTA / "regiao.json").exists():
        grava("regiao.json", baixa_a_cobertura(caixa))
    regiao = json.loads((PASTA / "regiao.json").read_text(encoding="utf-8"))
    contagem = {}
    for area in regiao["areas"]:
        contagem[area["tipo"]] = contagem.get(area["tipo"], 0) + 1
    print(f"região: {', '.join(f'{quantas} de {tipo}' for tipo, quantas in sorted(contagem.items()))} e {len(regiao['rios'])} rios")
    if de_novo or not (PASTA / "arvores.json").exists():
        grava("arvores.json", baixa_as_arvores(rota["pontos"]))
    arvores = json.loads((PASTA / "arvores.json").read_text(encoding="utf-8"))
    print(f"árvores do mapa: {len(arvores['soltas'])} soltas e {len(arvores['fileiras'])} fileiras")
    baixa_o_relevo_largo(caixa)


if __name__ == "__main__":
    main()
