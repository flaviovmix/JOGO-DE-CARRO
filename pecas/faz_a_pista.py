"""Faz as peças da pista de teste e grava em D:/UNREAL/pista-de-teste-do-carro/pecas:

  pista.glb    quatro malhas: estrada, zebra (nas curvas fechadas), chao (com os morros em volta) e
               area-de-derrapar (o asfalto grande ao lado da reta)
  pista.json   o que os roteiros do Unreal usam: a largada, o meio da pista (pro piloto de teste) e os cones

    python -I faz_a_pista.py

Medidas em metros nos eixos do Unreal; o glb vai com y e z trocados (o glTF tem y pra cima) e cada
triângulo virado pro lado da normal dele, o jeito que chegou certo no Unreal na Garagem do Kaco (17/11/2026).

Só usa numpy.
"""
import json
import sys
from dataclasses import dataclass
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from glb import grava_as_malhas  # noqa: E402
from tracado import CURVA_COM_ZEBRA_ATE, MEIA_LARGURA, PASSO, monta_a_pista, quanto_falta_pra_fechar  # noqa: E402

SAIDA = Path("D:/UNREAL/pista-de-teste-do-carro/pecas")

ATRAVESSADO_DA_ESTRADA = (-1.0, -0.5, 0.0, 0.5, 1.0)       # fração da meia largura, de uma borda à outra
ZEBRA_DE, ZEBRA_ATE = MEIA_LARGURA, MEIA_LARGURA + 1.6      # m do meio da pista
ZEBRA_ACIMA_DA_ESTRADA = 0.01
CHAO_ABAIXO_DA_ESTRADA = 0.06       # m: a grama fica um tico abaixo, sem degrau que o carro sinta (com 3 cm, nas
                                    # baixadas o triângulo do chão passava a 6 mm da estrada)
CHAO_IGUAL_A_PISTA_ATE = MEIA_LARGURA + 4.0                # m do meio: até aqui o chão acompanha a pista
CHAO_SOLTA_DA_PISTA_EM = 45.0       # m depois disso o chão já não segue a pista
MORROS_COMECAM_A = 150.0            # m da pista: antes disso é campo
MORROS_CHEIOS_A = 400.0
ALTURA_DOS_MORROS = 45.0
SOBRA_EM_VOLTA = 450.0              # m de chão além da pista, pra todo lado
PASSO_DO_CHAO = 4.0

# A área de derrapar: asfalto de 300 x 120 m colado na borda da reta da largada, do lado de fora da volta.
AREA_X = (150.0, 450.0)
AREA_Y = (-128.0, -MEIA_LARGURA)
AREA_ABAIXO_DA_ESTRADA = 0.01
CHAO_ABAIXO_DA_AREA = 0.03
AREA_SE_FUNDE_NO_CHAO_EM = 8.0      # m da borda da área

CONES_EM_FILA = [(x, -45.0) for x in np.linspace(200.0, 400.0, 9)]   # zigue-zague
RODA_DOS_CONES = (330.0, -95.0, 22.0)                                 # meio x, meio y e raio do círculo
CONES_NA_RODA = 12
LARGADA_A = 20.0                    # m depois da linha de largada
RAIO_DA_RETA = 9999.0               # m: o raio que vai no json no lugar do infinito
CARRO_NASCE_ACIMA = 0.6


@dataclass
class Parte:
    """Igual à do kit do espaço do Kaco: cada linha de cantos é ponto (3), normal (3) e textura (2)."""
    material: str
    cantos: np.ndarray

    @property
    def pontos(self):
        return self.cantos[:, 0:3]

    @property
    def normais(self):
        return self.cantos[:, 3:6]

    @property
    def na_textura(self):
        return self.cantos[:, 6:8]


def pro_gltf(xyz):
    return np.asarray(xyz, dtype=np.float64)[..., [0, 2, 1]]


