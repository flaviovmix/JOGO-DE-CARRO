"""As vagas de estacionamento em volta da avenida, uma por uma.

O mapa desenha o pátio e o corredor por onde o carro anda, não a vaga. Mas a vaga é o que sobra: encostada no
corredor, dos dois lados, de frente pra ele, dentro do pátio e fora de rua, prédio e canteiro. É essa conta aqui, num
desenho do chão com quadradinhos de 25 cm. Onde o mapa já desenha só a tira das vagas, ela é repartida no comprimento.

Só usa numpy e Pillow.
"""
import math

import numpy as np
from PIL import Image, ImageDraw

CASA = 0.25                         # m por quadradinho
LARGURA_DA_VAGA = 2.5
FUNDURAS = (5.0, 4.6, 4.2)          # m: a primeira que der mais vaga
MENOR_FILEIRA = 2                   # vagas
TIRA_ATE = 11.5                     # m: pátio mais estreito que isso é a própria tira das vagas


class Chao:
    """Um desenho da parte vista de cima, em quadradinhos: 1 é pátio livre, 0 é o resto."""

    def __init__(self, cantos):
        self.origem = cantos.min(axis=0) - 5
        colunas, linhas = np.ceil((cantos.max(axis=0) + 5 - self.origem) / CASA).astype(int)
        self.imagem = Image.new("L", (int(colunas), int(linhas)), 0)
        self.lapis = ImageDraw.Draw(self.imagem)
        self.valores = None

    def no_desenho(self, pontos):
        return [tuple(ponto) for ponto in (np.asarray(pontos) - self.origem) / CASA]

    def pinta_area(self, contorno, valor):
        self.lapis.polygon(self.no_desenho(contorno), fill=valor)

    def pinta_linha(self, pontos, largura, valor):
        self.lapis.line(self.no_desenho(pontos), fill=valor, width=max(1, round(largura / CASA)), joint="curve")

    def pronto(self):
        self.valores = np.asarray(self.imagem).copy()

    def le(self, pontos):
        colunas, linhas = ((np.asarray(pontos) - self.origem) / CASA).astype(int).T
        dentro = (colunas >= 0) & (linhas >= 0) & (colunas < self.valores.shape[1]) & (linhas < self.valores.shape[0])
        valores = np.zeros(len(colunas), dtype=np.uint8)
        valores[dentro] = self.valores[linhas[dentro], colunas[dentro]]
        return valores

    def ocupa(self, pontos):
        colunas, linhas = ((np.asarray(pontos) - self.origem) / CASA).astype(int).T
        self.valores[linhas.clip(0, self.valores.shape[0] - 1), colunas.clip(0, self.valores.shape[1] - 1)] = 0


def miolo_da_vaga(centro, frente, lado, fundura):
    """Os quadradinhos de uma vaga, com uma folguinha na beira."""
    ao_fundo = np.arange(-fundura / 2 + 0.3, fundura / 2 - 0.2, CASA)
    ao_lado = np.arange(-LARGURA_DA_VAGA / 2 + 0.2, LARGURA_DA_VAGA / 2 - 0.1, CASA)
    f, l = np.meshgrid(ao_fundo, ao_lado)
    return centro + f.reshape(-1, 1) * frente + l.reshape(-1, 1) * lado


def cabe(chao, centro, frente, lado, fundura):
    if chao.le(centro[None, :])[0] != 1:
        return False                # a maioria cai fora do pátio: nem mede o resto
    return bool((chao.le(miolo_da_vaga(centro, frente, lado, fundura)) == 1).all())


def fileiras_do_corredor(chao, via):
    """As fileiras dos dois lados de um corredor: (centro da primeira, direção, frente, quantas, fundura)."""
    fileiras = []
    for sinal in (-1, 1):
        for a, b in retas_de(via.pontos):
            melhor = max((fileiras_da_reta(chao, a, b, sinal, via.largura, fundura) for fundura in FUNDURAS), key=lambda achadas: sum(f[3] for f in achadas))
            for fileira in melhor:
                ocupa_a_fileira(chao, *fileira)
            fileiras += melhor
    return fileiras


def retas_de(pontos, desvio=0.06):
    """Junta os pedacinhos que seguem a mesma direção: a fileira é reta."""
    retas, comeco = [], 0
    for i in range(1, len(pontos) - 1):
        antes, depois = pontos[i] - pontos[comeco], pontos[i + 1] - pontos[i]
        angulo = abs(math.atan2(antes[0] * depois[1] - antes[1] * depois[0], float(antes @ depois)))
        if angulo > desvio:
            retas.append((pontos[comeco], pontos[i]))
            comeco = i
    return retas + [(pontos[comeco], pontos[-1])]


