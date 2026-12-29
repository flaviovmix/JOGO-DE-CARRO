import { BufferAttribute, BufferGeometry } from 'three';
import { EIXO_DA_FRENTE, EIXO_DE_TRAS, PONTA_DA_FRENTE, PONTA_DE_TRAS, RAIO_DO_PARALAMA } from './medidas.js';

/**
 * As cavernas do carro, como num casco de barco: em cada `z`, a altura do teto (ou do capô) no meio,
 * a altura e a largura do ombro, a largura do teto e o quanto ele cai até a beira.
 */
const CAVERNAS = [
  { z: -2.08, teto: 0.66, ombro: 0.6, largura: 0.72, larguraDoTeto: 0.46, queda: 0.02 },
  { z: -1.96, teto: 0.72, ombro: 0.64, largura: 0.78, larguraDoTeto: 0.52, queda: 0.022 },
  { z: -1.7, teto: 0.8, ombro: 0.73, largura: 0.845, larguraDoTeto: 0.58, queda: 0.03 },
  { z: -1.35, teto: 0.87, ombro: 0.79, largura: 0.88, larguraDoTeto: 0.62, queda: 0.035 },
  { z: -1.0, teto: 0.925, ombro: 0.825, largura: 0.88, larguraDoTeto: 0.65, queda: 0.04 },
  { z: -0.78, teto: 0.965, ombro: 0.845, largura: 0.875, larguraDoTeto: 0.67, queda: 0.045 },
  { z: -0.4, teto: 1.165, ombro: 0.865, largura: 0.872, larguraDoTeto: 0.63, queda: 0.06 },
  { z: -0.05, teto: 1.325, ombro: 0.88, largura: 0.874, larguraDoTeto: 0.585, queda: 0.06 },
  { z: 0.2, teto: 1.39, ombro: 0.888, largura: 0.878, larguraDoTeto: 0.57, queda: 0.055 },
  { z: 0.6, teto: 1.415, ombro: 0.9, largura: 0.886, larguraDoTeto: 0.565, queda: 0.055 },
  { z: 1.1, teto: 1.39, ombro: 0.918, largura: 0.9, larguraDoTeto: 0.555, queda: 0.055 },
  { z: 1.45, teto: 1.34, ombro: 0.928, largura: 0.898, larguraDoTeto: 0.545, queda: 0.055 },
  { z: 1.62, teto: 1.265, ombro: 0.93, largura: 0.888, larguraDoTeto: 0.545, queda: 0.05 },
  { z: 1.82, teto: 1.09, ombro: 0.925, largura: 0.865, larguraDoTeto: 0.57, queda: 0.035 },
  { z: 1.94, teto: 0.965, ombro: 0.9, largura: 0.84, larguraDoTeto: 0.6, queda: 0.02 },
  { z: 2.02, teto: 0.93, ombro: 0.87, largura: 0.82, larguraDoTeto: 0.6, queda: 0.02 },
];
const MEIO_DA_PONTA = { frente: 0.44, tras: 0.56 };
const COMPRIMENTO_DA_PONTA = { frente: 0.42, tras: 0.2 };
const POR_TRECHO = 6;

