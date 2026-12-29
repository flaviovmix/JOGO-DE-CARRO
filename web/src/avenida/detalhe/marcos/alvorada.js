import { Vector2 } from 'three';
import { criarSorteio, repetir } from '../../repetir.js';
import { criarObra, fazerRetangulo, iluminar, medirFace } from '../obra.js';
import { TINTAS } from '../tintas.js';

/** De noite o terminal é aceso por dentro: telhado, colunas e a torre de lona. */
const T = { ...TINTAS, chapaBranca: iluminar(TINTAS.chapaBranca, 0.4), metalBranco: iluminar(TINTAS.metalBranco, 0.55), metalClaro: iluminar(TINTAS.metalClaro, 0.3), lajeClara: iluminar(TINTAS.lajeClara, 0.4) };

/**
 * O Terminal Alvorada, km 16,58 a 16,92: quatro telhados compridos de chapa clara em colunas curvas, as plataformas
 * embaixo, a torre branca de lona no meio, os abrigos do pátio e os ônibus parados.
 */
const NOME = { texto: 'TERMINAL ALVORADA', alto: 1.8, largo: 20, fundo: '#1257b8', letra: '#ffffff' };
const PLATAFORMAS = ['A', 'B', 'C', 'D'].map((letra) => ({ texto: `PLATAFORMA ${letra}`, alto: 0.7, largo: 6, fundo: '#1257b8', letra: '#ffffff' }));
const BILHETERIA = { texto: 'BILHETERIA', alto: 0.7, largo: 5, fundo: '#e8a008', letra: '#1b1d1f' };
export const LETREIROS_DA_ALVORADA = [NOME, BILHETERIA, ...PLATAFORMAS];

/** Cada telhado: o meio dele em d, a largura, e de onde a onde vai em s. A ponta acompanha o desenho enviesado do mapa. */
const TELHADOS = [
  { d: 89.5, largo: 10.5, de: 16588, ate: 16914 }, { d: 101, largo: 10.5, de: 16592, ate: 16916 }, { d: 113, largo: 11, de: 16600, ate: 16912 }, { d: 125, largo: 11, de: 16612, ate: 16906 },
];
const PISO = 0.95;
const COLUNA_A_CADA = 13;
/** Abrigos simples do pátio de trás, onde param as linhas comuns. */
const ABRIGOS = [{ d: 136, de: 16640, ate: 16880 }, { d: 173, de: 16664, ate: 16850 }];
/** Onde os ônibus ficam parados: d, de, até, quantos por vaga e o rumo (1 vai pra Barra, -1 pro Recreio). */
const FILAS = [
  { d: 95.2, de: 16610, ate: 16900, cheia: 0.5, sentido: 1 }, { d: 107, de: 16615, ate: 16900, cheia: 0.45, sentido: -1 }, { d: 119, de: 16620, ate: 16895, cheia: 0.45, sentido: 1 },
  { d: 142.5, de: 16650, ate: 16870, cheia: 0.55, sentido: -1 }, { d: 158, de: 16680, ate: 16840, cheia: 0.6, sentido: 1 }, { d: 163, de: 16680, ate: 16850, cheia: 0.5, sentido: 1 }, { d: 197, de: 16700, ate: 16830, cheia: 0.7, sentido: 1 },
  { d: 202, de: 16700, ate: 16830, cheia: 0.6, sentido: 1 }, { d: 227, de: 16720, ate: 16805, cheia: 0.7, sentido: 1 }, { d: 58, de: 16590, ate: 16660, cheia: 0.8, sentido: 1 }, { d: 66, de: 16595, ate: 16665, cheia: 0.7, sentido: 1 },
  { d: 51, de: 16702, ate: 16784, cheia: 0.65, sentido: 1 }, { d: 59, de: 16700, ate: 16788, cheia: 0.75, sentido: 1 }, { d: 67, de: 16700, ate: 16788, cheia: 0.6, sentido: 1 },
  { d: 58, de: 16825, ate: 16880, cheia: 0.8, sentido: 1 }, { d: 66, de: 16820, ate: 16880, cheia: 0.7, sentido: 1 },
];
const VAGA_DO_ONIBUS = 14.5;

export function erguerAlvorada(obra, prancheta, noMundo) {
  TELHADOS.forEach((telhado, i) => erguerTelhado(obra, prancheta, noMundo, telhado, i));
  ABRIGOS.forEach((abrigo) => erguerAbrigo(obra, noMundo, abrigo));
  erguerTorre(obra, noMundo);
  [[16584, 95], [16921, 100]].forEach(([s, d]) => porBilheteria(obra, prancheta, noMundo(s, d)));
}

