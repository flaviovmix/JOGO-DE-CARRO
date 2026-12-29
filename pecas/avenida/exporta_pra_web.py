"""Junta tudo o que o mapa disse da Avenida das Américas e grava pro jogo da web, em web/dados/avenida:

  avenida.json     o percurso: túneis, estações do BRT, cruzamentos, marcos, e onde está cada tabela do percurso.bin
  percurso.bin     de 2 em 2 m: o meio da pista e o corte atravessado (as treze tiras do perfil_da_avenida.py)
  relevo.bin       a altura da região, de 40 em 40 m, com os picos na altitude certa
  cobertura.png    o tipo de chão da região, de 10 em 10 m: cada tom de cinza é um tipo
  predios.json     o contorno, a altura e o jeito de cada prédio
  ruas.json        as ruas do bairro
  coisas.json      passarelas, pontos de ônibus, postos, estacionamentos, muros e as árvores do mapa
  detalhe*         tudo o que há em volta da avenida na planície (exporta_o_detalhe.py): ali ele manda no resto

    python -I -X utf8 pecas/avenida/exporta_pra_web.py

Os eixos daqui são os do Unreal (x pro leste, y pro sul, z pra cima). Na web o y vira z e o z vira y: é a mesma
avenida, sem espelhar. Só usa numpy e Pillow.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
sys.path.insert(0, str(AQUI))
import exporta_o_detalhe  # noqa: E402
from aplaina_a_planicie import ATE, DE, abre_os_vaos, aplaina  # noqa: E402
from coisas_do_detalhe import esta_dentro  # noqa: E402
from le_o_detalhe import LADO_ATE  # noqa: E402
from perfil_da_avenida import monta_o_perfil  # noqa: E402
from predios_da_avenida import bordas_da_rua, lugar_na_avenida, o_recheio, os_do_mapa, os_dos_marcos  # noqa: E402
from relevo_da_regiao import TIPOS, monta_a_regiao  # noqa: E402
from tracado_da_avenida import DADOS, monta_a_avenida  # noqa: E402
from tabelas_do_detalhe import BARRASHOPPING  # noqa: E402
from vizinhas_da_avenida import acha_a_vizinhanca  # noqa: E402

SAIDA = AQUI.parents[1] / "web" / "dados" / "avenida"
CREDITO = "Mapa: © colaboradores do OpenStreetMap (licença ODbL). Relevo: Terrain Tiles, no AWS Open Data."
JEITOS = ("torre", "baixo", "casa", "comercio", "vidro", "cobertura", "concreto")
SALTO_DO_RELEVO = 2                 # da grade de 20 m pra de 40 m
TIPOS_NA_WEB = TIPOS + ("predio", "rua")
TOM_POR_TIPO = 25                   # o tipo 3 vira o cinza 75: sobra folga pra leitura não errar de tipo
RAIO_DO_PICO = 130.0                # m
LARGURA_DA_RUA = {"primary": 11, "secondary": 10, "tertiary": 9, "unclassified": 7.5, "residential": 7.5, "living_street": 6, "service": 5}
RUAS_ATE = 560.0                    # m do meio da pista


class Tabelas:
    """Põe várias tabelas de números num arquivo só e anota onde cada uma começa."""

    def __init__(self):
        self.pedacos, self.indice, self.tamanho = [], {}, 0

    def poe(self, nome, valores, tipo):
        dados = np.ascontiguousarray(np.round(valores) if tipo != np.float32 else valores).astype(tipo).tobytes()
        dados += b"\0" * (-len(dados) % 4)
        self.indice[nome] = {"comeco": self.tamanho, "quantos": int(np.size(valores)), "tipo": np.dtype(tipo).name}
        self.pedacos.append(dados)
        self.tamanho += len(dados)

    def grava(self, arquivo):
        arquivo.write_bytes(b"".join(self.pedacos))


def le(nome):
    arquivo = DADOS / nome
    return json.loads(arquivo.read_text(encoding="utf-8")) if arquivo.exists() else []


def em_decimetros(pontos):
    return np.round(np.asarray(ponto_lista(pontos)) * 10).astype(int).tolist()


def ponto_lista(pontos):
    return np.asarray(pontos, dtype=np.float64).reshape(-1)


def tabelas_do_percurso(avenida, perfil):
    tabelas = Tabelas()
    meio = avenida.pista.meio
    rumo = np.unwrap(np.arctan2(avenida.pista.rumo[:, 1], avenida.pista.rumo[:, 0]))
    vira = np.sign(np.gradient(rumo))
    for nome, valores in (("x", meio[:, 0]), ("z", meio[:, 1]), ("y", meio[:, 2]), ("chao", avenida.chao),
                          ("curvatura", vira / avenida.pista.raio_da_curva), ("ponte", avenida.ponte)):
        tabelas.poe(nome, valores, np.float32)
    for numero, tira in enumerate(perfil.tiras):
        for nome, valores in (("esquerda", tira.esquerda), ("direita", tira.direita),
                              ("altoNaEsquerda", tira.altura_esquerda - meio[:, 2]), ("altoNaDireita", tira.altura_direita - meio[:, 2])):
            tabelas.poe(f"{nome}{numero}", np.nan_to_num(valores) * 100, np.int16)
        tabelas.poe(f"sobeNaEsquerda{numero}", tira.sobe_esquerda * 100, np.uint8)
        tabelas.poe(f"sobeNaDireita{numero}", tira.sobe_direita * 100, np.uint8)
        tabelas.poe(f"cortada{numero}", tira.cortada, np.uint8)
        tabelas.poe(f"faixas{numero}", np.nan_to_num(tira.faixas) if tira.faixas is not None else np.zeros(len(meio)), np.uint8)
    return tabelas


def levanta_os_picos(avenida, altura):
    """O relevo público apara a ponta dos picos finos: cada um sobe num morrinho até a altitude do mapa."""
    pontos, levantados = altura.pontos(), []
    for pico in le("picos.json"):
        lugar = avenida.do_mapa([pico["lugar"]])[0]
        longe = np.linalg.norm(pontos - lugar, axis=2)
        perto = longe < RAIO_DO_PICO * 1.5
        if not perto.any():
            continue
        falta = pico["altitude"] - altura.valores[perto].max()
        if falta < 4 or pico["altitude"] < 60:
            continue
        altura.valores += falta * np.exp(-((longe / RAIO_DO_PICO) ** 2))
        levantados.append((pico["nome"], round(falta)))
    print(f"picos levantados: {len(levantados)}; " + ", ".join(f"{nome} {falta} m" for nome, falta in sorted(levantados, key=lambda p: -p[1])[:6]))


def pinta_a_cidade(regiao, predios, ruas):
    """A grade do tipo de chão com os prédios e as ruas por cima: é por ela que o jogo sabe onde não nasce árvore."""
    chao = regiao.chao
    imagem = Image.fromarray(chao.valores.astype(np.uint8)).copy()
    desenho = ImageDraw.Draw(imagem)

    def na_grade(pontos):
        return [((x - chao.x0) / chao.passo, (y - chao.y0) / chao.passo) for x, y in np.asarray(pontos).reshape(-1, 2)]

    for rua in ruas:
        desenho.line(na_grade(rua["pontos"]), fill=TIPOS_NA_WEB.index("rua"), width=1)
    for predio in predios:
        cantos = na_grade(predio.contorno)
        desenho.polygon(cantos, fill=TIPOS_NA_WEB.index("predio"), outline=TIPOS_NA_WEB.index("predio"))
    return Image.fromarray(np.asarray(imagem) * TOM_POR_TIPO)


def ruas_do_bairro(avenida, perfil):
    """As ruas no chão, cortadas onde entram na avenida (ali quem desenha é o corte atravessado)."""
    bordas, ruas = bordas_da_rua(perfil), []
    for rua in le("ruas.json"):
        marcas = rua["marcas"]
        if marcas.get("tunnel", "no") != "no" or marcas.get("bridge", "no") != "no" or marcas.get("layer", "0") not in ("0", ""):
            continue
        pontos = reparte(avenida.do_mapa(rua["desenho"]))
        linhas, _, lado = lugar_na_avenida(avenida, pontos)
        fora = ((lado < bordas[linhas, 0] + 1.0) | (lado > bordas[linhas, 1] - 1.0)) & (np.abs(lado) < RUAS_ATE) & ~na_planicie(avenida, linhas, lado)
        largura = LARGURA_DA_RUA.get(marcas["highway"].replace("_link", ""), 6)
        ruas += [{"largura": largura, "pontos": pontos[de:ate]} for de, ate in trechos_seguidos(fora) if ate - de >= 2]
    return ruas


MATA_DO_JOA = (24.0, 330.0)            # km e m de lado: dali até o túnel os morros são mata fechada, com uma casa ou outra


def e_mata_do_joa(predio):
    return predio.km > MATA_DO_JOA[0] and abs(predio.lado) < MATA_DO_JOA[1]


def na_planicie(avenida, linhas, lado):
    """Quem manda no chão da planície é o exporta_o_detalhe.py."""
    metros = avenida.pista.metros[linhas]
    return (metros > DE) & (metros < ATE) & (np.abs(lado) < LADO_ATE)


def reparte(pontos, a_cada=14.0):
    """Pontos no meio das retas compridas: a rua acompanha o chão."""
    novos = []
    for a, b in zip(pontos, pontos[1:]):
        quantos = max(1, int(np.linalg.norm(b - a) // a_cada))
        novos += [a + (b - a) * i / quantos for i in range(quantos)]
    return np.array(novos + [pontos[-1]])


def trechos_seguidos(vale):
    mudancas = np.flatnonzero(np.diff(np.concatenate(([0], vale.astype(int), [0]))))
    return zip(mudancas[::2], mudancas[1::2])


def coisas_do_mapa(avenida, perfil):
    """O que o mapa marca perto da avenida, por tipo; e as árvores que não caem em pista nenhuma."""
    coisas = {"passarelas": [], "pontosDeOnibus": [], "postos": [], "estacionamentos": [], "muros": [], "torres": []}
    for coisa in le("coisas.json"):
        marcas, pontos = coisa["marcas"], avenida.do_mapa(coisa["desenho"])
        nome = tipo_da_coisa(marcas)
        linhas, _, lado = lugar_na_avenida(avenida, pontos.mean(axis=0)[None, :])
        no_barrashopping = BARRASHOPPING[0] < avenida.pista.metros[linhas[0]] < BARRASHOPPING[1]
        refeita = nome in REFEITAS or nome == "passarelas" and no_barrashopping
        if nome and not (refeita and na_planicie(avenida, linhas, lado)[0]):
            coisas[nome].append({"pontos": em_decimetros(pontos), **({"nome": marcas["name"]} if "name" in marcas else {})})
    arvores = le("arvores.json") or {"soltas": [], "fileiras": []}
    lugares = [avenida.do_mapa(arvores["soltas"])] if arvores["soltas"] else []
    lugares += [reparte(avenida.do_mapa(fileira), 9.0) for fileira in arvores["fileiras"]]
    if lugares:
        coisas["arvores"] = em_decimetros(fora_das_pistas(avenida, perfil, sem_as_do_detalhe(avenida, perfil, np.vstack(lugares))))
    return coisas


REFEITAS = ("postos", "estacionamentos", "muros")        # na planície estes vêm no detalhe


def tipo_da_coisa(marcas):
    if marcas.get("highway") == "bus_stop":
        return "pontosDeOnibus"
    if marcas.get("highway") in ("footway", "steps") or marcas.get("man_made") == "bridge":
        return "passarelas"
    if marcas.get("man_made") in ("mast", "tower"):
        return "torres"
    if marcas.get("barrier"):
        return "muros"
    return {"fuel": "postos", "parking": "estacionamentos"}.get(marcas.get("amenity"))


def sem_as_do_detalhe(avenida, perfil, pontos):
    """Na planície ficam só as árvores dos canteiros da avenida: as outras vêm no detalhe."""
    linhas, _, lado = lugar_na_avenida(avenida, pontos)
    bordas = bordas_da_rua(perfil)[linhas]
    na_avenida = (lado > bordas[:, 0]) & (lado < bordas[:, 1])
    return pontos[na_avenida | ~na_planicie(avenida, linhas, lado)]


def fora_das_pistas(avenida, perfil, pontos):
    linhas, _, lado = lugar_na_avenida(avenida, pontos)
    na_pista = np.zeros(len(pontos), dtype=bool)
    for tira in perfil.tiras:
        if tira.tipo in ("pista", "brt"):
            na_pista |= (lado > tira.esquerda[linhas] - 0.8) & (lado < tira.direita[linhas] + 0.8)
    return pontos[~na_pista]


def marcos_da_avenida(avenida):
    marcos = []
    for marco in le("marcos.json"):
        contornos = [avenida.do_mapa(contorno) for contorno in marco["contornos"]]
        _, km, lado = lugar_na_avenida(avenida, np.vstack(contornos).mean(axis=0)[None, :])
        marcos.append({"texto": marco["texto"], "tipo": marco["tipo"], "km": round(float(km[0]), 3), "lado": round(float(lado[0]), 1),
                       "contornos": [em_decimetros(contorno) for contorno in contornos]})
    return marcos


def sem_os_montados(predios, montados_a_mao):
    """Tira do predios.json quem o jogo monta à mão."""
    if not montados_a_mao:
        return predios
    meios = np.array([contorno.mean(axis=0) for contorno in montados_a_mao])
    raios = np.array([np.linalg.norm(contorno - meio, axis=1).max() for contorno, meio in zip(montados_a_mao, meios)])

    def e_montado(predio):
        meio = predio.contorno.mean(axis=0)
        perto = np.flatnonzero(np.linalg.norm(meios - meio, axis=1) < raios)
        return any(esta_dentro(meio, montados_a_mao[i]) or np.linalg.norm(meios[i] - meio) < 1.0 for i in perto)

    return [predio for predio in predios if not e_montado(predio)]



def descreve(avenida, perfil, tabelas, regiao, marcos):
    altura, chao = regiao.altura, regiao.chao
    linhas, colunas = altura.valores[::SALTO_DO_RELEVO, ::SALTO_DO_RELEVO].shape
    return {
        "credito": CREDITO, "passo": 2.0, "pontos": len(avenida.pista.metros), "comprimento": float(avenida.pista.metros[-1]),
        "largada": int(avenida.largada), "chegada": int(avenida.chegada),
        "tiras": [{"nome": tira.nome, "tipo": tira.tipo, "sentido": tira.sentido} for tira in perfil.tiras],
        "tuneis": [{"nome": t.nome, "de": int(t.de), "ate": int(t.ate)} for t in avenida.tuneis],
        "ruas": [{"indice": int(indice), "nome": nome} for indice, nome in avenida.ruas],
        "estacoes": [{"nome": p.nome, "de": int(p.de), "ate": int(p.ate), "centro": round(float(p.centro), 2)} for p in perfil.plataformas],
        "cruzamentos": [{"tira": next(i for i, t in enumerate(perfil.tiras) if t.nome == c.tira), "de": int(c.de), "ate": int(c.ate),
                         "soPedestre": c.so_pedestre} for c in perfil.cruzamentos],
        "marcos": marcos, "tabelas": tabelas.indice,
        "relevo": {"x0": altura.x0, "z0": altura.y0, "passo": altura.passo * SALTO_DO_RELEVO, "colunas": colunas, "linhas": linhas},
        "cobertura": {"x0": chao.x0, "z0": chao.y0, "passo": chao.passo, "tomPorTipo": TOM_POR_TIPO, "tipos": list(TIPOS_NA_WEB)},
        "jeitos": list(JEITOS),
    }


def predio_na_web(predio):
    curto = {"c": em_decimetros(predio.contorno), "a": round(predio.altura * 10), "j": JEITOS.index(predio.jeito), "k": round(predio.km, 2)}
    if predio.base:
        curto["b"] = round(predio.base * 10)
    if predio.nome:
        curto["n"] = predio.nome
    return curto


def grava(nome, conteudo):
    texto = json.dumps(conteudo, ensure_ascii=False, separators=(",", ":"))
    (SAIDA / nome).write_text(texto, encoding="utf-8", newline="\n")
    print(f"{nome}: {len(texto) / 1024:.0f} KB")


def main():
    SAIDA.mkdir(parents=True, exist_ok=True)
    avenida = aplaina(monta_a_avenida())
    perfil = monta_o_perfil(avenida, acha_a_vizinhanca(avenida))
    abre_os_vaos(avenida, perfil)
    regiao = monta_a_regiao(avenida)
    levanta_os_picos(avenida, regiao.altura)
    ruas = ruas_do_bairro(avenida, perfil)
    montados_a_mao = exporta_o_detalhe.exporta(avenida, perfil, SAIDA, grava)
    predios = os_do_mapa(avenida, perfil)
    marcos = marcos_da_avenida(avenida)
    predios = sem_os_montados(predios + os_dos_marcos(avenida, marcos, predios), montados_a_mao)
    coisas = coisas_do_mapa(avenida, perfil)
    ocupado = [np.array(c["pontos"]).reshape(-1, 2) / 10 for c in coisas["estacionamentos"] + coisas["postos"] if len(c["pontos"]) >= 6]
    recheio = [predio for predio in o_recheio(avenida, perfil, regiao, le("ruas.json"), predios, ocupado)
               if not DE < predio.km * 1000 < ATE and not e_mata_do_joa(predio)]
    estimados = sum(1 for predio in predios if predio.altura_estimada)
    print(f"prédios: {len(predios)} do mapa ({estimados} com a altura estimada) e {len(recheio)} de recheio")
    tabelas = tabelas_do_percurso(avenida, perfil)
    tabelas.grava(SAIDA / "percurso.bin")
    print(f"percurso.bin: {tabelas.tamanho / 1024:.0f} KB")
    relevo = np.clip(regiao.altura.valores[::SALTO_DO_RELEVO, ::SALTO_DO_RELEVO] * 10, -32000, 32000)
    (SAIDA / "relevo.bin").write_bytes(np.round(relevo).astype(np.int16).tobytes())
    pinta_a_cidade(regiao, predios + recheio, ruas).save(SAIDA / "cobertura.png", optimize=True)
    descricao = descreve(avenida, perfil, tabelas, regiao, marcos)
    descricao["contagem"] = {"prediosDoMapa": len(predios), "alturaEstimada": estimados, "recheio": len(recheio)}
    grava("avenida.json", descricao)
    grava("predios.json", [predio_na_web(predio) for predio in predios + recheio])
    grava("ruas.json", [{"l": rua["largura"], "p": em_decimetros(rua["pontos"])} for rua in ruas])
    grava("coisas.json", coisas)


if __name__ == "__main__":
    main()
