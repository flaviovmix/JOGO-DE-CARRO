import { Vector2 } from 'three';
import { criarTinta, iluminar, medirFace } from '../obra.js';
import { TINTAS } from '../tintas.js';
import { erguerPonteDoMetro } from './ponte-do-metro.js';
import { pintarPropaganda } from './propaganda.js';

/** Do metrô ao túnel do Joá: os acessos da estação, os painéis da chegada da Joatinga e a ciclovia que sobe junto com o viaduto. */
const T = { ...TINTAS, corrimao: criarTinta('#d8cfb4', { aspereza: 0.5, metal: 0.1 }), concreto: iluminar(TINTAS.concreto, 0.1) };
const METRO = { texto: 'METRÔ', alto: 1.1, largo: 3.6, fundo: '#17304f', letra: '#ffffff' };
const PAINEIS = [[['#5a2d8a', '#e06ad0'], 'ZONA SUL', 'LOGO ALI'], [['#0f5a6b', '#ffd34d'], 'PRAIA', 'VERÃO O ANO TODO'], [['#7a2230', '#ffb27a'], 'MOTOS', 'NOVAS E USADAS']]
  .map(([cores, titulo, linha]) => ({ texto: `painel ${titulo}`, alto: 5, largo: 12, desenho: pintarPropaganda(cores, titulo, linha), pontos: 240 }));
const LUGAR_DOS_PAINEIS = [[23905, 42], [23985, 40], [23628, 46]]; // m do percurso, m de lado
const ACESSOS = [[22517, 27, 1], [22567, -66, -1]];
export const LETREIROS_DO_FIM = [METRO, ...PAINEIS];

/** A Engenheiro Affonso Canedo e a Ponte Velha, que levam pro Itanhangá: de uma margem à outra, [m do percurso, m de lado]. */
const PONTES_BAIXAS = [{ de: [23181, -77], ate: [23179, -188], larga: 9.5 }, { de: [23277, -69], ate: [23279, -137], larga: 8 }];
const MURETA_DO_CANAL = { de: 23390, ate: 23990, parte: 60, alta: 0.95 };
const CICLOVIA = { de: 24080, ate: 24610, parte: 60, larga: 2.6, folga: 0.5, posteACada: 2.5 };

export const SOLTOS_DO_FIM = [
  { s: 23170, erguer: erguerPonteDoMetro },
  ...ACESSOS.map(([s, d, lado]) => ({ s, erguer: (obra, prancheta, noMundo) => porAcessoDoMetro(obra, prancheta, noMundo(s, d), lado) })),
  ...LUGAR_DOS_PAINEIS.map(([s, d], i) => ({ s, erguer: (obra, prancheta, noMundo) => fincarPainel(obra, prancheta, noMundo(s, d), PAINEIS[i], s) })),
  ...PONTES_BAIXAS.map(({ de, ate, larga }) => ({ s: de[0], erguer: (obra, prancheta, noMundo) => porPonteBaixa(obra, noMundo(...de), noMundo(...ate), larga) })),
  ...repartirEmPartes(MURETA_DO_CANAL).map((s) => ({ s, erguer: (obra, prancheta, noMundo, corte) => estenderMureta(obra, noMundo, corte, s) })),
  ...repartirEmPartes(CICLOVIA).map((s) => ({ s, erguer: (obra, prancheta, noMundo, corte, nivel) => estenderCiclovia(obra, corte, nivel, s) })),
];

/** Ponte de rua sobre o canal: uma laje quase rente à água, um pouco mais alta no meio, com mureta e pilar. */
function porPonteBaixa(obra, a, b, larga) {
  const comprimento = a.distanceTo(b);
  const aoLongo = b.clone().sub(a).divideScalar(comprimento);
  const partes = Math.ceil(comprimento / 7);
  const em = (i, atraves, y) => {
    const f = i / partes;
    return [a.x + (b.x - a.x) * f - aoLongo.y * atraves, y + 0.06 + 1.5 * Math.sin(f * Math.PI), a.y + (b.y - a.y) * f + aoLongo.x * atraves];
  };
  const metade = larga / 2;
  for (let i = 0; i < partes; i += 1) {
    const passo = comprimento / partes;
    obra.quadro([em(i, metade, 0), em(i, -metade, 0), em(i + 1, metade, 0), em(i + 1, -metade, 0)], [0, 1, 0], T.laje, [[larga, i * passo], [0, i * passo], [larga, (i + 1) * passo], [0, (i + 1) * passo]]);
    [-1, 1].forEach((lado) => {
      const cantos = [em(i, metade * lado, -1.4), em(i + 1, metade * lado, -1.4), em(i, metade * lado, 0.9), em(i + 1, metade * lado, 0.9)];
      const normal = [-aoLongo.y * lado, 0, aoLongo.x * lado];
      obra.quadro(cantos, normal, T.concreto, [[0, 0], [passo, 0], [0, 2.3], [passo, 2.3]]);
      obra.barra(em(i, metade * lado, 0.9), em(i + 1, metade * lado, 0.9), 0.3, T.concreto);
    });
    if (i % 3 === 1) { const [x, , z] = em(i + 0.5, 0, 0); obra.caixa({ x, z, y: -1, largura: larga * 0.8, altura: 1.6, fundura: 1, rumo: Math.atan2(aoLongo.x, -aoLongo.y) }, T.concretoEscuro); }
  }
}

