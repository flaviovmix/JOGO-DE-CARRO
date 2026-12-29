"""O traçado real da Avenida das Américas, a partir do que o baixa_a_avenida.py guardou: o meio da pista com
altura, os túneis, as pontes e onde ficam a largada e a chegada.

O percurso (pedido dele com a Luna, 24/11/2026: "sair de um túnel até chegar no outro túnel. Quando chega
no túnel, acaba"): o carro nasce dentro do túnel da Grota Funda, sai dele pro Recreio, passa pelo Recreio
Shopping, atravessa a Barra pela avenida inteira, Ponte de Marapendi, Avenida Armando Lombardi, Ponte da
Joatinga, e acaba na boca do Túnel do Joá.

Medidas em metros, nos eixos do Unreal: x pro leste, y pro SUL (assim a curva pra direita de verdade é
curva pra direita no jogo) e z pra cima. O zero fica no meio do percurso, pra nenhum ponto ficar longe demais
do centro do mundo.

Só usa numpy e Pillow.
"""
import json
import math
import sys
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from tracado import Pista  # noqa: E402

DADOS = Path(__file__).resolve().parents[2] / "dados-do-mapa"
ZOOM_DO_RELEVO = 14
METROS_POR_GRAU_DE_LATITUDE = 110_540.0
METROS_POR_GRAU_DE_LONGITUDE_NO_EQUADOR = 111_320.0

PASSO = 2.0                         # m entre dois pontos do meio da pista
ARREDONDA_O_CAMINHO = 8.0           # m: as esquinas entre dois nós do mapa viram curva suave
MEDIANA_DA_ALTURA = 300.0           # m: tira prédio e árvore que o relevo conta como terreno
SUAVIZA_A_ALTURA = 100.0            # m
PONTE_SOBE = 6.0                    # m acima do chão: viaduto e ponte da avenida passam por cima
RAMPA_DA_PONTE = 110.0              # m de subida antes e de descida depois (uns 5%)
RAMPA_MAXIMA = 0.055                # 5,5%: avenida de cidade não tem ladeira mais forte que isso
VEZES_PRA_LIMITAR_A_RAMPA = 400
ALISA_AS_EMENDAS = 40.0             # m
LARGADA_ANTES_DA_SAIDA_DO_TUNEL = 250.0   # m: o carro nasce dentro da Grota Funda e sai dela
TUNEL_ATRAS_DA_LARGADA = 120.0
TUNEL_DEPOIS_DA_CHEGADA = 120.0     # m de Túnel do Joá depois da boca, até a parede do fim
CURVA_MAIS_ABERTA = 9999.0          # m: o raio que vai no lugar do infinito

TUNEL_DA_LARGADA = "Túnel Vice-Presidente da República José Alencar"    # o da Grota Funda
TUNEL_DA_CHEGADA = "Túnel do Joá"


@dataclass
class Tunel:
    nome: str
    de: int                 # índice do primeiro ponto dentro do túnel
    ate: int                # índice do último


@dataclass
class Avenida:
    pista: Pista            # metros contados do primeiro ponto (dentro da Grota Funda)
    chao: np.ndarray        # [ponto] altura do terreno embaixo da pista (sem a subida das pontes)
    ponte: np.ndarray       # [ponto] de 0 a 1: quanto da subida de ponte ou viaduto vale ali (rampa incluída)
    tuneis: list
    largada: int            # índice do ponto onde o carro nasce
    chegada: int            # índice da boca do Túnel do Joá
    ruas: list              # (índice, nome) onde começa cada rua do caminho
    latitude_do_meio: float
    origem: np.ndarray      # (x, y) em metros que o recorte tirou de tudo, pra o zero ficar no meio

    def do_mapa(self, lon_lat):
        """Pontos (longitude, latitude) do mapa pra (x, y) em metros no Unreal, no mesmo lugar da pista."""
        plano = pro_plano(np.asarray(lon_lat, dtype=np.float64).reshape(-1, 2), self.latitude_do_meio)
        plano[:, 1] *= -1
        return plano - self.origem


