import { Vector2 } from 'three';
import { medirFace } from '../obra.js';
import { TINTAS as T } from '../tintas.js';

/** O que fica solto na rua do Recreio dos Bandeirantes: pórticos de entrada, cada um no metro dele do percurso. */
const TIME_CENTER = { texto: 'TIME CENTER  15.700', alto: 1.5, largo: 12, fundo: '#54483f', letra: '#e6e9ea' };
export const LETREIROS_DO_RECREIO = [TIME_CENTER];

export const SOLTOS_DO_RECREIO = [
  { s: 6464, erguer: (obra, prancheta, noMundo) => erguerPortico(obra, prancheta, noMundo(6464, -66), { largura: 14, letreiro: TIME_CENTER, coluna: T.gelo, testeira: T.marrom, guarita: true }) },
];

/** Duas colunas, a testeira com o nome e, se pedir, a guarita no meio. Olha pra avenida. */
export function erguerPortico(obra, prancheta, { x, y: z }, { largura, letreiro, coluna, testeira, altura = 4.6, guarita = false, olha = 1 }) {
  [-1, 1].forEach((lado) => obra.caixa({ x: x + (lado * largura) / 2, z, largura: 1.2, altura: altura + 2, fundura: 1.2 }, coluna));
  obra.caixa({ x, z, y: altura, largura: largura - 1.2, altura: 1.8, fundura: 0.7 }, testeira);
  if (guarita) { obra.caixa({ x, z: z - olha * 1.5, largura: 2.6, altura: 2.9, fundura: 2.6 }, coluna); obra.caixa({ x, z: z - olha * 1.5, y: 1.1, largura: 2.7, altura: 1.2, fundura: 2.7 }, T.vidroEscuro); }
  const [a, b] = [new Vector2(x + olha * 8, z + olha * 0.35), new Vector2(x - olha * 8, z + olha * 0.35)];
  prancheta.pregar(letreiro, medirFace(a, b), 8, altura + 0.9, 0.05);
}
