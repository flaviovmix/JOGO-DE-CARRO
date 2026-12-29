import { Vector2 } from 'three';
import { medirFace } from '../obra.js';
import { TINTAS as T } from '../tintas.js';
import { porLetrasNoGramado, porPortalDoCitta } from './citta-e-guanabara.js';

/** O que fica solto na rua fora do BarraShopping: pórticos, totens e letras no gramado, cada um no metro dele do percurso. */
const TIME_CENTER = { texto: 'TIME CENTER  15.700', alto: 1.5, largo: 12, fundo: '#54483f', letra: '#e6e9ea' };
const BARRA_MALL = { texto: 'BARRA MALL', alto: 2.6, largo: 17, letra: '#a3271f' };
const TORRE_8445 = { texto: 'BARRA TOWER OFFICES 8445', alto: 2.4, largo: 4.4, desenho: pintarPlaca8445, pontos: 200 };
export const LETREIROS_SOLTOS = [TIME_CENTER, BARRA_MALL, TORRE_8445];

export const SOLTOS_DA_AVENIDA = [
  { s: 6464, erguer: (obra, prancheta, noMundo) => erguerPortico(obra, prancheta, noMundo(6464, -66), { largura: 14, letreiro: TIME_CENTER, coluna: T.gelo, testeira: T.marrom, guarita: true }) },
  { s: 13898, erguer: (obra, prancheta, noMundo) => fincarPlaca(obra, prancheta, noMundo(13898, 31), TORRE_8445, T.azulEscuro) },
  { s: 14352, erguer: (obra, prancheta, noMundo) => porLetrasNoGramado(obra, prancheta, noMundo(14352, -58), BARRA_MALL, T.branquinho) },
  { s: 21322, erguer: porPortalDoCitta },
];

/** Duas colunas, a testeira com o nome e, se pedir, a guarita no meio. Olha pra avenida. */
function erguerPortico(obra, prancheta, { x, y: z }, { largura, letreiro, coluna, testeira, altura = 4.6, guarita = false, olha = 1 }) {
  [-1, 1].forEach((lado) => obra.caixa({ x: x + (lado * largura) / 2, z, largura: 1.2, altura: altura + 2, fundura: 1.2 }, coluna));
  obra.caixa({ x, z, y: altura, largura: largura - 1.2, altura: 1.8, fundura: 0.7 }, testeira);
  if (guarita) { obra.caixa({ x, z: z - olha * 1.5, largura: 2.6, altura: 2.9, fundura: 2.6 }, coluna); obra.caixa({ x, z: z - olha * 1.5, y: 1.1, largura: 2.7, altura: 1.2, fundura: 2.7 }, T.vidroEscuro); }
  const [a, b] = [new Vector2(x + olha * 8, z + olha * 0.35), new Vector2(x - olha * 8, z + olha * 0.35)];
  prancheta.pregar(letreiro, medirFace(a, b), 8, altura + 0.9, 0.05);
}

/** Placa baixa de nome, em pé no canteiro, lida dos dois lados da avenida. */
function fincarPlaca(obra, prancheta, { x, y: z }, letreiro, tinta) {
  const metade = letreiro.largo / 2;
  obra.caixa({ x, z, y: 0.4, largura: letreiro.largo + 0.3, altura: letreiro.alto + 0.3, fundura: 0.35 }, tinta);
  [-1, 1].forEach((lado) => prancheta.pregar(letreiro, medirFace(new Vector2(x + lado * metade, z + lado * 0.18), new Vector2(x - lado * metade, z + lado * 0.18)), metade, 0.55 + letreiro.alto / 2, 0.03));
}

function pintarPlaca8445(pincel, largura, altura) {
  pincel.fillStyle = '#17304f';
  pincel.fillRect(0, 0, largura, altura);
  pincel.fillStyle = '#f1efe8';
  pincel.textAlign = 'center';
  pincel.textBaseline = 'middle';
  ['BARRA TOWER', 'OFFICES', '8445'].forEach((linha, i) => {
    pincel.font = `800 ${altura * (i === 2 ? 0.32 : 0.2)}px Nunito, sans-serif`;
    pincel.fillText(linha, largura / 2, altura * (0.2 + i * 0.28), largura * 0.9);
  });
}