def le(nome):
    return json.loads((DADOS / nome).read_text(encoding="utf-8"))


def metros_andados(pontos):
    return np.concatenate(([0.0], np.cumsum(np.linalg.norm(np.diff(pontos, axis=0), axis=1))))


def pro_plano(lon_lat, latitude_do_meio):
    """Longitude e latitude pra metros: x pro leste, y pro norte."""
    leste = lon_lat[:, 0] * METROS_POR_GRAU_DE_LONGITUDE_NO_EQUADOR * math.cos(math.radians(latitude_do_meio))
    return np.column_stack((leste, lon_lat[:, 1] * METROS_POR_GRAU_DE_LATITUDE))


def reamostra(valores, andado, novos):
    return np.column_stack([np.interp(novos, andado, valores[:, coluna]) for coluna in range(valores.shape[1])])


def suaviza(valores, metros):
    """Média em sino de 'metros' de largura; nas pontas repete o último valor, sem puxar pra zero."""
    raio = max(1, round(3 * metros / PASSO))
    peso = np.exp(-0.5 * (np.arange(-raio, raio + 1) * PASSO / metros) ** 2)
    peso /= peso.sum()
    largura = ((raio, raio),) + ((0, 0),) * (valores.ndim - 1)
    esticado = np.pad(valores, largura, mode="edge")
    if valores.ndim == 1:
        return np.convolve(esticado, peso, mode="valid")
    return np.column_stack([np.convolve(esticado[:, coluna], peso, mode="valid") for coluna in range(valores.shape[1])])


def mediana_corrida(valores, metros):
    meia_janela = max(1, round(metros / PASSO / 2))
    esticado = np.pad(valores, meia_janela, mode="edge")
    return np.median(np.lib.stride_tricks.sliding_window_view(esticado, 2 * meia_janela + 1), axis=1)