def triangulos_da_grade(linhas, colunas, fica=None):
    """Os índices dos triângulos de uma grade de pontos; fica[l][c] diz se o quadrado (l, c) entra."""
    l, c = np.meshgrid(np.arange(linhas - 1), np.arange(colunas - 1), indexing="ij")
    if fica is not None:
        l, c = l[fica], c[fica]
    l, c = l.ravel(), c.ravel()
    canto = l * colunas + c
    primeiro = np.column_stack((canto, canto + colunas, canto + colunas + 1))
    segundo = np.column_stack((canto, canto + colunas + 1, canto + 1))
    return np.vstack((primeiro, segundo))


def parte_da_grade(material, pontos, normais, textura, fica=None):
    """pontos e normais [linha][coluna][3] e textura [linha][coluna][2], nos eixos do Unreal."""
    linhas, colunas = pontos.shape[:2]
    triangulos = triangulos_da_grade(linhas, colunas, fica)
    lugar = pro_gltf(pontos.reshape(-1, 3))[triangulos]
    normal = pro_gltf(normais.reshape(-1, 3))[triangulos]
    uv = textura.reshape(-1, 2)[triangulos]
    vira = np.einsum("ij,ij->i", np.cross(lugar[:, 1] - lugar[:, 0], lugar[:, 2] - lugar[:, 0]), normal.sum(axis=1)) < 0
    for coisa in (lugar, normal, uv):
        coisa[vira] = coisa[vira][:, ::-1]
    cantos = np.concatenate((lugar, normal, uv), axis=2).reshape(-1, 8)
    return Parte(material, cantos)


def normais_pra_cima(pontos):
    """Normal de cada ponto de uma grade, pelos vizinhos das duas direções, sempre do lado de cima."""
    ao_longo = np.gradient(pontos, axis=0)
    atravessado = np.gradient(pontos, axis=1)
    normal = np.cross(ao_longo, atravessado)
    normal *= np.sign(normal[..., 2:3] + 1e-12)
    return normal / np.linalg.norm(normal, axis=-1, keepdims=True)


def faixa_ao_longo(pista, de_ate, fracoes, acima, linhas=None):
    """Pontos e textura de uma faixa que acompanha a pista: u em metros andados, v de 0 a 1 de uma borda à outra.
    Sem 'linhas', a volta inteira, com a largada repetida no fim (u = volta) pra textura não pular."""
    if linhas is None:
        linhas = np.append(np.arange(len(pista.meio)), 0)
        metros = np.append(pista.metros, pista.volta)
    else:
        metros = pista.metros[linhas]
    distancia = de_ate[0] + (de_ate[1] - de_ate[0]) * np.asarray(fracoes)
    plano = pista.meio[linhas, None, :2] + distancia[None, :, None] * pista.pro_lado[linhas, None, :]
    altura = np.broadcast_to(pista.meio[linhas, None, 2:3] + acima, plano.shape[:2] + (1,))
    pontos = np.concatenate((plano, altura), axis=2)
    textura = np.stack(np.broadcast_arrays(metros[:, None], np.asarray(fracoes)[None, :]), axis=2)
    return pontos, textura


def faz_a_estrada(pista):
    fracoes = (np.array(ATRAVESSADO_DA_ESTRADA) + 1) / 2
    pontos, textura = faixa_ao_longo(pista, (-MEIA_LARGURA, MEIA_LARGURA), fracoes, 0.0)
    return parte_da_grade("Estrada", pontos, normais_pra_cima(pontos), textura)


def trechos_de_curva_fechada(pista):
    """Cada sequência de pontos seguidos com raio até CURVA_COM_ZEBRA_ATE."""
    fechada = pista.raio_da_curva <= CURVA_COM_ZEBRA_ATE
    comecos = np.flatnonzero(fechada & ~np.roll(fechada, 1))
    fins = np.flatnonzero(fechada & ~np.roll(fechada, -1))
    return [np.arange(comeco, fim + 1) for comeco, fim in zip(comecos, fins)]


