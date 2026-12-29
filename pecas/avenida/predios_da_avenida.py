"""Os prédios em volta da Avenida das Américas: o contorno do OpenStreetMap, a altura (do mapa quando ele diz,
estimada quando não) e, onde o mapa está vazio e a cidade não está, prédios de recheio.

O que é de verdade e o que é estimado fica marcado em cada prédio ("altura_estimada", "recheio"), pra contagem
que vai no plano. As regras da estimativa vêm do que se vê na avenida (fichas em plano/PLANO-WEB.md):

  Recreio (até o km 10)          casas, prédios de 3 a 5 andares e condomínios de 7 a 10 na beira da avenida
  Barra (do km 10 ao 21,5)       comércio baixo na beira da lateral, torres de 12 a 22 andares atrás
  Jardim Oceânico (do 21,5)      prédios de 3 a 5 andares, comércio baixo na avenida

Só usa numpy.
"""
import json
import math
from dataclasses import dataclass

import numpy as np

from relevo_da_regiao import TIPOS
from tracado_da_avenida import DADOS
from vizinhas_da_avenida import ponto_mais_perto

FIM_DO_RECREIO, FIM_DA_BARRA = 10.0, 21.5      # km
ANDAR = 3.1                         # m
ANDAR_DE_COMERCIO = 4.4
MENOR_PREDIO = 28.0                 # m²: guarita e casinha de máquina não entram
SOBRA_NO_CONTORNO = 0.6             # m: canto que desvia menos que isso da reta some
BEIRA_DA_AVENIDA = 135.0            # m do meio da pista: a primeira fila, onde fica o comércio

RECHEIO_ATE = 470.0                 # m do meio da pista
RECHEIO_A_CADA = {"recreio": 34.0, "barra": 62.0, "oceanico": 30.0}
LONGE_DE_OUTRO_PREDIO = {"recreio": 13.0, "barra": 34.0, "oceanico": 12.0}      # m entre as beiras
LONGE_DA_RUA = 9.0                  # m do meio da rua até a beira do prédio de recheio
ANDARES_DE_TORRE = 7                # loja, casa e galpão não passam disso: mais alto, é torre ou escritório
ALTURA_DO_MARCO = {"shopping": 14.4, "mercado": 9.6}      # m, quando o mapa não tem o prédio do lugar

NAO_E_PREDIO = ("no", "ruins", "construction")
BAIXOS = {"house": (1, 3), "semidetached_house": (2, 3), "detached": (2, 3), "school": (2, 4), "kindergarten": (1, 2),
          "church": (3, 4), "public": (2, 4), "service": (1, 1), "garage": (1, 1), "supermarket": (2, 2), "retail": (1, 2),
          "commercial": (1, 3), "hospital": (4, 7), "university": (3, 5), "industrial": (2, 2), "warehouse": (2, 2)}
NOMES_DE_ESCRITORIO = ("bloco", "torre", "edif", "centro empresarial", "office", "corporate", "paris", "santiago", "geneve",
                       "miami", "new york", "business", "trade")


@dataclass
class Predio:
    contorno: np.ndarray            # [canto] (x, y) em m, sem repetir o primeiro no fim
    altura: float
    base: float                     # m do chão até onde ele começa (cobertura e prédio suspenso)
    jeito: str                      # torre, baixo, casa, comercio, vidro, cobertura, concreto
    km: float
    lado: float
    nome: str = ""
    altura_estimada: bool = True
    recheio: bool = False


def zona(km):
    return "recreio" if km < FIM_DO_RECREIO else "barra" if km < FIM_DA_BARRA else "oceanico"


def area_de(contorno):
    x, y = contorno[:, 0], contorno[:, 1]
    return abs(np.dot(x, np.roll(y, -1)) - np.dot(np.roll(x, -1), y)) / 2


def sem_canto_inutil(contorno):
    """Tira o canto que está quase na reta entre os vizinhos: o prédio fica igual com metade dos triângulos."""
    cantos = [ponto for ponto in contorno]
    mudou = True
    while mudou and len(cantos) > 4:
        mudou = False
        for i in range(len(cantos)):
            antes, ponto, depois = cantos[i - 1], cantos[i], cantos[(i + 1) % len(cantos)]
            reta = depois - antes
            tamanho = np.linalg.norm(reta)
            desvio = abs(reta[0] * (ponto - antes)[1] - reta[1] * (ponto - antes)[0]) / tamanho if tamanho > 0.01 else 0
            if desvio < SOBRA_NO_CONTORNO:
                cantos.pop(i)
                mudou = True
                break
    return np.array(cantos)