class Relevo:
    """A altura do terreno pelos ladrilhos terrarium: altura = R x 256 + G + B / 256 - 32768."""

    def __init__(self):
        self.ladrilhos = {}

    def altura(self, lon, lat):
        quantos = 2 ** ZOOM_DO_RELEVO
        x = (lon + 180.0) / 360.0 * quantos
        y = (1.0 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2.0 * quantos
        pixel_x, pixel_y = (x - int(x)) * 256 - 0.5, (y - int(y)) * 256 - 0.5
        alturas = self.ladrilho(int(x), int(y))
        coluna, linha = int(np.clip(pixel_x, 0, 254)), int(np.clip(pixel_y, 0, 254))
        fx, fy = np.clip(pixel_x - coluna, 0, 1), np.clip(pixel_y - linha, 0, 1)
        em_cima = alturas[linha, coluna] * (1 - fx) + alturas[linha, coluna + 1] * fx
        embaixo = alturas[linha + 1, coluna] * (1 - fx) + alturas[linha + 1, coluna + 1] * fx
        return em_cima * (1 - fy) + embaixo * fy

    def ladrilho(self, x, y):
        if (x, y) not in self.ladrilhos:
            cores = np.asarray(Image.open(DADOS / "relevo" / f"{ZOOM_DO_RELEVO}_{x}_{y}.png").convert("RGB"), dtype=np.float64)
            self.ladrilhos[(x, y)] = cores[..., 0] * 256 + cores[..., 1] + cores[..., 2] / 256 - 32768
        return self.ladrilhos[(x, y)]


def onde_comeca_cada_rua(rota, andado_no_mapa):
    """(metros no caminho do mapa, nome) de cada rua da rota, pelo ponto do caminho mais perto de onde ela começa."""
    pontos = np.asarray(rota["pontos"], dtype=np.float64)
    comecos = []
    for rua in rota["ruas"]:
        mais_perto = int(np.argmin(((pontos - np.asarray(rua["comeca_em"])) ** 2).sum(axis=1)))
        comecos.append((float(andado_no_mapa[mais_perto]), rua["nome"]))
    return comecos


def trechos_de_ponte(rota, vias, andado_no_mapa):
    """(de, até) em metros no caminho do mapa de cada trecho que passa em ponte ou viaduto."""
    via_do_par = {}
    for via in vias:
        if via["marcas"].get("bridge") and not via["marcas"].get("tunnel"):
            for a, b in zip(via["nos"], via["nos"][1:]):
                via_do_par[(a, b)] = via_do_par[(b, a)] = True
    nos = rota["nos"]
    return [(andado_no_mapa[i], andado_no_mapa[i + 1]) for i in range(len(nos) - 1) if via_do_par.get((nos[i], nos[i + 1]))]


def subida_das_pontes(andado, pontes):
    """Quanto a pista sobe em cada ponto: PONTE_SOBE em cima da ponte, com rampa suave antes e depois."""
    subida = np.zeros_like(andado)
    for de, ate in pontes:
        antes = np.clip((andado - (de - RAMPA_DA_PONTE)) / RAMPA_DA_PONTE, 0, 1)
        depois = np.clip(((ate + RAMPA_DA_PONTE) - andado) / RAMPA_DA_PONTE, 0, 1)
        rampa = np.minimum(antes, depois)
        subida = np.maximum(subida, PONTE_SOBE * rampa * rampa * (3 - 2 * rampa))
    return subida


def chao_embaixo_da_pista(terreno, tuneis):
    """O terreno sem prédio, árvore nem morro: dentro do túnel, reta entre as duas bocas."""
    chao = terreno.copy()
    for tunel in tuneis:
        chao[tunel.de:tunel.ate + 1] = np.linspace(terreno[tunel.de], terreno[tunel.ate], tunel.ate - tunel.de + 1)
    return suaviza(mediana_corrida(chao, MEDIANA_DA_ALTURA), SUAVIZA_A_ALTURA)


def limita_a_rampa(alturas):
    """Espalha as rampas mais fortes que RAMPA_MAXIMA: na boca dos túneis o relevo conta o morro como chão
    (dava 10% saindo da Grota Funda e subindo pro Joá)."""
    alturas = alturas.copy()
    for _ in range(VEZES_PRA_LIMITAR_A_RAMPA):
        rampa = np.abs(np.gradient(alturas)) / PASSO
        forte = suaviza((rampa > RAMPA_MAXIMA).astype(np.float64), 40.0) > 0.01
        if not forte.any():
            break
        alturas = np.where(forte, suaviza(alturas, 40.0), alturas)
    # O espalhar só onde era forte deixa quina nas emendas: a 180 km/h o carro voava na Ponte de Marapendi e na
    # saída da Grota Funda (piloto de 24/11/2026; a crista pedia 6 g pra segurar o carro no chão, agora 0,26).
    return suaviza(alturas, ALISA_AS_EMENDAS)


def raio_de_cada_ponto(plano):
    rumo = np.unwrap(np.arctan2(np.gradient(plano[:, 1]), np.gradient(plano[:, 0])))
    curvatura = suaviza(np.gradient(rumo) / PASSO, 10.0)
    return np.minimum(1.0 / np.maximum(np.abs(curvatura), 1e-6), CURVA_MAIS_ABERTA), np.sign(curvatura)


def monta_a_pista(plano, alturas):
    frente = np.gradient(plano, axis=0)
    frente /= np.linalg.norm(frente, axis=1, keepdims=True)
    raio, _ = raio_de_cada_ponto(plano)
    return Pista(meio=np.column_stack((plano, alturas)), rumo=frente,
                 pro_lado=np.column_stack((-frente[:, 1], frente[:, 0])),
                 metros=metros_andados(plano), raio_da_curva=raio)


def caminho_do_mapa(rota):
    """O caminho em pontos de PASSO em PASSO: (lon, lat), (x, y) no plano do Unreal e os metros no mapa."""
    lon_lat = np.asarray(rota["pontos"], dtype=np.float64)
    latitude_do_meio = float(lon_lat[:, 1].mean())
    plano_do_mapa = pro_plano(lon_lat, latitude_do_meio)
    andado_no_mapa = metros_andados(plano_do_mapa)
    andado = np.arange(0.0, andado_no_mapa[-1], PASSO)
    lon_lat_novo = reamostra(lon_lat, andado_no_mapa, andado)
    plano = suaviza(reamostra(plano_do_mapa, andado_no_mapa, andado), ARREDONDA_O_CAMINHO)
    plano[:, 1] *= -1                  # norte pra -y: o y do Unreal aponta pro sul
    return lon_lat_novo, plano, andado, andado_no_mapa, latitude_do_meio


def tuneis_do_caminho(comecos, andado):
    """Cada passo da rota que é túnel vira um Tunel, de onde ele começa até onde começa o passo seguinte."""
    tuneis = []
    for (de, nome), (ate, _) in zip(comecos, comecos[1:]):
        if nome.startswith("Túnel"):
            tuneis.append(Tunel(nome, int(np.searchsorted(andado, de)), int(np.searchsorted(andado, ate)) - 1))
    return tuneis


def o_tunel(tuneis, nome):
    return next(tunel for tunel in tuneis if tunel.nome == nome)


def recorta(avenida_inteira, de, ate):
    """Só o pedaço do percurso, com os índices contados a partir do novo começo e o zero no meio."""
    pista, fatia = avenida_inteira.pista, slice(de, ate + 1)
    meio = pista.meio[fatia].copy()
    origem = (meio[:, :2].min(axis=0) + meio[:, :2].max(axis=0)) / 2
    meio[:, :2] -= origem
    pedaco = Pista(meio=meio, rumo=pista.rumo[fatia], pro_lado=pista.pro_lado[fatia],
                   metros=pista.metros[fatia] - pista.metros[de], raio_da_curva=pista.raio_da_curva[fatia])
    tuneis = [Tunel(t.nome, max(t.de, de) - de, min(t.ate, ate) - de) for t in avenida_inteira.tuneis if t.ate >= de and t.de <= ate]
    ruas = [(indice - de, nome) for indice, nome in avenida_inteira.ruas if de <= indice <= ate]
    return Avenida(pista=pedaco, chao=avenida_inteira.chao[fatia], ponte=avenida_inteira.ponte[fatia], tuneis=tuneis,
                   largada=avenida_inteira.largada - de, chegada=avenida_inteira.chegada - de, ruas=ruas,
                   latitude_do_meio=avenida_inteira.latitude_do_meio, origem=avenida_inteira.origem + origem)


def monta_a_avenida():
    rota, vias = le("rota.json"), le("vias.json")
    lon_lat, plano, andado, andado_no_mapa, latitude_do_meio = caminho_do_mapa(rota)
    comecos = onde_comeca_cada_rua(rota, andado_no_mapa)
    tuneis = tuneis_do_caminho(comecos, andado)
    relevo = Relevo()
    terreno = np.array([relevo.altura(lon, lat) for lon, lat in lon_lat])
    chao = limita_a_rampa(chao_embaixo_da_pista(terreno, tuneis))
    subida = subida_das_pontes(andado, trechos_de_ponte(rota, vias, andado_no_mapa))
    com_as_pontes = chao + subida
    alturas = np.maximum(limita_a_rampa(com_as_pontes), chao)
    saida_da_grota, boca_do_joa = o_tunel(tuneis, TUNEL_DA_LARGADA).ate, o_tunel(tuneis, TUNEL_DA_CHEGADA).de
    largada = saida_da_grota - round(LARGADA_ANTES_DA_SAIDA_DO_TUNEL / PASSO)
    ruas = [(int(np.searchsorted(andado, de)), nome) for de, nome in comecos]
    inteira = Avenida(pista=monta_a_pista(plano, alturas), chao=chao, ponte=subida / PONTE_SOBE, tuneis=tuneis,
                      largada=largada, chegada=boca_do_joa, ruas=ruas,
                      latitude_do_meio=latitude_do_meio, origem=np.zeros(2))
    return recorta(inteira, largada - round(TUNEL_ATRAS_DA_LARGADA / PASSO),
                   boca_do_joa + round(TUNEL_DEPOIS_DA_CHEGADA / PASSO))