def faz_as_zebras(pista):
    partes = []
    for linhas in trechos_de_curva_fechada(pista):
        for de_ate in ((-ZEBRA_ATE, -ZEBRA_DE), (ZEBRA_DE, ZEBRA_ATE)):
            pontos, textura = faixa_ao_longo(pista, de_ate, (0.0, 1.0), ZEBRA_ACIMA_DA_ESTRADA, linhas)
            partes.append(parte_da_grade("Zebra", pontos, normais_pra_cima(pontos), textura))
    return Parte("Zebra", np.vstack([parte.cantos for parte in partes]))


def degrau_suave(de, ate, valor):
    fracao = np.clip((valor - de) / (ate - de), 0.0, 1.0)
    return fracao * fracao * (3 - 2 * fracao)


def ondulacao(x, y):
    """De 0,25 a 1: morros que não se repetem à vista. Soma de ondas, cada uma num rumo bem diferente da
    anterior (o ângulo de ouro), as compridas bem mais altas que as curtas (com a mesma altura, viravam listras)."""
    sorteio = np.random.default_rng(24)
    soma, maior_soma = np.zeros_like(x), 0.0
    for numero, comprimento in enumerate((520.0, 340.0, 230.0, 150.0, 95.0, 60.0)):
        rumo = numero * 2.39996
        altura = (comprimento / 520.0) ** 1.6
        andado = x * np.cos(rumo) + y * np.sin(rumo)
        soma += altura * np.sin(2 * np.pi * andado / comprimento + sorteio.uniform(0, 2 * np.pi))
        maior_soma += altura
    return 0.25 + 0.75 * (soma / maior_soma + 1) / 2


def distancia_ate_a_area(x, y):
    fora_x = np.maximum(np.maximum(AREA_X[0] - x, x - AREA_X[1]), 0.0)
    fora_y = np.maximum(np.maximum(AREA_Y[0] - y, y - AREA_Y[1]), 0.0)
    return np.hypot(fora_x, fora_y)


def ponto_mais_perto_da_pista(pista, x, y, por_vez=1500):
    """Pra cada ponto (x, y): a distância até o meio da pista e qual ponto do meio está mais perto.
    Em pedaços, pra conta de todos contra todos caber na memória."""
    lugares = np.column_stack((x.ravel(), y.ravel()))
    meio = pista.meio[:, :2]
    distancia, mais_perto = np.empty(len(lugares)), np.empty(len(lugares), dtype=int)
    for comeco in range(0, len(lugares), por_vez):
        pedaco = lugares[comeco:comeco + por_vez]
        ao_quadrado = ((pedaco[:, None, :] - meio[None, :, :]) ** 2).sum(axis=2)
        mais_perto[comeco:comeco + por_vez] = ao_quadrado.argmin(axis=1)
        distancia[comeco:comeco + por_vez] = np.sqrt(ao_quadrado.min(axis=1))
    return distancia.reshape(x.shape), mais_perto.reshape(x.shape)


def altura_do_chao(pista, x, y):
    """Colado na pista perto dela, solta até o campo e sobe nos morros de longe; na área de derrapar, plano."""
    distancia, mais_perto = ponto_mais_perto_da_pista(pista, x, y)
    junto_da_pista = 1.0 - degrau_suave(CHAO_IGUAL_A_PISTA_ATE, CHAO_IGUAL_A_PISTA_ATE + CHAO_SOLTA_DA_PISTA_EM, distancia)
    morro = ALTURA_DOS_MORROS * degrau_suave(MORROS_COMECAM_A, MORROS_CHEIOS_A, distancia) * ondulacao(x, y)
    altura = junto_da_pista * (pista.meio[mais_perto, 2] - CHAO_ABAIXO_DA_ESTRADA) + (1 - junto_da_pista) * morro
    na_area = 1.0 - degrau_suave(0.0, AREA_SE_FUNDE_NO_CHAO_EM, distancia_ate_a_area(x, y))
    return altura * (1 - na_area) + na_area * -(AREA_ABAIXO_DA_ESTRADA + CHAO_ABAIXO_DA_AREA)


