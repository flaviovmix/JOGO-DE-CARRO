import { erguerPredio, repartir } from '../fachadas.js';
import { criarTinta, iluminar, medirFace } from '../obra.js';
import { TINTAS } from '../tintas.js';
import { pintarPropaganda } from './propaganda.js';

/** Os centros comerciais do meio da avenida: Mercado Mundial (8,75), Ribalta (12,3), Rio Design (14,7) e Millennium (14,9). */
const T = { ...TINTAS, branquinho: iluminar(TINTAS.branquinho, 0.3), chapaBranca: iluminar(TINTAS.chapaBranca, 0.35), azulado: criarTinta('#9db0be'), brise: criarTinta('#aeb4b3', { padrao: 'chapa', aspereza: 0.45, metal: 0.35 }) };
const solto = (texto, alto, largo, letra) => ({ texto, alto, largo, letra });
const [MUNDIAL, RIBALTA, SETES, RIO_DESIGN, MILLENNIUM] = [solto('MUNDIAL', 5.2, 27, '#d8431f'), solto('RIBALTA', 1.7, 8.4, '#2b2f7a'), solto('7777', 2.4, 6.4, '#c0202a'), solto('RIO DESIGN BARRA', 1.0, 11, '#f1efe8'), solto('MILLENNIUM', 1.5, 12, '#7a2230')];
const PAINEIS = [[['#d9cbb4', '#8a6a4a'], 'MODA', 'NOVA COLEÇÃO'], [['#20303a', '#9fb8c0'], 'DESIGN', 'CASA E ARTE'], [['#5a1f2c', '#e6a08a'], 'GASTRONOMIA', 'NO TERRAÇO']]
  .map(([cores, titulo, linha]) => ({ texto: `painel ${titulo}`, alto: 6, largo: 15, desenho: pintarPropaganda(cores, titulo, linha), pontos: 260 }));
export const LETREIROS_DO_MEIO = [MUNDIAL, RIBALTA, SETES, RIO_DESIGN, MILLENNIUM, ...PAINEIS];

/** Lado do mar: a parede olha pro norte, e `u` corre de oeste pra leste. */
const praAvenida = (noMundo, [s0, d0], [s1, d1]) => medirFace(noMundo(s0, d0), noMundo(s1, d1));

export function erguerMundial({ obra, prancheta, predio, contorno, noMundo }) {
  erguerPredio(obra, contorno, predio.d, { altura: 12.4, parede: T.creme, terreo: { altura: 5, vidro: T.vidroVerde, coluna: T.creme, modulo: 9, larguraDaColuna: 1.4, soNaFrente: true } });
  const frente = praAvenida(noMundo, [8708, 33], [8788, 32]);
  obra.blocoNaFace(frente, [0, frente.largura], [5.6, 12.8], [0, 0.5], T.chapaBranca);
  obra.blocoNaFace(frente, [0, frente.largura], [5.2, 5.7], [0, 0.9], T.gelo);
  prancheta.pregar(MUNDIAL, frente, frente.largura * 0.42, 9.3, 0.6);
}

/** Vidro azul embaixo, lâminas de metal em cima e o portal branco com o nome. */
export function erguerRibalta({ obra, prancheta, predio, contorno, noMundo }) {
  erguerPredio(obra, contorno, predio.d, { altura: 9.6, parede: T.branquinho });
  const frente = medirFace(noMundo(12378, -79), noMundo(12298, -76));
  obra.naFace(frente, [1.2, frente.largura - 1.2], [0.4, 5], 0.06, T.vidroAzul);
  obra.naFace(frente, [1.2, frente.largura - 1.2], [5.4, 9], 0.08, T.brise);
  const [u0, u1] = [22, 40];
  obra.blocoNaFace(frente, [u0, u1], [0, 11.2], [0, 1.4], T.branquinho);
  obra.naFace(frente, [u0 + 3.4, u1 - 1], [0.1, 6.2], 1.46, T.vidroAzul);
  obra.blocoNaFace(frente, [3, u1 - 2], [4.6, 5.3], [1.4, 9], T.branquinho);
  repartir(u1 - 8, 7).forEach(([u]) => { const { x, y: z } = frente.em(u + 5, 8.3); obra.cilindro({ x, z, altura: 4.6, raio: 0.3 }, T.branquinho); });
  prancheta.pregar(RIBALTA, frente, (u0 + u1) / 2, 8.6, 1.5);
}