function repartirEmPartes({ de, ate, parte }) {
  return Array.from({ length: Math.ceil((ate - de) / parte) }, (_, i) => de + i * parte);
}

/** A beira do Canal da Joatinga, que corre rente à avenida do lado esquerdo. */
function estenderMureta(obra, noMundo, corte, comeco) {
  const fim = Math.min(MURETA_DO_CANAL.ate, comeco + MURETA_DO_CANAL.parte);
  for (let s = comeco; s < fim; s += 6) {
    const [a, b] = [s, Math.min(fim, s + 6)].map((onde) => noMundo(onde, corte.medirBeiras(onde).esquerda - 0.3));
    const face = medirFace(a, b);
    obra.blocoNaFace(face, [0, face.largura], [0, MURETA_DO_CANAL.alta], [-0.14, 0.14], T.concreto);
    obra.naFace(medirFace(b, a), [0, face.largura], [0, MURETA_DO_CANAL.alta], 0.14, T.concreto);
  }
}

/** A escada que desce pra estação: mureta de vidro, cobertura branca e a placa. */
function porAcessoDoMetro(obra, prancheta, { x, y: z }, lado) {
  obra.caixa({ x, z, largura: 11, altura: 0.12, fundura: 4.4 }, T.concretoEscuro);
  [-2.1, 2.1].forEach((fundo) => obra.caixa({ x, z: z + fundo, largura: 11, altura: 1.15, fundura: 0.12 }, T.vidroClaro));
  obra.caixa({ x: x + 1, z, largura: 8, altura: 0.16, fundura: 3.6 }, T.preto);
  [-5, 5].forEach((ao) => [-2.1, 2.1].forEach((fundo) => obra.cilindro({ x: x + ao, z: z + fundo, altura: 3.4, raio: 0.09, lados: 7 }, T.metalBranco)));
  obra.caixa({ x, z, y: 3.4, largura: 12.4, altura: 0.22, fundura: 5.8 }, T.metalBranco);
  const [a, b] = [new Vector2(x - lado * 6, z - lado * 2.9), new Vector2(x + lado * 6, z - lado * 2.9)];
  prancheta.pregar(METRO, medirFace(a, b), 6, 4.2, 0.04);
}

/** Painel grande em dois postes, virado pra quem vem do Recreio. */
function fincarPainel(obra, prancheta, { x, y: z }, painel, semente) {
  const rumo = 0.5 + (semente % 3) * 0.12;
  const [ao, atraves] = [new Vector2(Math.sin(rumo), Math.cos(rumo)), new Vector2(-Math.cos(rumo), Math.sin(rumo))];
  const meio = new Vector2(x, z);
  const [a, b] = [-1, 1].map((ponta) => meio.clone().addScaledVector(ao, (ponta * painel.largo) / 2));
  [a.clone().lerp(b, 0.25), a.clone().lerp(b, 0.75)].forEach((pe) => obra.cilindro({ x: pe.x, z: pe.y, altura: 5.4, raio: 0.24, lados: 8 }, T.metalEscuro));
  obra.caixa({ x, z, y: 5, largura: painel.largo + 0.4, altura: painel.alto + 0.4, fundura: 0.5, rumo: Math.atan2(ao.y, ao.x) }, T.chumbo);
  const face = medirFace(a, b);
  prancheta.pregar(painel, face.normal.dot(atraves) > 0 ? face : medirFace(b, a), painel.largo / 2, 5.2 + painel.alto / 2, 0.28);
}

/** Pendurada do lado de fora do viaduto, na altura da pista: a laje e o corrimão claro de dois canos. */
function estenderCiclovia(obra, corte, nivel, comeco) {
  const { larga, folga, posteACada, parte, ate } = CICLOVIA;
  const fim = Math.min(ate, comeco + parte);
  const em = (s, fora, sobe) => {
    const { direita } = corte.medirBeiras(s);
    const { x, y, z } = corte.regua.posicionar(s, direita + folga + fora);
    return [x, y + sobe - nivel, z];
  };
  for (let s = comeco; s < fim; s += posteACada * 2) {
    const depois = Math.min(fim, s + posteACada * 2);
    const medidas = [[0, s], [larga, s], [0, depois], [larga, depois]];
    obra.quadro([em(s, 0, 0.1), em(s, larga, 0.1), em(depois, 0, 0.1), em(depois, larga, 0.1)], [0, 1, 0], T.concreto, medidas);
    obra.quadro([em(s, larga, -0.4), em(depois, larga, -0.4), em(s, larga, 0.1), em(depois, larga, 0.1)], [0.3, 0, 0.95], T.concreto, medidas);
    [0, larga].forEach((fora) => {
      [0.75, 1.25].forEach((alto) => obra.barra(em(s, fora, alto), em(depois, fora, alto), 0.11, T.corrimao));
      [s, (s + depois) / 2].forEach((onde) => obra.barra(em(onde, fora, 0.1), em(onde, fora, 1.25), 0.12, T.corrimao));
    });
  }
}
