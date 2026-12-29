"""A cor do chão da região inteira, vista de cima, numa imagem só (etapa 4): mata, restinga, mangue, grama, areia,
pedra e o fundo da água, pelo tipo de chão do OpenStreetMap. O material do terreno lê essa imagem pelo lugar no
mundo e põe o grão da grama por cima; a pedra dos paredões ele pinta sozinho, pela inclinação.

Só usa numpy e Pillow.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

from relevo_da_regiao import NIVEL_DA_AGUA, TIPOS

TAMANHO = (4096, 2048)              # pixels: uns 9 m por pixel na região inteira
GRAMA_DA_PISTA = Path("D:/UNREAL/pista-de-teste-do-carro/pecas/grama.png")
# Cor de cada tipo, como aparece na tela (sRGB). "nada" é a cidade e o campo sem marca: fica a cor da grama da
# pista, que é o que se via até a etapa 3; prédio é da etapa 5.
COR_DO_TIPO = {"grama": (88, 128, 52), "restinga": (92, 98, 52), "mangue": (52, 70, 40), "mata": (34, 62, 28),
               "areia": (214, 198, 160), "pedra": (128, 124, 116),
               "agua": (28, 50, 52)}        # o fundo: com (78, 82, 60) a lagoa rasa saía cinza-amarronzada
MORRO_SEM_MARCA_A_PARTIR = 40.0     # m: o morro que o mapa não marca é mata (assim é no Rio)
DESFOCA = 1.2                       # pixels: as bordas das áreas se misturam um pouco


def cor_media_da_grama():
    cores = np.asarray(Image.open(GRAMA_DA_PISTA).convert("RGB"), dtype=np.float64)
    return tuple(int(valor) for valor in cores.reshape(-1, 3).mean(axis=0))


def tipos_com_os_morros(regiao):
    """O tipo de cada ponto da grade do chão; o morro sem marca vira mata, e o que ficou debaixo da água (o mar,
    que o mapa não marca) vira fundo de água."""
    tipos = regiao.chao.valores.copy()
    altura = regiao.altura.no_ponto(regiao.chao.pontos())
    tipos[(tipos == TIPOS.index("nada")) & (altura > MORRO_SEM_MARCA_A_PARTIR)] = TIPOS.index("mata")
    tipos[altura < NIVEL_DA_AGUA] = TIPOS.index("agua")
    return tipos


def pinta_a_regiao(regiao, arquivo):
    """Grava a imagem e devolve onde ela fica no mundo, (x, y) do canto de cima à esquerda e (largura, altura) em
    metros, e a cor média da grama (o material divide o grão por ela)."""
    media_da_grama = cor_media_da_grama()
    paleta = np.array([media_da_grama] + [COR_DO_TIPO[tipo] for tipo in TIPOS[1:]], dtype=np.uint8)
    imagem = Image.fromarray(paleta[tipos_com_os_morros(regiao)], "RGB")
    imagem = imagem.resize(TAMANHO, Image.BILINEAR).filter(ImageFilter.GaussianBlur(DESFOCA))
    imagem.save(arquivo)
    linhas, colunas = regiao.chao.valores.shape
    return (regiao.chao.x0, regiao.chao.y0), (colunas * regiao.chao.passo, linhas * regiao.chao.passo), media_da_grama
