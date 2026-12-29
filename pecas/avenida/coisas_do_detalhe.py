"""O que fica em pé em volta da avenida: os prédios da frente com o nome das lojas, os postos, as grades e os muros, as
cancelas, as plantas, os postes de pátio e as passarelas.

Só usa numpy.
"""
import math

import numpy as np

from aplaina_a_planicie import ATE, DE
from chao_do_detalhe import TETO_SOLTO, dm, em_passos, seguidos, so_as_quinas
from le_o_detalhe import LADO_ATE, nivel
from tabelas_do_detalhe import BARRASHOPPING, FORA_DO_JOGO, GRADES, PALMEIRAS, PLANTAS, PONTOS_DE_TAXI, PREDIOS_QUE_FALTAM
from vagas_do_detalhe import LARGURA_DA_VAGA

FRENTE_DE_RUA = 215.0               # m do meio da pista: prédio comum mais longe que isso não é montado à mão
NAO_E_DA_FRENTE = ("residential", "apartments", "house", "detached", "dormitory", "school", "university", "semidetached_house", "terrace")
ESTACAO = ("bus_station", "station", "platform")
PAINEL = 2.6                        # m de grade
A_CADA_ARVORE_DE_PATIO = 14.0       # m
ENTRE_POSTES_DE_PATIO = 33.0        # m
A_CADA_ARVORE_DE_RUA = 15.0         # m
PLANTA = {"copa": 0, "palmeira": 1, "moita": 2, "mata": 3}
LOJAS_POR_PREDIO = 6
LETRAS_NO_LETREIRO = 26
COBERTURA_DE_POSTO = (17.0, 10.0)   # m, quando o mapa marca o posto e não desenha a cobertura


# --- prédios, lojas e postos ----------------------------------------------------------------------------------------

def e_montado_a_mao(lugares, predio):
    """Quem tem a fachada feita peça por peça: comércio e escritório perto da avenida, e todo lugar com nome."""
    nome, contorno, _, lado, marcas = predio
    if nome in FORA_DO_JOGO or e_estacao(lugares, predio):
        return False
    tipo = marcas["building"]
    if tipo in TETO_SOLTO or "BarraShopping" in str(marcas):
        return True
    e_torre = tipo == "yes" and "building:levels" in marcas and lado_de_moradia(marcas)      # os condomínios de 7, 10 e 20 andares
    if tipo in NAO_E_DA_FRENTE or e_torre:
        return "name" in marcas and ("shop" in marcas or "amenity" in marcas or "office" in marcas or tipo in ("university", "school"))
    return abs(lado) < FRENTE_DE_RUA or "name" in marcas


def lado_de_moradia(marcas):
    return not any(chave in marcas for chave in ("shop", "office", "amenity", "name"))


def e_estacao(lugares, predio):
    """A estação do BRT o jogo já faz por conta."""
    _, contorno, _, _, marcas = predio
    dentro = not lugares.fora_da_avenida(contorno.mean(axis=0)[None, :], 0.0)[0]
    return dentro and (marcas.get("amenity") in ESTACAO or marcas.get("public_transport") in ESTACAO or marcas.get("shop") == "ticket")


def os_predios(lugares, parte):
    """O contorno e as marcas de quem o jogo monta à mão; os outros continuam no predios.json."""
    achados, postos = [], os_postos(parte)
    for predio in (predio for predio in parte.predios if e_montado_a_mao(lugares, predio)):
        nome, contorno, km, lado, marcas = predio
        curto = {"i": nome, "c": dm(contorno), "k": round(km, 3), "d": round(lado, 1), "t": marcas["building"]}
        for chave, letra in (("name", "n"), ("building:levels", "v"), ("height", "a"), ("shop", "s"), ("amenity", "s")):
            if chave in marcas:
                curto[letra] = marcas[chave]
        lojas = lojas_do_predio(lugares, parte, contorno)
        if lojas:
            curto["l"] = lojas
        bandeira = next((posto["bandeira"] for posto in postos if posto["coberto_por"] == nome), None)
        if bandeira is not None:
            curto["f"] = bandeira
        achados.append(curto)
    return achados + [cobertura_que_falta(lugares, posto) for posto in postos if posto["coberto_por"] is None]


def os_que_faltam(lugares, parte):
    """Os prédios que a rua tem e o mapa não, no mesmo jeito dos outros."""
    achados = []
    for nome, marcas, cantos in PREDIOS_QUE_FALTAM:
        s, d = np.mean(cantos, axis=0)
        if parte.de - 100 < s < parte.ate + 100:
            achados.append((nome, np.array([lugares.no_mundo(*canto) for canto in cantos]), s / 1000, float(d), marcas))
    return achados


