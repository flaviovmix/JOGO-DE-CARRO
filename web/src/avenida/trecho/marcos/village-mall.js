import { erguerPredio } from '../fachadas.js';
import { emOrdem, iluminar, medirFaces } from '../obra.js';
import { TINTAS } from '../tintas.js';

const T = { ...TINTAS, pedraClara: iluminar(TINTAS.pedraClara, 0.28), metalBranco: iluminar(TINTAS.metalBranco, 0.4), branquinho: iluminar(TINTAS.branquinho, 0.32) };

/** O Village Mall, km 18,23 a 18,32: corpo comprido e curvo de pedra clara e, na frente, o teto fino e alto em colunas de aço diante do vidro azul. */
const NOME = { texto: 'VILLAGE MALL', alto: 1.7, largo: 13, letra: '#2b2d30' };
export const LETREIROS_DO_VILLAGE = [NOME];
const ALTURA = 21;
const TETO = 18.6;
const TETOS = { 'w1030786276': TETO, 'w1030786278': 5.2, 'w1030786288': 6, 'w1030786289': 7, 'w1030786279': 6 };

export function erguerParteDoVillage(obra, prancheta, predio, contorno) {
  if (TETOS[predio.i]) { porTeto(obra, contorno, TETOS[predio.i]); return true; }
  if (predio.i !== 'r19567997-0') return false;
  const faces = erguerPredio(obra, contorno, predio.d, {
    altura: ALTURA, parede: T.pedraClara, terreo: { altura: 5.4, vidro: T.vitrine, coluna: T.pedraClara, modulo: 7, larguraDaColuna: 1.4, salto: 0.6 },
    andares: { tipo: 'faixa', de: 7.4, cada: 4.6, vidro: T.vidroAzul, alto: 2.3, peitoril: T.branquinho, margem: 0.6 }, cornija: { alto: 1.0, sai: 0.9, tinta: T.branquinho }, marquise: { y: 5.6, alto: 0.4, sai: 2.6, tinta: T.metalBranco, emTodas: true },
  });
  // A ponta que olha pra avenida é inteira de vidro azul, do chão ao teto.
  const pontas = faces.filter(({ isDaFrente, a }) => isDaFrente && a.y > menorZ(faces) - 26).sort((a, b) => b.largura - a.largura);
  pontas.slice(0, 3).forEach((face, i) => {
    obra.naFace(face, [0.2, face.largura - 0.2], [0.3, TETO - 0.3], 1.0, T.vidroAzul);
    if (i === 0) prancheta.pregar(NOME, face, face.largura / 2, 7.2, 1.3);
  });
  return true;
}

/** O z maior de todos: a parede mais perto da avenida. */
function menorZ(faces) {
  return Math.max(...faces.map(({ a }) => a.y));
}

/** Laje fina com colunas esbeltas na beira. */
function porTeto(obra, contorno, altura) {
  const cantos = emOrdem(contorno);
  const isAlto = altura > 12;
  obra.prisma(cantos, altura, altura + (isAlto ? 1.1 : 0.4), T.metalBranco, { fundo: T.branquinho });
  medirFaces(cantos).forEach((face) => {
    const quantas = Math.max(1, Math.round(face.largura / (isAlto ? 5.2 : 6)));
    for (let i = 0; i < quantas; i += 1) {
      const { x, y: z } = face.em((face.largura * (i + 0.5)) / quantas, -0.7);
      obra.cilindro({ x, z, altura, raio: isAlto ? 0.26 : 0.12, lados: 8 }, T.metalBranco);
    }
  });
}
