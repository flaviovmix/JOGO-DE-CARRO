"""Faz as texturas da pista de teste, todas emendando sozinhas (o ruído nasce periódico, pela transformada de
Fourier), e grava em D:/UNREAL/pista-de-teste-do-carro/pecas:

  asfalto.png        1024 x 1024, cobre 6 m: cinza com pedrinhas claras e escuras
  grama.png          1024 x 1024, cobre 5 m: verde com fios mais claros e mais escuros
  mancha-grande.png   512 x 512, cobre 400 m: claro e escuro bem largos, pra grama não virar xadrez de longe

    python -I faz_as_texturas.py

Sempre o mesmo sorteio: rodar de novo dá as mesmas texturas. Só usa numpy e Pillow.
"""
from pathlib import Path

import numpy as np
from PIL import Image

SAIDA = Path("D:/UNREAL/pista-de-teste-do-carro/pecas")
SORTEIO = np.random.default_rng(2411)


def ruido_que_emenda(lado, tamanho_da_mancha, alongado=1.0):
    """Ruído de 0 a 1 que emenda nas quatro bordas; tamanho_da_mancha em pixels. 'alongado' > 1 estica
    as manchas na vertical (os fios da grama)."""
    frequencia_x = np.fft.fftfreq(lado)[None, :]
    frequencia_y = np.fft.fftfreq(lado)[:, None] * alongado
    filtro = np.exp(-((frequencia_x ** 2 + frequencia_y ** 2) * (tamanho_da_mancha ** 2)))
    ruido = np.real(np.fft.ifft2(np.fft.fft2(SORTEIO.standard_normal((lado, lado))) * filtro))
    return (ruido - ruido.min()) / (ruido.max() - ruido.min())


def grava(nome, cor):
    Image.fromarray(np.clip(cor * 255, 0, 255).astype(np.uint8)).save(SAIDA / nome)
    print(f"{nome}: {cor.shape[1]} x {cor.shape[0]}")


def faz_o_asfalto():
    lado = 1024
    base = 0.30 + 0.06 * (ruido_que_emenda(lado, 120) - 0.5) + 0.04 * (ruido_que_emenda(lado, 12) - 0.5)
    pedrinha = ruido_que_emenda(lado, 1.6)
    clara = np.clip((pedrinha - 0.6) * 5, 0, 1) * 0.18
    escura = np.clip((0.4 - pedrinha) * 5, 0, 1) * 0.12
    cinza = base + clara - escura
    return np.stack((cinza, cinza * 0.99, cinza * 1.02), axis=2)


def faz_a_grama():
    lado = 1024
    fio = ruido_que_emenda(lado, 2.2, alongado=0.18)
    tufo = ruido_que_emenda(lado, 40)
    claridade = 0.85 + 0.7 * (fio - 0.5) + 0.3 * (tufo - 0.5)
    seca = np.clip((ruido_que_emenda(lado, 90) - 0.55) * 3, 0, 1) * 0.35
    verde = np.array((0.27, 0.45, 0.12))
    palha = np.array((0.55, 0.50, 0.24))
    cor = (verde[None, None, :] * (1 - seca[..., None]) + palha[None, None, :] * seca[..., None])
    return cor * claridade[..., None]


def faz_a_mancha_grande():
    lado = 512
    mancha = 0.6 * ruido_que_emenda(lado, 40) + 0.4 * ruido_que_emenda(lado, 10)
    return np.repeat(mancha[..., None], 3, axis=2)


def main():
    SAIDA.mkdir(parents=True, exist_ok=True)
    grava("asfalto.png", faz_o_asfalto())
    grava("grama.png", faz_a_grama())
    grava("mancha-grande.png", faz_a_mancha_grande())


main()
