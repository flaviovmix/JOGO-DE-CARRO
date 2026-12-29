import { curva, reta } from '../pista/trechos.js';

/**
 * A pista de teste do jogo original, trecho por trecho (pecas/tracado.py). Medidas em metros.
 * Na área de derrapar e nos cones, `s` são os metros andados na reta da largada e `d` o lado (direita positiva).
 */
export const PISTA_DE_TESTE = {
  id: 'pista-de-teste',
  nome: 'Pista de teste',
  meiaLargura: 7,
  larguraDaZebra: 1.6,
  zebraAteORaio: 90,
  largadaEm: 20,
  trechos: [
    reta(650, 0), //          a reta da largada
    curva(70, 90, 0), //      aberta e rápida, no fim da reta
    reta(100, 2),
    curva(18, 180, 3), //     o grampo
    reta(40, 3),
    curva(40, -90, 3),
    curva(50, -40, 2), //     o S
    curva(50, 40, 1),
    reta(150, 10), //         a lombada: sobe 9 m...
    reta(150, 3), //          ...e desce 7
    curva(25, -90, 3), //     fechada, logo depois da descida
    reta(80, 6),
    curva(160, 180, 12), //   a curva longa, subindo
    reta(158.4, 3), //        a descida
    curva(60, 90, 0), //      a última, que entra na reta
    reta(5.3, 0),
  ],
  area: { s: [150, 450], d: [-128, -7], linhaDosCones: -45, circulos: { s: 330, d: -95, raios: [15, 30] } },
  cones: [...criarConesEmFila(), ...criarConesEmRoda()],
  arquibancadas: [{ s: 78, d: 21 }, { s: 152, d: 21 }, { s: 1760, d: -22 }],
  alamedas: [{ de: 1035, ate: 1335, d: -18, entre: 27 }, { de: 1052, ate: 1335, d: 18, entre: 27 }, { de: 1930, ate: 2110, d: -19, entre: 29 }, { de: 1470, ate: 1560, d: -19, entre: 26 }],
  relevo: {
    igualAPistaAte: 11, soltaDaPistaEm: 45, morrosComecamA: 150, morrosCheiosA: 400, alturaDosMorros: 45, sobraEmVolta: 450, passo: 4,
    ondas: [
      { comprimento: 520, fase: 2.0 }, { comprimento: 340, fase: 4.4 }, { comprimento: 230, fase: 1.1 },
      { comprimento: 150, fase: 5.6 }, { comprimento: 95, fase: 3.0 }, { comprimento: 60, fase: 0.4 },
    ],
  },
};

/** O zigue-zague: nove cones em cima da linha amarela. */
function criarConesEmFila() {
  return Array.from({ length: 9 }, (_, i) => ({ s: 200 + i * 25, d: -45 }));
}

/** A roda de doze cones, com 22 m de raio. */
function criarConesEmRoda() {
  return Array.from({ length: 12 }, (_, i) => {
    const angulo = (i / 12) * Math.PI * 2;
    return { s: 330 + 22 * Math.cos(angulo), d: -95 + 22 * Math.sin(angulo) };
  });
}