def os_taxis(lugares, parte):
    """[x, y, rumo em graus] de cada táxi parado no ponto."""
    taxis = []
    for de, d, quantos, a_cada in PONTOS_DE_TAXI:
        if parte.de <= de < parte.ate:
            rumo = lugares.avenida.pista.rumo[int(de // 2)][:2] * (1 if d > 0 else -1)
            taxis += [[*dm(lugares.no_mundo(de + i * a_cada, d)), graus(rumo)] for i in range(quantos)]
    return taxis


def lojas_do_predio(lugares, parte, contorno):
    """Os nomes que o mapa põe dentro do prédio, na ordem da rua."""
    if not parte.pontos["lojas"]:
        return []
    x0, y0 = contorno.min(axis=0)
    x1, y1 = contorno.max(axis=0)
    dentro = [(x, y, marcas["name"]) for x, y, marcas in parte.pontos["lojas"] if x0 < x < x1 and y0 < y < y1 and e_nome_de_loja(marcas) and esta_dentro(np.array((x, y)), contorno)]
    if not dentro:
        return []
    _, s, _ = lugares.de(np.array([loja[:2] for loja in dentro]))
    na_ordem = [dentro[i][2] for i in np.argsort(s)]
    return list(dict.fromkeys(na_ordem))[:LOJAS_POR_PREDIO]


def e_nome_de_loja(marcas):
    """Consultório e escritório com nome de gente não vira letreiro."""
    nome = marcas["name"]
    return len(nome) <= LETRAS_NO_LETREIRO and marcas.get("office") != "lawyer" and not nome.lower().startswith(("dr ", "dr.", "dra"))


def os_postos(parte):
    """Cada posto de gasolina do mapa, com a bandeira e a cobertura desenhada nele (ou None)."""
    lugares_de_posto = [(area.contorno.mean(axis=0), area.contorno, area.marcas) for area in parte.areas if area.marcas.get("amenity") == "fuel"]
    lugares_de_posto += [(np.array((x, y)), None, marcas) for x, y, marcas in parte.pontos["postos"]]
    lugares_de_posto += [(contorno.mean(axis=0), contorno, marcas) for _, contorno, _, _, marcas in parte.predios if marcas.get("amenity") == "fuel"]
    postos = []
    for meio, contorno, marcas in lugares_de_posto:
        if any(np.linalg.norm(meio - outro["meio"]) < 28 for outro in postos):
            continue
        tetos = [(float(np.linalg.norm(c.mean(axis=0) - meio)), nome) for nome, c, _, _, m in parte.predios
                 if (m["building"] in TETO_SOLTO or m.get("amenity") == "fuel") and (np.linalg.norm(c.mean(axis=0) - meio) < 26 or contorno is not None and esta_dentro(c.mean(axis=0), contorno))]
        postos.append({"meio": meio, "coberto_por": min(tetos)[1] if tetos else None, "bandeira": f"{marcas.get('brand', '')} {marcas.get('name', '')} {marcas.get('operator', '')}".strip()[:40]})
    return postos


def cobertura_que_falta(lugares, posto):
    _, s, d = lugares.de(posto["meio"][None, :])
    linha = int(s[0] // 2)
    ao_longo, pro_lado = lugares.avenida.pista.rumo[linha], lugares.avenida.pista.pro_lado[linha]
    comprida, larga = COBERTURA_DE_POSTO
    beira = lugares.bordas[linha, 0 if d[0] < 0 else 1]
    longe = math.copysign(max(abs(d[0]), abs(beira) + larga / 2 + 5), d[0])
    meio = lugares.no_mundo(s[0], longe)
    contorno = [meio + ao_longo * a * comprida / 2 + pro_lado * b * larga / 2 for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    return {"i": f"posto-{round(s[0])}", "c": dm(contorno), "k": round(s[0] / 1000, 3), "d": round(longe, 1), "t": "roof", "f": posto["bandeira"]}


def esta_dentro(ponto, contorno):
    """O ponto cai dentro do contorno (conta as paredes que ele cruza andando pra um lado)?"""
    a, b = contorno, np.roll(contorno, -1, axis=0)
    cruza = (a[:, 1] > ponto[1]) != (b[:, 1] > ponto[1])
    altura = np.where(cruza, b[:, 1] - a[:, 1], 1.0)
    onde = (b[:, 0] - a[:, 0]) * (ponto[1] - a[:, 1]) / altura + a[:, 0]
    return bool((cruza & (ponto[0] < onde)).sum() % 2)


# --- grades, muros e cancelas ---------------------------------------------------------------------------------------

def as_grades(lugares, mapa, parte):
    """As grades olhadas uma a uma e, onde ninguém olhou, os muros e as grades que o mapa marca."""
    grades = []
    for de, ate, d, tipo in GRADES:
        if parte.de <= de < parte.ate:
            grades += fora_do_asfalto(lugares, mapa, tipo, np.array([lugares.no_mundo(s, d) for s in np.arange(de, ate, PAINEL)]))
    for tipo, pontos in parte.muros:
        _, s, d = lugares.de(pontos)
        if BARRASHOPPING[0] < s.mean() < BARRASHOPPING[1] and np.abs(d).min() < 110 or np.abs(d).max() > LADO_ATE:
            continue
        grades += [{**grade, "p": dm(so_as_quinas(np.array(grade["p"]).reshape(-1, 2) / 10))} for grade in fora_do_asfalto(lugares, mapa, tipo, em_passos(pontos, PAINEL))]
    return grades


def fora_do_asfalto(lugares, mapa, tipo, pontos):
    livre = mapa.tem(pontos, "nada", "grama", "calcada") & lugares.fora_da_avenida(pontos, 0.4)
    return [{"t": tipo, "p": dm(pontos[a:b])} for a, b in seguidos(livre) if b - a >= 2]


def as_cancelas(lugares, parte, vias):
    """Cada cancela com o rumo da rua em que ela está."""
    cancelas, ruas = [], [(via, pontos) for via, pontos in vias if via.tipo not in ("calcada", "ciclovia")]
    for x, y, _ in parte.pontos["cancelas"]:
        ponto = np.array((x, y))
        _, s, d = lugares.de(ponto[None, :])
        if not (DE < s[0] < ATE and abs(d[0]) < LADO_ATE) or not ruas:
            continue
        longe, i, via, pontos = min(((*mais_perto(pontos, ponto), via, pontos) for via, pontos in ruas), key=lambda achado: achado[0])
        if longe < 8:
            a, b = pontos[max(0, i - 1)], pontos[min(len(pontos) - 1, i + 1)]
            cancelas.append([*dm(ponto), graus(b - a), round(via.largura * 10), int(via.mao_unica)])
    return cancelas


def mais_perto(pontos, ponto):
    longes = np.hypot(*(pontos - ponto).T)
    return float(longes.min()), int(longes.argmin())


def graus(direcao):
    """O rumo em graus: 0 é o norte, 90 o leste."""
    return round(math.degrees(math.atan2(direcao[0], -direcao[1])))


# --- plantas, postes e passarelas -----------------------------------------------------------------------------------

def arvores_de_rua(vias, sorteio):
    """Na calçada das ruas de bairro, uma aqui e outra ali, dos dois lados."""
    arvores = []
    for via, pontos in vias:
        if via.tipo == "rua" and len(pontos) > 2:
            for i, ponto in enumerate(em_passos(pontos, A_CADA_ARVORE_DE_RUA)[1:-1]):
                if sorteio.random() < 0.55:
                    vizinho = pontos[np.hypot(*(pontos - ponto).T).argsort()[:2]]
                    ao_longo = (vizinho[1] - vizinho[0]) / max(np.linalg.norm(vizinho[1] - vizinho[0]), 1e-6)
                    lugar = ponto + np.array((-ao_longo[1], ao_longo[0])) * (via.largura / 2 + 1.0) * (1 if i % 2 else -1)
                    arvores.append((*lugar, "copa" if sorteio.random() < 0.8 else "palmeira", sorteio.uniform(0.5, 0.8)))
    return arvores


def as_plantas(lugares, mapa, parte, fileiras, vias):
    sorteio = np.random.default_rng(20261229 + int(parte.de))
    plantas = [(x, y, "palmeira" if "palm" in str(marcas).lower() else "copa", 0.85) for x, y, marcas in parte.pontos["arvores"]]
    for de, ate, d, a_cada in PALMEIRAS:
        if parte.de <= de < parte.ate:
            plantas += [(*lugares.no_mundo(s, d + sorteio.uniform(-0.6, 0.6)), "palmeira", 1.0) for s in np.arange(de, ate, a_cada)]
    plantas += [(*lugares.no_mundo(s, d), qual, 1.0) for s, d, qual in PLANTAS if parte.de <= s < parte.ate] + arvores_de_rua(vias, sorteio)
    for centro, direcao, frente, quantas, fundura in fileiras:
        for k in range(int(quantas * LARGURA_DA_VAGA // A_CADA_ARVORE_DE_PATIO)):
            fim_da_vaga = centro + direcao * ((k + 0.6) * A_CADA_ARVORE_DE_PATIO - LARGURA_DA_VAGA / 2) + frente * (fundura / 2 + 0.1)
            if sorteio.random() < 0.6:
                plantas.append((*fim_da_vaga, "palmeira" if sorteio.random() < 0.3 else "copa", 0.55))
    if not plantas:
        return []
    pontos = np.array([planta[:2] for planta in plantas])
    linhas, s, d = lugares.de(pontos)
    solta = np.array([planta[3] >= 0.8 for planta in plantas])      # a do pátio nasce na ponta da vaga; as outras, só fora do asfalto
    # Ao lado do viaduto a copa entraria por cima da mureta.
    no_alto = lugares.avenida.pista.meio[linhas, 2] - lugares.avenida.chao[linhas] > 1.5
    serve = np.where(no_alto, lugares.fora_da_avenida(pontos, 6.5), lugares.fora_da_avenida(pontos)) & (~solta | ~mapa.tem(pontos, "asfalto"))
    serve &= (s > DE) & (s < ATE) & (np.abs(d) < LADO_ATE) & ~mapa.tem(pontos, "predio", "agua")
    return [[*dm(plantas[i][:2]), PLANTA[plantas[i][2]], round(plantas[i][3] * 100)] for i in np.flatnonzero(serve)]


def postes_de_patio(fileiras):
    """Um poste alto na ponta das fileiras de vaga, sem dois perto demais: é o que se vê em todo pátio da Barra."""
    escolhidos = []
    for centro, direcao, frente, quantas, fundura in sorted(fileiras, key=lambda fileira: -fileira[3]):
        ponta = centro - direcao * (LARGURA_DA_VAGA / 2 + 0.5) + frente * (fundura / 2)
        if quantas >= 6 and all(np.hypot(*(ponta - outro)) > ENTRE_POSTES_DE_PATIO for outro in escolhidos):
            escolhidos.append(ponta)
    return escolhidos


def postes_do_terminal(lugares, parte, vias):
    """Nos pátios de ônibus: de 36 em 36 m, fora das pistas e dos telhados."""
    terminais = [area for area in parte.areas if area.tipo == "terminal" and lugares.fora_da_avenida(area.contorno.mean(axis=0)[None, :])[0]]
    if not terminais:
        return []
    das_vias = np.vstack([pontos for _, pontos in vias])
    telhados = [contorno for _, contorno, _, _, _ in parte.predios]
    escolhidos = []
    for area in terminais:
        (x0, y0), (x1, y1) = area.contorno.min(axis=0), area.contorno.max(axis=0)
        for ponto in (np.array((x, y)) for x in np.arange(x0 + 12, x1, 36) for y in np.arange(y0 + 10, y1, 30)):
            livre = np.hypot(*(das_vias - ponto).T).min() > 5.5 and not any(esta_dentro(ponto, telhado) for telhado in telhados)
            if livre and esta_dentro(ponto, area.contorno):
                escolhidos.append(ponto)
    return escolhidos


def os_postes(lugares, parte, fileiras, vias):
    pontos = [np.array(ponto[:2]) for ponto in parte.pontos["postes"]] + postes_de_patio(fileiras) + postes_do_terminal(lugares, parte, vias)
    if not pontos:
        return []
    pontos = np.array(pontos)
    _, s, d = lugares.de(pontos)
    fora = lugares.fora_da_avenida(pontos, 0.0) & (s > DE) & (s < ATE) & (np.abs(d) < LADO_ATE)
    return np.round(pontos[fora] * 10).astype(int).tolist()


def as_passarelas(lugares, parte):
    """As do BarraShopping e as da Alvorada. No resto da avenida as passarelas já estão no coisas.json."""
    achadas = []
    for via in parte.vias:
        if nivel(via.marcas) <= 0 or via.marcas["highway"] not in ("footway", "steps", "pedestrian"):
            continue
        _, s, d = lugares.de(via.pontos)
        if BARRASHOPPING[0] < s.mean() < BARRASHOPPING[1] and np.abs(d).max() < LADO_ATE:
            achadas.append({"p": dm(so_as_quinas(via.pontos) if len(via.pontos) > 2 else via.pontos), "e": int(via.marcas["highway"] == "steps")})
    return achadas