def numero_da_marca(texto):
    try:
        return float(str(texto).lower().replace("m", "").replace(",", ".").split(";")[0])
    except ValueError:
        return None


def andares_estimados(tipo, nome, area, km, lado, sorteio):
    """(andares, jeito) de um prédio que o mapa não diz a altura."""
    onde = zona(km)
    if tipo in BAIXOS:
        menos, mais = BAIXOS[tipo]
        jeito = "casa" if "house" in tipo or tipo == "detached" else "comercio" if tipo in ("retail", "commercial", "supermarket") else "baixo"
        return sorteio.integers(menos, mais + 1), jeito
    if any(pedaco in nome.lower() for pedaco in NOMES_DE_ESCRITORIO) or tipo == "office":
        return sorteio.integers(6, 10) if onde == "barra" else sorteio.integers(3, 6), "vidro"
    if tipo in ("apartments", "residential"):
        return andares_de_moradia(onde, area, lado, sorteio), "torre" if onde == "barra" else "baixo"
    if area < 210:
        return sorteio.integers(1, 3), "casa"
    if area > 2400 or (abs(lado) < BEIRA_DA_AVENIDA and area > 260 and onde != "recreio"):
        return sorteio.integers(1, 4), "comercio"
    if area < 420 and onde != "barra":
        return sorteio.integers(3, 6), "baixo"
    return andares_de_moradia(onde, area, lado, sorteio), "torre" if onde == "barra" else "baixo"


def andares_de_moradia(onde, area, lado, sorteio):
    if onde == "oceanico":
        return sorteio.integers(3, 6)
    if onde == "recreio":
        return sorteio.integers(7, 11) if abs(lado) < 230 and area > 350 else sorteio.integers(3, 6)
    return sorteio.integers(12, 23) if area > 320 else sorteio.integers(6, 13)


def predio_do_mapa(predio, contorno, km, lado):
    marcas = predio["marcas"]
    tipo, nome = marcas.get("building", "yes").split(";")[0], marcas.get("name", "")
    area = area_de(contorno)
    if tipo in NAO_E_PREDIO or area < MENOR_PREDIO:
        return None
    sorteio = np.random.default_rng(predio["id"] % (2 ** 32))
    base = numero_da_marca(marcas.get("min_height")) or 0.0
    if tipo in ("roof", "carport"):
        return Predio(contorno, 5.5, 5.0, "cobertura", km, lado, nome)
    andares, jeito = andares_estimados(tipo, nome, area, km, lado, sorteio)
    if "concrete" in marcas.get("building:material", ""):
        jeito = "concreto"
    altura, andares_do_mapa = numero_da_marca(marcas.get("height")), numero_da_marca(marcas.get("building:levels"))
    jeito = jeito_pela_altura(jeito, altura / ANDAR if altura else andares_do_mapa or 0, sorteio)
    if not altura:
        altura = (andares_do_mapa or andares) * (ANDAR_DE_COMERCIO if jeito == "comercio" else ANDAR) + 1.2
    return Predio(contorno, float(altura), base, jeito, km, lado, nome, altura_estimada=not (marcas.get("height") or andares_do_mapa))


def jeito_pela_altura(jeito, andares, sorteio):
    """Quando o mapa diz que o prédio é alto, ele não pode ter cara de loja nem de casa."""
    if andares < ANDARES_DE_TORRE or jeito in ("vidro", "concreto", "cobertura"):
        return jeito
    return "vidro" if jeito == "comercio" and sorteio.random() < 0.35 else "torre" if andares >= 10 or jeito == "comercio" else "baixo"


def os_dos_marcos(avenida, marcos, predios):
    """O lugar famoso que o mapa marca como terreno, sem prédio nenhum dentro: o contorno dele vira o prédio."""
    novos = []
    for marco in marcos:
        altura = ALTURA_DO_MARCO.get(marco["tipo"])
        for contorno in marco["contornos"] if altura else []:
            cantos = np.array(contorno, dtype=np.float64).reshape(-1, 2)[:-1] / 10
            meio = cantos.mean(axis=0)
            raio = np.linalg.norm(cantos - meio, axis=1).max()
            if any(np.linalg.norm(p.contorno.mean(axis=0) - meio) < raio and area_de(p.contorno) > 900 for p in predios):
                continue
            novos.append(Predio(sem_canto_inutil(cantos), altura, 0.0, "comercio", marco["km"], marco["lado"], marco["texto"]))
    print(f"marcos que o mapa não tinha como prédio: {', '.join(p.nome for p in novos) or 'nenhum'}")
    return novos