/** Paredes brancas com os painéis de propaganda, a entrada de vidro verde, a treliça no terraço e o 7777 no gramado. */
export function erguerRioDesign({ obra, prancheta, predio, contorno, noMundo }) {
  erguerPredio(obra, contorno, predio.d, { altura: 12.6, parede: T.branquinho, tampo: T.lajeClara });
  const leste = praAvenida(noMundo, [14736, 51], [14796, 49]);
  PAINEIS.forEach((painel, i) => {
    obra.blocoNaFace(leste, [3 + i * 18.5, 18.6 + i * 18.5], [4.8, 11.2], [0, 0.25], T.chumbo);
    prancheta.pregar(painel, leste, 10.8 + i * 18.5, 8, 0.32);
  });
  const oeste = praAvenida(noMundo, [14681, 54], [14706, 53]);
  prancheta.pregar(PAINEIS[1], oeste, oeste.largura / 2, 8.4, 0.3);
  const entrada = praAvenida(noMundo, [14708, 43.6], [14734, 45]);
  obra.naFace(entrada, [1, entrada.largura - 1], [0.1, 5.4], 0.1, T.vidroVerde);
  obra.blocoNaFace(entrada, [0, entrada.largura], [5.4, 6.4], [0, 5.5], T.verdeEscuro);
  prancheta.pregar(RIO_DESIGN, entrada, entrada.largura / 2, 5.9, 5.55);
  porTrelica(obra, noMundo);
  const gramado = praAvenida(noMundo, [14718, 31], [14730, 31]);
  obra.blocoNaFace(gramado, [2, gramado.largura - 2], [0, 0.5], [-0.5, 0.5], T.concreto);
  prancheta.pregar(SETES, gramado, gramado.largura / 2, 1.7, 0.2);
}

/** A treliça branca que cobre o terraço. */
function porTrelica(obra, noMundo) {
  const em = (s, d, y) => { const { x, y: z } = noMundo(s, d); return [x, y, z]; };
  for (let s = 14700; s <= 14790; s += 7.5) {
    obra.barra(em(s, 58, 12.6), em(s, 58, 16.4), 0.2, T.metalBranco);
    obra.barra(em(s, 58, 16.4), em(s, 78, 18), 0.2, T.metalBranco);
    obra.barra(em(s, 58, 14.6), em(s, 78, 16.6), 0.14, T.metalBranco);
    if (s < 14790) [[58, 16.4], [68, 17.2], [78, 18]].forEach(([d, y]) => { obra.barra(em(s, d, y), em(s + 7.5, d, y), 0.18, T.metalBranco); obra.barra(em(s, d, y), em(s + 7.5, d, y - 1.8), 0.1, T.metalBranco); });
  }
}

/** Dois andares azulados com saias de telha e, no meio, a colunata branca em curva com o nome em cima. */
export function erguerMillennium({ obra, prancheta, predio, contorno, noMundo }) {
  erguerPredio(obra, contorno, predio.d, {
    altura: 9.2, parede: T.azulado, terreo: { altura: 3.4, vidro: T.vitrine, coluna: T.branquinho, modulo: 6 }, andares: { tipo: 'faixa', de: 4.6, cada: 4, vidro: T.vidroEscuro, alto: 1.8 },
    saias: [{ y: 3.7, sobe: 1.3, sai: 2.2 }], platibanda: 0.5,
  });
  const curva = Array.from({ length: 11 }, (_, i) => { const angulo = (i / 10) * Math.PI; return noMundo(14896 - Math.cos(angulo) * 19, 41.4 + Math.sin(angulo) * 7); });
  curva.forEach(({ x, y: z }) => obra.cilindro({ x, z, altura: 7.8, raio: 0.42, lados: 10 }, T.branquinho));
  curva.slice(1).forEach((b, i) => {
    const face = medirFace(curva[i], b);
    obra.blocoNaFace(face, [-0.2, face.largura + 0.2], [7.8, 10], [-0.6, 0.6], T.branquinho);
    if (i === 4) prancheta.pregar(MILLENNIUM, medirFace(curva[3], curva[7]), curva[3].distanceTo(curva[7]) / 2, 10.7, 0.9);
  });
}