/** A lataria inteira numa malha só. Janela, farol e friso não são peças: quem desenha é a pintura. */
export function criarCarroceria() {
  const estacoes = marcarEstacoes();
  const secoes = estacoes.map(criarSecao);
  const porSecao = secoes[0].length;
  const posicoes = secoes.flat(2);
  const indices = [];
  for (let i = 1; i < secoes.length; i += 1) {
    for (let k = 1; k < porSecao; k += 1) {
      const [a, b] = [(i - 1) * porSecao + k - 1, i * porSecao + k - 1];
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometria = new BufferGeometry();
  geometria.setAttribute('position', new BufferAttribute(new Float32Array(posicoes), 3));
  geometria.setIndex(indices);
  geometria.computeVertexNormals();
  return geometria;
}

/** Mais fatias nas pontas, onde a lataria dobra de uma vez. */
function marcarEstacoes() {
  const miolo = Array.from({ length: 118 }, (_, i) => PONTA_DA_FRENTE + 0.42 + (i / 117) * (PONTA_DE_TRAS - 0.2 - PONTA_DA_FRENTE - 0.42));
  const dobrar = (i, total) => Math.sin(((i / total) * Math.PI) / 2);
  const frente = Array.from({ length: 34 }, (_, i) => PONTA_DA_FRENTE + 0.42 * (1 - dobrar(34 - i, 34)));
  const tras = Array.from({ length: 26 }, (_, i) => PONTA_DE_TRAS - 0.2 * (1 - dobrar(i + 1, 26)));
  return [...frente, ...miolo, ...tras];
}

/** Uma fatia completa: do pé da porta esquerda, por cima do teto, até o pé da direita. */
function criarSecao(z) {
  const caverna = misturarCavernas(z);
  const { fecha, meio } = medirFechamento(z);
  const metade = suavizarContorno(desenharContorno(caverna)).map(([x, y]) => {
    const alargado = x + medirParalama(z, y) * Math.min(1, x / 0.6);
    return [alargado * fecha, meio + (y - meio) * fecha, z];
  });
  const esquerda = metade.map(([x, y, fundo]) => [-x, y, fundo]);
  return [...esquerda, ...metade.slice(0, -1).reverse()];
}

/** Meia fatia, de baixo pra cima: saia, porta, ombro, vidro, beira do teto e o meio. */
function desenharContorno({ teto, ombro, largura, larguraDoTeto, queda }) {
  return [
    [0, 0.2],
    [largura * 0.7, 0.18],
    [largura - 0.06, 0.175],
    [largura - 0.012, 0.23],
    [largura + 0.012, 0.42],
    [largura + 0.02, 0.6],
    [largura + 0.006, ombro - 0.07],
    [largura - 0.02, ombro],
    [largura - 0.075, ombro + 0.028],
    [misturar(largura - 0.075, larguraDoTeto, 0.5), misturar(ombro + 0.028, teto - queda, 0.52)],
    [larguraDoTeto + 0.02, teto - queda - 0.012],
    [larguraDoTeto - 0.09, teto - queda * 0.42],
    [larguraDoTeto * 0.45, teto - queda * 0.08],
    [0, teto],
  ];
}

/** Passa uma curva suave pelos pontos do contorno. */
function suavizarContorno(pontos) {
  const liso = [];
  for (let i = 0; i < pontos.length - 1; i += 1) {
    const quatro = [pontos[Math.max(0, i - 1)], pontos[i], pontos[i + 1], pontos[Math.min(pontos.length - 1, i + 2)]];
    for (let k = 0; k < POR_TRECHO; k += 1) liso.push([0, 1].map((eixo) => curvar(quatro.map((ponto) => ponto[eixo]), k / POR_TRECHO)));
  }
  return [...liso, pontos.at(-1)];
}

/** Nas pontas a fatia encolhe em volta de um miolo: a frente e a traseira ficam quase planas, com a quina redonda. */
function medirFechamento(z) {
  const naFrente = (PONTA_DA_FRENTE + COMPRIMENTO_DA_PONTA.frente - z) / COMPRIMENTO_DA_PONTA.frente;
  const atras = (z - PONTA_DE_TRAS + COMPRIMENTO_DA_PONTA.tras) / COMPRIMENTO_DA_PONTA.tras;
  const fechar = (t, quina) => Math.max(0, 1 - Math.min(1, Math.max(0, t)) ** quina) ** (1 / quina);
  if (naFrente > 0) return { fecha: fechar(naFrente, 3.6), meio: MEIO_DA_PONTA.frente };
  if (atras > 0) return { fecha: fechar(atras, 4.2), meio: MEIO_DA_PONTA.tras };
  return { fecha: 1, meio: 0 };
}

/** O para-lama salta pra fora em volta da roda. */
function medirParalama(z, y) {
  return [EIXO_DA_FRENTE, EIXO_DE_TRAS].reduce((soma, eixo) => {
    const longe = Math.hypot(z - eixo, y - 0.335) - RAIO_DO_PARALAMA;
    return soma + 0.05 * Math.exp(-((longe / (longe < 0 ? 0.4 : 0.13)) ** 2));
  }, 0);
}

function misturarCavernas(z) {
  const ultima = CAVERNAS.length - 2;
  const i = Math.max(0, Math.min(ultima, CAVERNAS.findIndex((caverna) => caverna.z > z) - 1));
  const quatro = [CAVERNAS[Math.max(0, i - 1)], CAVERNAS[i], CAVERNAS[i + 1], CAVERNAS[Math.min(CAVERNAS.length - 1, i + 2)]];
  const t = Math.max(0, Math.min(1, (z - quatro[1].z) / (quatro[2].z - quatro[1].z)));
  const campos = ['teto', 'ombro', 'largura', 'larguraDoTeto', 'queda'];
  return Object.fromEntries(campos.map((campo) => [campo, curvarNoPasso(quatro.map((caverna) => [caverna.z, caverna[campo]]), t)]));
}

/** Curva de Hermite com as inclinações medidas em metros: as cavernas não têm o mesmo espaço entre elas. */
function curvarNoPasso([[z0, a], [z1, b], [z2, c], [z3, d]], t) {
  const passo = z2 - z1;
  const saida = z2 === z0 ? 0 : ((c - a) / (z2 - z0)) * passo;
  const chegada = z3 === z1 ? 0 : ((d - b) / (z3 - z1)) * passo;
  const [t2, t3] = [t * t, t ** 3];
  return (2 * t3 - 3 * t2 + 1) * b + (t3 - 2 * t2 + t) * saida + (3 * t2 - 2 * t3) * c + (t3 - t2) * chegada;
}

function curvar([a, b, c, d], t) {
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
}

function misturar(a, b, f) {
  return a + (b - a) * f;
}