/** Chapa em arco baixo sobre braços curvos, plataforma elevada, painel de fundo e o nome na ponta. */
function erguerTelhado(obra, prancheta, noMundo, { d, largo, de, ate }, numero) {
  const partes = Math.round((ate - de) / COLUNA_A_CADA);
  const perfil = Array.from({ length: 7 }, (_, k) => { const f = k / 6; return [(f - 0.5) * largo, 6.1 + Math.sin(f * Math.PI) * 1.0]; });
  const fileiras = Array.from({ length: partes + 1 }, (_, i) => perfil.map(([v, y]) => { const { x, y: z } = noMundo(de + ((ate - de) * i) / partes, d + v); return [x, y, z]; }));
  obra.casca(fileiras, T.chapaBranca, { isDosDoisLados: true });
  [-1, 1].forEach((lado) => fileiras.slice(1).forEach((fileira, i) => { const k = lado < 0 ? 0 : 6; obra.barra(fileiras[i][k], fileira[k], 0.3, T.metalClaro); }));
  const comeco = noMundo(de, d);
  const fim = noMundo(ate, d);
  const meio = comeco.clone().lerp(fim, 0.5);
  const rumo = Math.atan2(fim.y - comeco.y, fim.x - comeco.x);
  obra.prisma(fazerRetangulo(meio.x, meio.y, ate - de - 6, 4.2, rumo), 0, PISO, T.concreto, { tampo: T.lajeClara });
  for (let i = 0; i <= partes; i += 1) {
    const s = de + ((ate - de) * i) / partes;
    const pe = noMundo(s, d);
    obra.cilindro({ x: pe.x, z: pe.y, altura: 5.2, raio: 0.2, lados: 8 }, T.metalClaro);
    [-1, 1].forEach((lado) => {
      const [dobra, ponta] = [noMundo(s, d + lado * largo * 0.24), noMundo(s, d + lado * largo * 0.48)];
      obra.barra([pe.x, 4.7, pe.y], [dobra.x, 6.0, dobra.y], 0.2, T.metalClaro);
      obra.barra([dobra.x, 6.0, dobra.y], [ponta.x, 6.1, ponta.y], 0.16, T.metalClaro);
    });
  }
  // Painéis de veneziana entre as colunas, nos vãos pares, e bancos nos ímpares.
  for (let i = 0; i < partes; i += 1) {
    const [a, b] = [noMundo(de + ((ate - de) * (i + 0.12)) / partes, d), noMundo(de + ((ate - de) * (i + 0.88)) / partes, d)];
    if (i % 2 === 0) obra.barra([a.x, PISO + 1.9, a.y], [b.x, PISO + 1.9, b.y], 0.1, T.metalClaro);
    else obra.quadro([[a.x, PISO + 0.3, a.y], [b.x, PISO + 0.3, b.y], [a.x, PISO + 2.4, a.y], [b.x, PISO + 2.4, b.y]], [0, 0, 1], T.brise, [[0, 0], [9, 0], [0, 2.1], [9, 2.1]]);
  }
  const frente = medirFace(noMundo(de + 60, d - largo / 2), noMundo(de + 30, d - largo / 2));
  const praAvenida = frente.normal.y < 0 ? frente : medirFace(frente.b, frente.a);
  prancheta.pregar(PLATAFORMAS[numero], praAvenida, 15, 6.7, 0.25);
  if (numero === 0) prancheta.pregar(NOME, praAvenida, -28, 7.6, 0.3);
}

function erguerAbrigo(obra, noMundo, { d, de, ate }) {
  const partes = Math.round((ate - de) / 10);
  for (let i = 0; i < partes; i += 1) {
    const [a, b] = [noMundo(de + i * 10 + 0.6, d), noMundo(de + i * 10 + 9.4, d)];
    const meio = a.clone().lerp(b, 0.5);
    const rumo = Math.atan2(b.y - a.y, b.x - a.x);
    obra.prisma(fazerRetangulo(meio.x, meio.y, 9.2, 3.2, rumo), 3.0, 3.18, T.chapaBranca, { tampo: T.chapaBranca, fundo: T.metalBranco });
    [a, b].forEach(({ x, y: z }) => obra.cilindro({ x, z, altura: 3, raio: 0.09, lados: 7 }, T.metalClaro));
    obra.prisma(fazerRetangulo(meio.x, meio.y, 5, 0.4, rumo), 0.42, 0.5, T.metalClaro);
  }
}

