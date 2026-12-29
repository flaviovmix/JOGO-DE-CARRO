import { Vector2 } from 'three';
import { criarSorteio } from '../repetir.js';
import { emOrdem, medirFaces } from './obra.js';
import { TINTAS } from './tintas.js';

const LONGE_DEMAIS_PRO_RELEVO = 175; //   m do meio da avenida: dali pra trás a parede é só desenhada
const MENOR_FACE_COM_DETALHE = 3.2; //    m
const MAQUINA_A_CADA = 420; //            m² de telhado por máquina de ar

/**
 * Ergue um prédio comum pela receita dele (receitas.js): paredes, térreo de vitrine, andares, marquise, telhado.
 * Devolve as faces, com `isDaFrente` nas que olham pra avenida: é nelas que vai o letreiro.
 */
export function erguerPredio(obra, contorno, lado, receita) {
  const { altura, parede = TINTAS.branco, tampo = TINTAS.laje } = receita;
  const cantos = emOrdem(contorno);
  const faces = medirFaces(cantos).map((face) => ({ ...face, isDaFrente: olhaPraAvenida(face, lado) }));
  const temRelevo = Math.abs(lado) < LONGE_DEMAIS_PRO_RELEVO;
  faces.forEach((face) => {
    obra.naFace(face, [0, face.largura], [0, altura], 0, parede);
    if (face.largura < MENOR_FACE_COM_DETALHE) return;
    fazerTerreo(obra, face, receita, temRelevo);
    fazerAndares(obra, face, receita, temRelevo);
    fazerRemates(obra, face, receita);
  });
  cobrir(obra, cantos, faces, { ...receita, tampo });
  return faces;
}

/** A avenida corre de oeste pra leste: quem está ao norte dela (lado negativo) olha pro sul. */
export function olhaPraAvenida({ normal }, lado) {
  return normal.y * (lado < 0 ? 1 : -1) > 0.55;
}

function fazerTerreo(obra, face, { terreo }, temRelevo) {
  if (!terreo || (terreo.soNaFrente && !face.isDaFrente)) return;
  const { altura, vidro = TINTAS.vitrine, coluna, modulo = 6, larguraDaColuna = 0.6, salto = 0.35 } = terreo;
  repartir(face.largura, modulo).forEach(([u0, u1]) => {
    obra.naFace(face, [u0 + larguraDaColuna / 2, u1 - larguraDaColuna / 2], [0.15, altura], 0.04, vidro);
    if (coluna && temRelevo) obra.blocoNaFace(face, [Math.max(0, u0 - larguraDaColuna / 2), u0 + larguraDaColuna / 2], [0, altura + 0.1], [0, salto], coluna);
  });
  if (coluna && temRelevo) obra.blocoNaFace(face, [face.largura - larguraDaColuna / 2, face.largura], [0, altura + 0.1], [0, salto], coluna);
}

function fazerAndares(obra, face, { andares, altura }, temRelevo) {
  if (!andares || (andares.soNaFrente && !face.isDaFrente)) return;
  const { de, cada = 3.6, tipo, ate = altura - 0.6 } = andares;
  for (let y = de; y + cada * 0.75 <= ate; y += cada) ANDARES[tipo](obra, face, y, andares, temRelevo);
}

/** Cada jeito de andar: (obra, face, altura do piso, receita do andar, se leva relevo). */
const ANDARES = {
  /** Janela corrida de ponta a ponta, com o peitoril saltado. */
  faixa(obra, face, y, { vidro = TINTAS.vidroEscuro, peitoril, alto = 1.7, margem = 0.8, sobe = 0.9 }, temRelevo) {
    obra.naFace(face, [margem, face.largura - margem], [y + sobe, y + sobe + alto], 0.05, vidro);
    if (peitoril && temRelevo) obra.blocoNaFace(face, [margem * 0.4, face.largura - margem * 0.4], [y + sobe - 0.32, y + sobe], [0, 0.28], peitoril);
  },
  /** Janelas soltas, com moldura. */
  janelas(obra, face, y, { vidro = TINTAS.vidroEscuro, moldura, modulo = 3.6, larga = 1.7, alto = 1.5, sobe = 1.0 }, temRelevo) {
    repartir(face.largura, modulo).forEach(([u0, u1]) => {
      const meio = (u0 + u1) / 2;
      const janela = [meio - larga / 2, meio + larga / 2];
      obra.naFace(face, janela, [y + sobe, y + sobe + alto], 0.05, vidro);
      if (moldura && temRelevo) obra.blocoNaFace(face, [janela[0] - 0.12, janela[1] + 0.12], [y + sobe - 0.16, y + sobe], [0, 0.18], moldura);
    });
  },
  /** Pele de vidro com a laje marcada. */
  pele(obra, face, y, { vidro = TINTAS.vidroAzul, laje, cada = 3.6, margem = 0.25 }, temRelevo) {
    obra.naFace(face, [margem, face.largura - margem], [y + (laje ? 0.5 : 0), y + cada], 0.06, vidro);
    if (laje && temRelevo) obra.blocoNaFace(face, [0, face.largura], [y, y + 0.5], [0, 0.3], laje);
  },
  /** Prédio clássico: vãos altos de vidro verde entre pilastras claras. */
  classico(obra, face, y, { vidro = TINTAS.vidroVerde, pilastra = TINTAS.pedraClara, modulo = 5.4, cada = 3.6 }, temRelevo) {
    repartir(face.largura - 1.6, modulo).forEach(([u0, u1], i) => {
      obra.naFace(face, [u0 + 1.35, u1 + 0.25], [y + 0.45, y + cada - 0.1], 0.05, vidro);
      if (temRelevo && i > 0) obra.blocoNaFace(face, [u0 + 0.45, u0 + 1.15], [y, y + cada], [0, 0.4], pilastra);
    });
  },
  /** Varanda corrida com guarda-corpo de vidro. */
  varandas(obra, face, y, { vidro = TINTAS.vidroEscuro, laje = TINTAS.branco, guarda = TINTAS.vidroVerde, sai = 1.1 }, temRelevo) {
    obra.naFace(face, [0.4, face.largura - 0.4], [y + 0.1, y + 2.5], 0.04, vidro);
    if (!temRelevo) return;
    obra.blocoNaFace(face, [0.2, face.largura - 0.2], [y - 0.22, y], [0, sai], laje);
    obra.naFace(face, [0.2, face.largura - 0.2], [y, y + 1.0], sai, guarda);
  },
};