def lugar_na_avenida(avenida, pontos):
    """(linha da pista, km, lado em metros) de cada (x, y)."""
    pista = avenida.pista
    linhas = ponto_mais_perto(pista, pontos)
    lado = np.einsum("ij,ij->i", pontos - pista.meio[linhas, :2], pista.pro_lado[linhas])
    return linhas, pista.metros[linhas] / 1000, lado


def bordas_da_rua(perfil):
    """[ponto][2]: até onde vai a calçada de cada lado, em metros do meio da pista."""
    return np.column_stack((perfil.tiras[0].esquerda, perfil.tiras[-1].direita))


def invade_a_rua(avenida, bordas, contorno):
    """O contorno do mapa às vezes entra na calçada da avenida (que no jogo tem largura fixa)."""
    linhas, _, lado = lugar_na_avenida(avenida, contorno)
    return bool(((lado > bordas[linhas, 0] + 0.5) & (lado < bordas[linhas, 1] - 0.5)).any())


def os_do_mapa(avenida, perfil):
    predios, fora = [], 0
    bordas = bordas_da_rua(perfil)
    for bruto in json.loads((DADOS / "predios.json").read_text(encoding="utf-8")):
        contorno = sem_canto_inutil(avenida.do_mapa(bruto["contorno"][:-1]))
        _, km, lado = lugar_na_avenida(avenida, contorno.mean(axis=0)[None, :])
        predio = predio_do_mapa(bruto, contorno, float(km[0]), float(lado[0])) if len(contorno) >= 3 else None
        if predio is None or (predio.jeito != "cobertura" and invade_a_rua(avenida, bordas, contorno)):
            fora += 1
            continue
        predios.append(predio)
    print(f"prédios do mapa: {len(predios)} entram, {fora} ficam de fora (pequenos demais, em obra ou em cima da rua)")
    return predios


# --- o recheio --------------------------------------------------------------------------------------------------