/** A torre do meio: uma pirâmide de lona branca em losango, com mastro. */
function erguerTorre(obra, noMundo) {
  const topo = noMundo(16801, 92);
  const beiras = [[16801, 62], [16811, 84], [16808, 110], [16801, 127], [16794, 110], [16791, 84]].map(([s, d]) => noMundo(s, d));
  const fileiras = Array.from({ length: 8 }, (_, i) => {
    const f = i / 7;
    return [...beiras, beiras[0]].map((beira) => { const p = beira.clone().lerp(topo, f ** 0.62); return [p.x, 7.4 + 15.5 * f ** 1.5, p.y]; });
  });
  obra.cascaLisa(fileiras, T.metalBranco);
  obra.cilindro({ x: topo.x, z: topo.y, altura: 29, raio: 0.32, raioEmCima: 0.1, lados: 8 }, T.metalClaro);
  beiras.forEach((beira) => obra.cilindro({ x: beira.x, z: beira.y, altura: 7.4, raio: 0.2, lados: 8 }, T.metalClaro));
}

function porBilheteria(obra, prancheta, { x, y: z }) {
  obra.caixa({ x, z, largura: 4.2, altura: 3.2, fundura: 9 }, T.gelo);
  obra.caixa({ x, z, y: 3.2, largura: 6, altura: 0.25, fundura: 11 }, T.metalBranco);
  const face = medirFace(new Vector2(x + 2.1, z - 4.5), new Vector2(x - 2.1, z - 4.5));
  prancheta.pregar({ ...BILHETERIA, largo: 5 }, face.normal.y < 0 ? face : medirFace(face.b, face.a), 2.1, 2.6, 0.06);
}

/** Os ônibus parados, em três pinturas. Uma malha por pintura. */
export function criarOnibusParados(nivel, material, corte) {
  const modelos = [[T.azul, T.branquinho], [T.amarelo, T.branquinho], [T.verde, T.branquinho]].map(([faixa, corpo]) => [[fazerOnibus(corpo, faixa), material]]);

  return function montar({ de, ate, origem }) {
    const sorteio = criarSorteio(de + 77);
    const lugares = FILAS.flatMap((fila) => {
      const naFila = [];
      for (let s = fila.de; s + VAGA_DO_ONIBUS <= fila.ate; s += VAGA_DO_ONIBUS) {
        const isAqui = s >= de * corte.regua.passo && s < ate * corte.regua.passo;
        const [entra, modelo, torto] = [sorteio(), sorteio(), sorteio()];
        if (!isAqui || entra > fila.cheia) continue;
        const { x, z, rumo } = corte.regua.posicionar(s + VAGA_DO_ONIBUS / 2 + torto * 1.6, fila.d);
        naFila.push({ x: x - origem.x, y: nivel - origem.y, z: z - origem.z, giro: -(rumo + (fila.sentido < 0 ? Math.PI : 0)), modelo: Math.floor(modelo * modelos.length) });
      }
      return naFila;
    });
    return modelos.flatMap((pecas, i) => repetir(pecas, lugares.filter(({ modelo }) => modelo === i), { fazSombra: true }));
  };
}

/** Ônibus comum de 12 metros, de frente pra -z. */
function fazerOnibus(corpo, faixa) {
  const obra = criarObra({ x: 0, y: 0, z: 0 }, 0);
  const caixa = (dados, tinta) => obra.caixa({ x: 0, z: 0, ...dados }, tinta);
  caixa({ y: 0.42, largura: 2.5, altura: 0.95, fundura: 12 }, faixa);
  caixa({ y: 1.37, largura: 2.42, altura: 0.98, fundura: 11.8 }, T.vidroEscuro);
  caixa({ y: 2.35, largura: 2.5, altura: 0.62, fundura: 12 }, corpo);
  caixa({ y: 2.97, z: 1, largura: 1.7, altura: 0.26, fundura: 3.4 }, T.metalClaro);
  [-5.2, -1.6, 2.2, 5.6].forEach((z) => caixa({ z, y: 1.37, largura: 2.52, altura: 0.98, fundura: 0.4 }, corpo));
  caixa({ y: 2.42, z: -6.02, largura: 1.7, altura: 0.34, fundura: 0.06 }, T.luzAmarela);
  [-0.95, 0.95].forEach((x) => { caixa({ x, y: 0.72, z: -6.02, largura: 0.34, altura: 0.2, fundura: 0.06 }, T.metalClaro); caixa({ x, y: 0.85, z: 6.02, largura: 0.22, altura: 0.4, fundura: 0.06 }, T.vermelho); });
  [-3.6, 3.4].forEach((z) => [-1.12, 1.12].forEach((x) => caixa({ x, z, largura: 0.3, altura: 0.92, fundura: 0.92 }, T.preto)));
  return obra.montagem.terminar();
}