def fileiras_da_reta(chao, a, b, sinal, largura, fundura):
    comprimento = float(np.linalg.norm(b - a))
    if comprimento < LARGURA_DA_VAGA * MENOR_FILEIRA:
        return []
    direcao = (b - a) / comprimento
    pro_lado = np.array((-direcao[1], direcao[0])) * sinal
    quantas = int(comprimento // LARGURA_DA_VAGA)
    sobra = (comprimento - quantas * LARGURA_DA_VAGA) / 2
    centros = [a + direcao * (sobra + (i + 0.5) * LARGURA_DA_VAGA) + pro_lado * (largura / 2 + fundura / 2 + 0.1) for i in range(quantas)]
    return junta_as_seguidas(centros, [cabe(chao, centro, pro_lado, direcao, fundura) for centro in centros], direcao, pro_lado, fundura)


def junta_as_seguidas(centros, servem, direcao, frente, fundura):
    fileiras, comeco = [], None
    for i, serve in enumerate([*servem, False]):
        if serve and comeco is None:
            comeco = i
        if not serve and comeco is not None:
            if i - comeco >= MENOR_FILEIRA:
                fileiras.append((centros[comeco], direcao, frente, i - comeco, fundura))
            comeco = None
    return fileiras


def ocupa_a_fileira(chao, centro, direcao, frente, quantas, fundura):
    for i in range(quantas):
        chao.ocupa(miolo_da_vaga(centro + direcao * i * LARGURA_DA_VAGA, frente, direcao, fundura))


def fileiras_da_tira(chao, contorno):
    """O pátio estreito que é só a tira das vagas: uma fileira, ou duas de costas uma pra outra."""
    lados = np.roll(contorno, -1, axis=0) - contorno
    direcao = lados[np.linalg.norm(lados, axis=1).argmax()]
    direcao = direcao / np.linalg.norm(direcao)
    frente = np.array((-direcao[1], direcao[0]))
    ao_longo, atraves = contorno @ direcao, contorno @ frente
    largura = np.ptp(atraves)
    if largura > TIRA_ATE or largura < 3.6:
        return []
    fundos = [atraves.mean()] if largura < 8.4 else [atraves.min() + largura / 4, atraves.max() - largura / 4]
    fundura = min(5.0, largura / len(fundos))
    fileiras = []
    for i, fundo in enumerate(fundos):
        quantas = int(np.ptp(ao_longo) // LARGURA_DA_VAGA)
        sobra = (np.ptp(ao_longo) - quantas * LARGURA_DA_VAGA) / 2
        centros = [direcao * (ao_longo.min() + sobra + (k + 0.5) * LARGURA_DA_VAGA) + frente * fundo for k in range(quantas)]
        olha = frente if i == 0 and len(fundos) == 2 else -frente
        fileiras += junta_as_seguidas(centros, [cabe(chao, centro, olha, direcao, fundura - 0.3) for centro in centros], direcao, olha, fundura)
    for fileira in fileiras:
        ocupa_a_fileira(chao, *fileira)
    return fileiras


def acha_as_vagas(trecho, fora):
    """Todas as fileiras da parte. `fora` são os contornos que nunca têm vaga (a faixa da avenida)."""
    patios = [area.contorno for area in trecho.areas if area.tipo == "patio"]
    if not patios:
        return []
    chao = Chao(np.vstack(patios))
    for contorno in patios:
        chao.pinta_area(contorno, 1)
    for area in trecho.areas:
        if area.tipo in ("grama", "jardim", "lago", "quadra", "piscina", "praca", "mata"):
            chao.pinta_area(area.contorno, 0)
    for _, contorno, _, _, _ in trecho.predios:
        chao.pinta_area(contorno, 0)
    for via in trecho.vias:
        chao.pinta_linha(via.pontos, via.largura - (0.6 if via.tipo == "calcada" else 0.0), 0)
    for contorno in fora:
        chao.pinta_area(contorno, 0)
    chao.pronto()
    fileiras = [fileira for contorno in patios for fileira in fileiras_da_tira(chao, contorno)]
    dentro_do_patio = [via for via in trecho.vias if via.tipo == "servico"]
    for via in sorted(dentro_do_patio, key=lambda via: not via.e_corredor):
        fileiras += fileiras_do_corredor(chao, via)
    return fileiras