/** Marquise, saia de telha, faixa de letreiro e cornija: o que passa na frente da parede. */
function fazerRemates(obra, face, { marquise, saias = [], faixaColorida, cornija, colunas, listras, altura }) {
  if (listras) porListras(obra, face, listras);
  if (marquise && (face.isDaFrente || marquise.emTodas)) obra.blocoNaFace(face, [0, face.largura], [marquise.y, marquise.y + marquise.alto], [0, marquise.sai], marquise.tinta);
  saias.forEach((saia) => porSaiaDeTelha(obra, face, saia));
  if (faixaColorida && (face.isDaFrente || faixaColorida.emTodas)) obra.blocoNaFace(face, [0, face.largura], [faixaColorida.y, faixaColorida.y + faixaColorida.alto], [0, 0.22], faixaColorida.tinta);
  if (cornija) obra.blocoNaFace(face, [-0.02, face.largura + 0.02], [altura - cornija.alto, altura + 0.35], [0, cornija.sai], cornija.tinta);
  if (colunas && face.isDaFrente) {
    repartir(face.largura, colunas.modulo).forEach(([u0]) => obra.blocoNaFace(face, [u0, u0 + colunas.larga], [0, colunas.ate], [colunas.sai - colunas.larga, colunas.sai], colunas.tinta));
  }
}

/** Tiras em pé de cima a baixo da parede: o vidro da torre de tijolo, o tijolo do hotel claro. `parte` é quanto da parede elas cobrem. */
function porListras(obra, face, { tinta, quantas, parte, de, ate }) {
  const larga = (face.largura * parte) / quantas;
  repartir(face.largura, face.largura / quantas).forEach(([u0, u1]) => obra.blocoNaFace(face, [(u0 + u1 - larga) / 2, (u0 + u1 + larga) / 2], [de, ate], [0, 0.35], tinta));
}

/** O telhadinho de telha que contorna os centros comerciais da Barra: sai da parede e desce. */
export function porSaiaDeTelha(obra, face, { y, sobe = 1.1, sai = 1.3, tinta = TINTAS.telha }) {
  const em = (u, salto, alto) => { const p = face.em(u, salto); return [p.x, alto, p.y]; };
  const [u0, u1] = [-sai * 0.5, face.largura + sai * 0.5];
  const comprimento = Math.hypot(sobe, sai);
  const normal = [(face.normal.x * sobe) / comprimento, sai / comprimento, (face.normal.y * sobe) / comprimento];
  obra.quadro([em(u1, sai, y), em(u0, sai, y), em(u1, 0, y + sobe), em(u0, 0, y + sobe)], normal, tinta, [[u1, 0], [u0, 0], [u1, comprimento], [u0, comprimento]]);
  obra.blocoNaFace(face, [u0, u1], [y - 0.16, y], [sai - 0.3, sai], TINTAS.branco);
}

function cobrir(obra, cantos, faces, { altura, telhado = 'laje', tampo, parede = TINTAS.branco, inclina = 0.32, platibanda = 0.7, semMaquinas }) {
  if (telhado === 'telha') { cobrirDeTelha(obra, cantos, altura, inclina); return; }
  obra.laje(cantos, altura, tampo);
  if (platibanda > 0) faces.forEach((face) => obra.blocoNaFace(face, [0, face.largura], [altura, altura + platibanda], [-0.25, 0], parede));
  if (!semMaquinas) porMaquinas(obra, cantos, altura);
}