class Vizinhos:
    """Acha depressa o que está perto de um ponto: guarda os pontos em casas de um tamanho só."""

    def __init__(self, tamanho):
        self.tamanho, self.casas = tamanho, {}

    def poe(self, ponto, dado):
        self.casas.setdefault((int(ponto[0] // self.tamanho), int(ponto[1] // self.tamanho)), []).append((ponto, dado))

    def perto(self, ponto):
        coluna, linha = int(ponto[0] // self.tamanho), int(ponto[1] // self.tamanho)
        for i in (-1, 0, 1):
            for k in (-1, 0, 1):
                yield from self.casas.get((coluna + i, linha + k), ())


def pontos_na_beira(contorno, a_cada=8.0):
    pontos = []
    for a, b in zip(contorno, np.roll(contorno, -1, axis=0)):
        quantos = max(1, int(np.linalg.norm(b - a) // a_cada))
        pontos += [a + (b - a) * i / quantos for i in range(quantos)]
    return pontos


def ruas_em_pontos(avenida, ruas, a_cada=6.0):
    """Todas as ruas em pontinhos, cada um com o rumo da rua ali."""
    vizinhos = Vizinhos(40.0)
    for rua in ruas:
        desenho = avenida.do_mapa(rua["desenho"])
        for a, b in zip(desenho, desenho[1:]):
            tamanho = np.linalg.norm(b - a)
            if tamanho < 0.1:
                continue
            rumo = math.atan2(b[1] - a[1], b[0] - a[0])
            for i in range(int(tamanho // a_cada) + 1):
                vizinhos.poe(a + (b - a) * min(1.0, i * a_cada / tamanho), rumo)
    return vizinhos


def tamanho_do_recheio(onde, sorteio):
    """(frente, fundo, andares, jeito)"""
    if onde == "barra":
        return sorteio.uniform(20, 34), sorteio.uniform(17, 26), sorteio.integers(12, 21), "torre"
    if onde == "oceanico":
        return sorteio.uniform(13, 20), sorteio.uniform(14, 22), sorteio.integers(3, 6), "baixo"
    if sorteio.random() < 0.45:
        return sorteio.uniform(9, 14), sorteio.uniform(9, 14), sorteio.integers(2, 4), "casa"
    return sorteio.uniform(14, 24), sorteio.uniform(13, 20), sorteio.integers(3, 6), "baixo"


def retangulo(centro, frente, fundo, rumo):
    ao_longo = np.array((math.cos(rumo), math.sin(rumo))) * frente / 2
    pro_fundo = np.array((-math.sin(rumo), math.cos(rumo))) * fundo / 2
    return np.array([centro - ao_longo - pro_fundo, centro + ao_longo - pro_fundo, centro + ao_longo + pro_fundo, centro - ao_longo + pro_fundo])


def e_chao_de_cidade(regiao, xy):
    """Só onde o mapa não diz que é água, mata, parque, areia ou campo de golfe."""
    chao = regiao.chao
    linha = ((xy[:, 1] - chao.y0) / chao.passo).astype(int).clip(0, chao.valores.shape[0] - 1)
    coluna = ((xy[:, 0] - chao.x0) / chao.passo).astype(int).clip(0, chao.valores.shape[1] - 1)
    return chao.valores[linha, coluna] == TIPOS.index("nada")


def o_recheio(avenida, perfil, regiao, ruas, predios, ocupado):
    """Prédios inventados onde há rua de bairro e o mapa não desenhou nenhum: alinhados com a rua, na altura da
    zona. `ocupado` são os contornos que não podem ser cobertos (estacionamento, posto)."""
    sorteio = np.random.default_rng(20261228)
    da_rua = ruas_em_pontos(avenida, ruas)
    cheios = Vizinhos(50.0)
    for contorno in [p.contorno for p in predios] + ocupado:
        for ponto in pontos_na_beira(contorno):
            cheios.poe(ponto, None)
    bordas, novos = bordas_da_rua(perfil), []
    for candidato, km, lado in os_que_servem(avenida, regiao, bordas, np.array(list(candidatos(avenida, sorteio)))):
        onde = zona(km)
        rumo_e_folga = rua_mais_perto(da_rua, candidato)
        if rumo_e_folga is None:
            continue
        frente, fundo, andares, jeito = tamanho_do_recheio(onde, sorteio)
        rumo, ate_a_rua = rumo_e_folga
        maior = max(frente, fundo) / 2
        if ate_a_rua < LONGE_DA_RUA + min(frente, fundo) / 2 or tem_vizinho(cheios, candidato, maior + LONGE_DE_OUTRO_PREDIO[onde]):
            continue
        contorno = retangulo(candidato, frente, fundo, rumo)
        for ponto in pontos_na_beira(contorno):
            cheios.poe(ponto, None)
        novos.append(Predio(contorno, andares * ANDAR + 1.2, 0.0, jeito, km, lado, recheio=True))
    return novos


def os_que_servem(avenida, regiao, bordas, pontos):
    """(ponto, km, lado) dos candidatos em terra seca de cidade, fora da rua e perto o bastante da avenida."""
    linhas, km, lado = lugar_na_avenida(avenida, pontos)
    borda = np.abs(bordas[linhas, (lado > 0).astype(int)])
    serve = (np.abs(lado) < RECHEIO_ATE) & (np.abs(lado) > borda + 22) & e_chao_de_cidade(regiao, pontos)
    serve &= regiao.altura.no_ponto(pontos) >= 1.0
    return zip(pontos[serve], km[serve].tolist(), lado[serve].tolist())


def candidatos(avenida, sorteio):
    """Pontos dos dois lados da avenida, no espaço de cada zona, com um pouco de sorteio."""
    pista = avenida.pista
    metros = 0.0
    while metros < pista.metros[-1]:
        espaco = RECHEIO_A_CADA[zona(metros / 1000)]
        linha = min(len(pista.metros) - 1, int(np.searchsorted(pista.metros, metros)))
        for lado in np.arange(-RECHEIO_ATE, RECHEIO_ATE, espaco):
            solto = sorteio.uniform(-espaco / 3, espaco / 3, 2)
            yield pista.meio[linha, :2] + pista.pro_lado[linha] * (lado + solto[0]) + pista.rumo[linha] * solto[1]
        metros += espaco


def rua_mais_perto(da_rua, ponto):
    """(rumo da rua, metros até o meio dela), ou None se não tem rua perto: ali não é bairro."""
    perto = [(float(np.linalg.norm(lugar - ponto)), rumo) for lugar, rumo in da_rua.perto(ponto)]
    if not perto:
        return None
    metros, rumo = min(perto)
    return rumo, metros


def tem_vizinho(cheios, ponto, ate):
    return any(np.linalg.norm(lugar - ponto) < ate for lugar, _ in cheios.perto(ponto))
