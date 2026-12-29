import { Vector2 } from 'three';
import { erguerPredio, repartir } from '../fachadas.js';
import { criarTinta, iluminar, medirFace } from '../obra.js';
import { TINTAS } from '../tintas.js';

/** O supermercado Guanabara (km 19,63) e o Città (21,2 a 21,5), do jeito que se vê da avenida. */
export const GUANABARA = 'falta-19627';
const T = { ...TINTAS, branquinho: iluminar(TINTAS.branquinho, 0.32), azulClaro: iluminar(criarTinta('#79b6d6'), 0.3), amarelo: iluminar(TINTAS.amarelo, 0.4), moldura: criarTinta('#6f5a4c'), pedraDoCitta: criarTinta('#a5947f') };
const solto = (texto, alto, largo, letra) => ({ texto, alto, largo, letra });
const [GUANABARA_GRANDE, SUPERMERCADOS, CITTA] = [solto('GUANABARA', 3.2, 25, '#c8281e'), solto('SUPERMERCADOS', 1.3, 13, '#1d3f73'), solto('CITTÀ', 2.6, 11, '#f1efe8')];
export const LETREIROS_DO_CITTA_E_GUANABARA = [GUANABARA_GRANDE, SUPERMERCADOS, CITTA];

const PORTAL = { meio: 21322, d: -68, largura: 25, altura: 17 };

export function erguerGuanabara({ obra, prancheta, predio, contorno, noMundo }) {
  erguerPredio(obra, contorno, predio.d, { altura: 10.6, parede: T.branquinho, terreo: { altura: 4.2, vidro: T.vitrine, coluna: T.gelo, modulo: 8, soNaFrente: true }, marquise: { y: 4.4, alto: 0.6, sai: 2.6, tinta: T.metalBranco } });
  const frente = medirFace(noMundo(19570, 36), noMundo(19693, 34.5));
  for (let y = 9; y < 12; y += 0.8) obra.blocoNaFace(frente, [0, frente.largura], [y, y + 0.45], [0, 0.16], T.azulClaro);
  porCunhaAmarela(obra, frente);
  prancheta.pregar(GUANABARA_GRANDE, frente, 62, 7.6, 1.0);
  prancheta.pregar(SUPERMERCADOS, frente, 61, 11, 1.0);
}

/** A cunha amarela que passa do telhado e desce até a marquise. */
function porCunhaAmarela(obra, frente) {
  const em = (u, y) => { const p = frente.em(u, 0.85); return [p.x, y, p.y]; };
  const normal = [frente.normal.x, 0, frente.normal.y];
  obra.quadro([em(68, 4.6), em(68, 4.6), em(82, 14.2), em(46, 14.2)], normal, T.amarelo, [[0, 0], [1, 0], [0, 1], [1, 1]]);
  [[68, 4.6, 82, 14.2], [68, 4.6, 46, 14.2], [46, 14.2, 82, 14.2]].forEach(([u0, y0, u1, y1]) => obra.barra(em(u0, y0), em(u1, y1), 0.3, T.amarelo));
}

/** Os prédios em volta do Città: dois andares de galeria com colunas, cor de pedra. */
export function erguerParteDoCitta({ obra, predio, contorno }) {
  erguerPredio(obra, contorno, predio.d, {
    altura: 11, parede: T.pedraDoCitta, terreo: { altura: 3.8, vidro: T.vitrine, coluna: T.concreto, modulo: 6.5, larguraDaColuna: 0.7, salto: 0.6 }, andares: { tipo: 'varandas', de: 4.6, cada: 3.4, laje: T.gelo, guarda: T.moldura, sai: 1.4 },
    cornija: { alto: 0.6, sai: 1.2, tinta: T.moldura },
  });
}

/** O portal da frente: moldura marrom, treliça branca de triângulos e o nome embaixo. */
export function porPortalDoCitta(obra, prancheta, noMundo) {
  const { meio, d, largura, altura } = PORTAL;
  const face = medirFace(noMundo(meio + largura / 2, d), noMundo(meio - largura / 2, d));
  obra.blocoNaFace(face, [0, 3.2], [0, altura], [-3, 0.6], T.moldura);
  obra.blocoNaFace(face, [face.largura - 3.2, face.largura], [0, altura], [-3, 0.6], T.moldura);
  obra.blocoNaFace(face, [0, face.largura], [altura, altura + 2.2], [-3, 0.6], T.moldura);
  obra.blocoNaFace(face, [3.2, face.largura - 3.2], [4.6, altura], [-2.4, -0.2], T.creme);
  obra.blocoNaFace(face, [8, face.largura - 8], [altura, altura + 5], [-3, -1], T.pedraDoCitta);
  trancar(obra, face, [8.2, face.largura - 8.2], [8.6, altura - 0.6]);
  prancheta.pregar(CITTA, face, face.largura / 2, 6.6, 0.2);
}

function trancar(obra, face, [u0, u1], [y0, y1]) {
  const lado = 2;
  const em = (u, y) => { const p = face.em(u, 0.1); return [p.x, y, p.y]; };
  obra.naFace(face, [u0, u1], [y0, y1], -0.15, T.moldura);
  for (let y = y0; y + lado <= y1 + 0.1; y += lado) {
    repartir(u1 - u0, lado).forEach(([a, b]) => {
      const [ua, ub, meio] = [u0 + a, u0 + b, u0 + (a + b) / 2];
      obra.barra(em(ua, y), em(ub, y), 0.12, T.branquinho);
      obra.barra(em(ua, y), em(meio, y + lado), 0.12, T.branquinho);
      obra.barra(em(meio, y + lado), em(ub, y), 0.12, T.branquinho);
    });
  }
}

/** Letras altas recortadas em cima de um muro baixo, viradas pra avenida (quem passa por trás vê o avesso, como na rua). */
export function porLetrasNoGramado(obra, prancheta, { x, y: z }, letreiro, base) {
  const metade = letreiro.largo / 2;
  obra.caixa({ x, z, largura: letreiro.largo + 1, altura: 0.7, fundura: 0.9 }, base);
  prancheta.pregar(letreiro, medirFace(new Vector2(x + metade, z), new Vector2(x - metade, z)), metade, 0.75 + letreiro.alto / 2, 0.12);
}