/** Quatro águas sobre o retângulo que cabe no contorno, com um beiral. */
export function cobrirDeTelha(obra, cantos, y, inclina, { beiral = 0.9, tinta = TINTAS.telha } = {}) {
  const { meio, aoLongo, atraves, comprido, largo } = medirRetangulo(cantos);
  const [a, b] = [comprido / 2 + beiral, largo / 2 + beiral];
  const cume = Math.max(0, a - b);
  const alto = y + b * inclina;
  const em = (u, v, h) => { const p = meio.clone().addScaledVector(aoLongo, u).addScaledVector(atraves, v); return [p.x, h, p.y]; };
  const [q1, q2, q3, q4, c1, c2] = [em(-a, -b, y), em(a, -b, y), em(a, b, y), em(-a, b, y), em(-cume, 0, alto), em(cume, 0, alto)];
  [[q1, q2, c1, c2], [q3, q4, c2, c1], [q2, q3, c2, c2], [q4, q1, c1, c1]].forEach((agua) => porAgua(obra, agua, tinta));
  obra.laje([q1, q2, q3, q4].map(([x, , z]) => new Vector2(x, z)), y - 0.05, TINTAS.branco, -1);
}

function porAgua(obra, [a, b, c, d], tinta) {
  const [ab, ac] = [[b[0] - a[0], 0, b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]];
  const largura = Math.hypot(ab[0], ab[2]);
  const normal = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
  const tamanho = Math.hypot(...normal) || 1;
  const praCima = normal[1] < 0 ? -1 : 1;
  const projetar = ([x, , z]) => ((x - a[0]) * ab[0] + (z - a[2]) * ab[2]) / largura;
  const subiu = (p) => Math.hypot(p[0] - a[0] - (ab[0] * projetar(p)) / largura, p[1] - a[1], p[2] - a[2] - (ab[2] * projetar(p)) / largura);
  obra.quadro([a, b, c, d], normal.map((valor) => (valor * praCima) / tamanho), tinta, [a, b, c, d].map((p) => [projetar(p), subiu(p)]));
}

/** O retângulo alinhado com o lado mais comprido do contorno. */
export function medirRetangulo(cantos) {
  const { aoLongo } = medirFaces(cantos).reduce((maior, face) => (face.largura > maior.largura ? face : maior));
  const atraves = new Vector2(-aoLongo.y, aoLongo.x);
  const [us, vs] = [cantos.map((canto) => canto.dot(aoLongo)), cantos.map((canto) => canto.dot(atraves))];
  const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
  const meio = aoLongo.clone().multiplyScalar((u0 + u1) / 2).addScaledVector(atraves, (v0 + v1) / 2);
  return { meio, aoLongo, atraves, comprido: u1 - u0, largo: v1 - v0, rumo: Math.atan2(aoLongo.y, aoLongo.x) };
}

/** As caixas de ar condicionado e a casa de máquinas, que é o que se vê em cima de todo prédio da Barra. */
function porMaquinas(obra, cantos, y) {
  const { meio, aoLongo, atraves, comprido, largo, rumo } = medirRetangulo(cantos);
  if (largo < 9) return;
  const sorteio = criarSorteio(Math.round(meio.x * 3 + meio.y * 7));
  const quantas = Math.min(14, Math.ceil((comprido * largo) / MAQUINA_A_CADA));
  for (let i = 0; i < quantas; i += 1) {
    const lugar = meio.clone().addScaledVector(aoLongo, (sorteio() - 0.5) * comprido * 0.6).addScaledVector(atraves, (sorteio() - 0.5) * largo * 0.6);
    const grande = sorteio() < 0.3 ? 2.1 : 1;
    if (!isDentro(lugar, cantos)) continue;
    obra.caixa({ x: lugar.x, z: lugar.y, y, largura: 2.2 * grande, altura: 1.5 * Math.sqrt(grande), fundura: 1.6 * grande, rumo }, sorteio() < 0.5 ? TINTAS.metalClaro : TINTAS.cinza);
  }
}

export function isDentro(ponto, cantos) {
  let dentro = false;
  for (let i = 0, k = cantos.length - 1; i < cantos.length; k = i, i += 1) {
    const [a, b] = [cantos[i], cantos[k]];
    if ((a.y > ponto.y) !== (b.y > ponto.y) && ponto.x < ((b.x - a.x) * (ponto.y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro;
  }
  return dentro;
}

/** Divide um comprimento em partes iguais de mais ou menos `modulo` metros: [[de, até], ...]. */
export function repartir(comprimento, modulo) {
  const partes = Math.max(1, Math.round(comprimento / modulo));
  return Array.from({ length: partes }, (_, i) => [(comprimento * i) / partes, (comprimento * (i + 1)) / partes]);
}