def faz_o_chao(pista):
    menor = pista.meio[:, :2].min(axis=0) - SOBRA_EM_VOLTA
    maior = pista.meio[:, :2].max(axis=0) + SOBRA_EM_VOLTA
    x, y = np.meshgrid(np.arange(menor[0], maior[0], PASSO_DO_CHAO), np.arange(menor[1], maior[1], PASSO_DO_CHAO),
                       indexing="ij")
    pontos = np.stack((x, y, altura_do_chao(pista, x, y)), axis=2)
    return parte_da_grade("Grama", pontos, normais_pra_cima(pontos), np.stack((x, y), axis=2))


def faz_a_area_de_derrapar():
    """Uma placa plana, com pontos de 5 em 5 m; a textura em metros a partir do meio dela."""
    x, y = np.meshgrid(np.linspace(*AREA_X, 61), np.linspace(*AREA_Y, 25), indexing="ij")
    pontos = np.stack((x, y, np.full_like(x, -AREA_ABAIXO_DA_ESTRADA)), axis=2)
    normais = np.zeros_like(pontos)
    normais[..., 2] = 1.0
    meio = (np.mean(AREA_X), np.mean(AREA_Y))
    return parte_da_grade("AreaDeDerrapar", pontos, normais, np.stack((x - meio[0], y - meio[1]), axis=2))


def lugares_dos_cones():
    meio_x, meio_y, raio = RODA_DOS_CONES
    angulos = np.linspace(0, 2 * np.pi, CONES_NA_RODA, endpoint=False)
    roda = [(meio_x + raio * np.cos(a), meio_y + raio * np.sin(a)) for a in angulos]
    return [(round(x * 100), round(y * 100), round(-AREA_ABAIXO_DA_ESTRADA * 100)) for x, y in CONES_EM_FILA + roda]


def descreve_a_pista(pista):
    """Em centímetros, como o Unreal conta."""
    largada = round(LARGADA_A / PASSO)
    x, y, z = pista.meio[largada] * 100
    rumo = float(np.degrees(np.arctan2(pista.rumo[largada, 1], pista.rumo[largada, 0])))
    return {"largada": [round(x), round(y), round(z + CARRO_NASCE_ACIMA * 100)], "rumoDaLargada": round(rumo, 2),
            "voltaEmMetros": round(pista.volta, 1), "meiaLarguraEmCm": MEIA_LARGURA * 100,
            "meio": np.round(pista.meio[::2] * 100).astype(int).tolist(),
            "raioEmMetros": np.minimum(pista.raio_da_curva[::2], RAIO_DA_RETA).round(1).tolist(),
            "cones": lugares_dos_cones()}


def main():
    pista = monta_a_pista()
    if quanto_falta_pra_fechar(pista) > 1.5:
        sys.exit(f"a volta não fecha: faltam {quanto_falta_pra_fechar(pista):.1f} m")
    SAIDA.mkdir(parents=True, exist_ok=True)
    malhas = {"estrada": [faz_a_estrada(pista)], "zebra": [faz_as_zebras(pista)], "chao": [faz_o_chao(pista)],
              "area-de-derrapar": [faz_a_area_de_derrapar()]}
    quantas = grava_as_malhas(SAIDA / "pista.glb", malhas)
    (SAIDA / "pista.json").write_text(json.dumps(descreve_a_pista(pista)), encoding="utf-8")
    for nome, (parte,) in malhas.items():
        print(f"{nome}: {len(parte.cantos) // 3} triângulos")
    print(f"{quantas} malhas em {SAIDA / 'pista.glb'}; volta de {pista.volta:.0f} m")


if __name__ == "__main__":      # a conferência da pista usa as contas daqui sem gravar nada
    main()
