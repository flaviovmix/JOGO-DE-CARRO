import { Vector2 } from 'three';
import { criarSorteio } from '../../repetir.js';
import { erguerPredio, repartir } from '../fachadas.js';
import { iluminar, medirFace, medirFaces } from '../obra.js';
import { TINTAS } from '../tintas.js';

/**
 * O Recreio Shopping e o hotel da frente dele, km 3,77 a 4: os blocos claros com a testeira vermelha em volta da praça, a
 * base de pedra com a marquise branca de colunas altas e a torre de vidro verde em quadradinhos. Alturas estimadas.
 */
const T = { ...TINTAS, branquinho: iluminar(TINTAS.branquinho, 0.28), pedraClara: iluminar(TINTAS.pedraClara, 0.2), metalBranco: iluminar(TINTAS.metalBranco, 0.3) };
const solto = (texto, alto, largo, letra) => ({ texto, alto, largo, letra });
const NOME = solto('RECREIO SHOPPING', 1.7, 15, '#b8202a');
const [HOTEL, CINEMA, MODA, MERCADO] = [solto('HOTEL RAMADA', 1.5, 11, '#1f5552'), solto('CINESYSTEM', 1.5, 9, '#1d3f73'), { texto: 'C&A', alto: 1.9, largo: 4.6, fundo: '#1d3f73', letra: '#ffffff' }, { texto: 'PÃO DE AÇÚCAR', alto: 1.2, largo: 9, fundo: '#1f7a3f', letra: '#ffffff' }];
const NO_TOTEM = { texto: 'RECREIO SHOPPING no totem', alto: 4.6, largo: 3.6, desenho: pintarTotem, pontos: 320 };
export const LETREIROS_DO_RECREIO_SHOPPING = [NOME, HOTEL, CINEMA, MODA, MERCADO, NO_TOTEM];

const [ALTO_DO_SHOPPING, ALTO_DA_BASE, ALTO_DO_HOTEL, ANDAR] = [11.5, 10.4, 31, 3.3];

export function erguerRecreioShopping({ obra, prancheta, predio, contorno, noMundo }) {
  erguerPredio(obra, contorno, predio.d, {
    altura: ALTO_DO_SHOPPING, parede: T.branquinho, terreo: { altura: 4.4, vidro: T.vitrine, coluna: T.gelo, modulo: 7, soNaFrente: true }, faixaColorida: { y: ALTO_DO_SHOPPING - 0.9, alto: 0.6, tinta: T.vermelho, emTodas: true },
    marquise: { y: 4.8, alto: 0.4, sai: 2.4, tinta: T.metalBranco },
  });
  const daPraca = medirFace(noMundo(3940, 78), noMundo(3972, 46));
  prancheta.pregar(NOME, daPraca, daPraca.largura * 0.42, 8.2, 0.3);
  prancheta.pregar(CINEMA, daPraca, daPraca.largura * 0.82, 6.4, 0.3);
  const daAvenida = medirFace(noMundo(3972, 44), noMundo(3996, 45));
  prancheta.pregar(MODA, daAvenida, daAvenida.largura * 0.5, 8, 0.3);
  const doFundo = medirFace(noMundo(3860, 137), noMundo(3894, 117));
  prancheta.pregar(MERCADO, doFundo, doFundo.largura / 2, 8, 6);
}

export function erguerHotelDoRecreio({ obra, prancheta, predio, contorno, noMundo }) {
  erguerPredio(obra, contorno, predio.d, { altura: ALTO_DA_BASE, parede: T.pedraClara, terreo: { altura: 4.6, vidro: T.vidroVerde, coluna: T.pedraClara, modulo: 6.5, larguraDaColuna: 1 }, cornija: { alto: 0.7, sai: 0.3, tinta: T.gelo } });
  const daFrente = medirFace(noMundo(3778, 40), noMundo(3842, 37));
  obra.blocoNaFace(daFrente, [2, daFrente.largura - 1], [5.6, 6.1], [0, 9], T.metalBranco);
  repartir(daFrente.largura - 6, 9).forEach(([u]) => { const { x, y: z } = daFrente.em(u + 3, 8.2); obra.cilindro({ x, z, altura: ALTO_DA_BASE + 0.4, raio: 0.34, lados: 10 }, T.metalBranco); });
  erguerTorre(obra, prancheta, [[3790, 46], [3838, 45], [3838, 61], [3790, 62]].map(([s, d]) => noMundo(s, d)));
  fincarTotem(obra, prancheta, noMundo(3806, 27.5));
}

/** O vidro da torre é um mosaico de três verdes e branco, andar por andar. */
function erguerTorre(obra, prancheta, cantos) {
  const sorteio = criarSorteio(3801);
  const tintas = [T.vidroVerde, T.vidroVerde, T.verdeAgua, T.vidroClaro, T.branquinho];
  obra.prisma(cantos, ALTO_DA_BASE, ALTO_DO_HOTEL, T.gelo, { tampo: T.laje });
  const faces = medirFaces(cantos);
  faces.forEach((face) => {
    for (let y = ALTO_DA_BASE + 1; y + ANDAR <= ALTO_DO_HOTEL - 0.4; y += ANDAR) {
      repartir(face.largura - 1, 1.6).forEach(([u0, u1]) => obra.naFace(face, [u0 + 0.55, u1 + 0.42], [y, y + ANDAR - 0.28], 0.06, tintas[Math.floor(sorteio() * tintas.length)]));
    }
  });
  obra.prisma(cantos.map((canto) => canto.clone()), ALTO_DO_HOTEL, ALTO_DO_HOTEL + 0.5, T.metalBranco, { fundo: T.branquinho });
  const maior = faces.filter(({ normal }) => normal.y < -0.6)[0];
  if (maior) prancheta.pregar(HOTEL, maior, maior.largura * 0.24, ALTO_DO_HOTEL + 1.5, 0.05);
}

/** Dois pilares cor de tijolo com a placa branca entre eles. */
function fincarTotem(obra, prancheta, { x, y: z }) {
  [-2.2, 2.2].forEach((lado) => obra.caixa({ x: x + lado, z, largura: 0.8, altura: 9.4, fundura: 0.8 }, T.terracota));
  obra.caixa({ x, z, y: 4, largura: 3.7, altura: 5, fundura: 0.3 }, T.branquinho);
  [-1, 1].forEach((lado) => {
    const face = medirFace(new Vector2(x + lado * 1.9, z + lado * 0.15), new Vector2(x - lado * 1.9, z + lado * 0.15));
    prancheta.pregar(NO_TOTEM, face, 1.9, 6.5, 0.05);
  });
}

function pintarTotem(pincel, largura, altura) {
  pincel.textAlign = 'center';
  pincel.textBaseline = 'middle';
  pincel.fillStyle = '#1d3f73';
  [['RECREIO', 0.42], ['SHOPPING', 0.62]].forEach(([texto, onde]) => {
    pincel.font = `800 ${altura * 0.17}px Nunito, sans-serif`;
    pincel.fillText(texto, largura / 2, altura * onde, largura * 0.9);
  });
}
