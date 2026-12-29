import { Vector2 } from 'three';
import { medirRetangulo, repartir } from '../fachadas.js';
import { fazerRetangulo, medirFace } from '../obra.js';
import { TINTAS as T } from '../tintas.js';
import { PAINEIS } from './barrashopping.js';

const QUATRO_DOIS_ZERO_ZERO = { texto: '4200', alto: 1.5, largo: 4.4, fundo: '#4a3f38', letra: '#f1ede4' };
const NO_PORTICO = { texto: 'CENTRO EMPRESARIAL BARRASHOPPING', alto: 0.7, largo: 15, letra: '#4b3a26' };
const PLACAS_DE_RUA = [
  ['estacionamento', 17440, -64, ['Shopping', 'Estacionamento →'], '#5c3a1e'], ['alvorada', 16330, 30, ['Terminal Alvorada', 'Av. Ayrton Senna →'], '#0b6b3c'], ['linha amarela', 16395, -52, ['Linha Amarela', 'Aeroporto ↗'], '#0b6b3c'],
  ['cidade das artes', 16905, -52, ['Cidade das Artes', 'Entrada ←'], '#5c3a1e'], ['luís carlos prestes', 17800, -66, ['Av. Luís Carlos', 'Prestes →'], '#0b6b3c'], ['village', 18160, -64, ['Village Mall', '← Estacionamento'], '#5c3a1e'],
].map(([texto, s, d, linhas, fundo]) => ({ s, d, letreiro: { texto, alto: 1.7, largo: 3.6, desenho: pintarPlaca(linhas, fundo), pontos: 220 } }));
const ORELHAO = { texto: 'BANCA', alto: 0.5, largo: 2.2, fundo: '#1f5a3c', letra: '#ffffff' };
export const LETREIROS_DOS_DETALHES = [QUATRO_DOIS_ZERO_ZERO, NO_PORTICO, ORELHAO, ...PLACAS_DE_RUA.map(({ letreiro }) => letreiro)];

/** Os enfeites que a receita pede pra um prédio: arco na entrada, toldos, mural, cobertura recuada, muro na frente. */
export function enfeitar(obra, faces, contorno, receita) {
  const daFrente = faces.filter(({ isDaFrente }) => isDaFrente).sort((a, b) => b.largura - a.largura);
  if (receita.arco && daFrente[0]) porArco(obra, daFrente[0], receita.altura);
  if (receita.toldosEmArco) daFrente.forEach((face) => porToldos(obra, face));
  if (receita.mural) daFrente.forEach((face) => pintarMural(obra, face));
  if (receita.cobertura) porCoberturaRecuada(obra, contorno, receita);
  if (receita.muroNaFrente && daFrente[0]) porMuro(obra, daFrente[0]);
  if (receita.frontao && daFrente[0]) porFrontao(obra, daFrente[0], receita);
}

/** O bico no meio da frente, com a moldura colorida que desce até a porta (Blue Atlantic Center). */
function porFrontao(obra, face, { altura, frontao }) {
  const [meio, metade] = [face.largura / 2, Math.min(5.4, face.largura * 0.24)];
  const em = (u, y, salto = 0.75) => { const p = face.em(meio + u, salto); return [p.x, y, p.y]; };
  const normal = [face.normal.x, 0, face.normal.y];
  obra.quadro([em(metade, altura), em(-metade, altura), em(0, altura + 2.4), em(0, altura + 2.4)], normal, frontao.dentro, [[0, 0], [8, 0], [4, 2], [4, 2]]);
  [[metade, 4.8, metade, altura], [-metade, 4.8, -metade, altura], [metade, altura, 0, altura + 2.4], [-metade, altura, 0, altura + 2.4]].forEach(([u0, y0, u1, y1]) => obra.barra(em(u0, y0), em(u1, y1), 0.45, frontao.tinta));
}

/** O frontão redondo do Barra Plaza: um arco branco que passa do telhado. */
function porArco(obra, face, altura) {
  const [meio, raio] = [face.largura / 2, Math.min(5.2, face.largura * 0.3)];
  for (let i = 0; i < 16; i += 1) {
    const [a, b] = [i, i + 1].map((k) => (k / 16) * Math.PI);
    const canto = (angulo, r) => { const p = face.em(meio - Math.cos(angulo) * r, 0.5); return [p.x, altura - 1.2 + Math.sin(angulo) * r, p.y]; };
    obra.quadro([canto(b, raio - 0.7), canto(a, raio - 0.7), canto(b, raio), canto(a, raio)], [face.normal.x, 0, face.normal.y], T.branquinho, [[0, 0], [1, 0], [0, 1], [1, 1]]);
    obra.barra(canto(a, raio), canto(b, raio), 0.35, T.branco);
    const pe = (angulo) => { const p = face.em(meio - Math.cos(angulo) * (raio - 0.7), 0.42); return [p.x, altura - 1.2, p.y]; };
    obra.quadro([pe(b), pe(a), canto(b, raio - 0.7), canto(a, raio - 0.7)], [face.normal.x, 0, face.normal.y], T.vidroEscuro, [[0, 0], [1, 0], [0, 2], [1, 2]]);
  }
}

/** Toldos em meia lua do Bayside: vermelho, amarelo e azul, um por vão. */
function porToldos(obra, face) {
  const tintas = [T.vermelho, T.amarelo, T.azul];
  repartir(face.largura, 4.6).forEach(([u0, u1], i) => {
    const [meio, raio] = [(u0 + u1) / 2, (u1 - u0) * 0.44];
    const fileiras = [0, 1].map((ponta) => Array.from({ length: 9 }, (_, k) => {
      const angulo = (k / 8) * Math.PI;
      const p = face.em(meio + Math.cos(angulo) * raio, 0.1 + ponta * 1.7);
      return [p.x, 7.0 + Math.sin(angulo) * raio * 0.72, p.y];
    }));
    obra.casca(fileiras, tintas[i % 3], { isDosDoisLados: true });
  });
}

function pintarMural(obra, face) {
  const tintas = [T.azul, T.verdeAgua, T.bege, T.verde];
  repartir(face.largura, 3.4).forEach(([u0, u1], i) => obra.naFace(face, [u0 + 0.1, u1 - 0.1], [0.4, 2.6], 0.05, tintas[i % 4]));
}

/** O andar de vidro recuado em cima dos Blocos. */
function porCoberturaRecuada(obra, contorno, { altura, cobertura }) {
  const { meio, comprido, largo, rumo } = medirRetangulo(contorno);
  const forma = (sobra) => fazerRetangulo(meio.x, meio.y, comprido - cobertura.recuo * 2 + sobra, largo - cobertura.recuo * 2 + sobra, rumo);
  obra.prisma(forma(0), altura, altura + cobertura.altura, cobertura.vidro, { tampo: null });
  obra.prisma(forma(1.6), altura + cobertura.altura, altura + cobertura.altura + 0.5, cobertura.tinta, { fundo: cobertura.tinta });
}

/** O muro branco comprido do Barra Garden, com cerca viva embaixo. */
function porMuro(obra, face) {
  obra.blocoNaFace(face, [1, face.largura - 1], [0, 5.2], [5.6, 6.0], T.branquinho);
  obra.blocoNaFace(face, [1, face.largura - 1], [0, 1.1], [6.0, 7.0], T.cercaViva);
}

/** O que fica solto, cada coisa no metro dela do percurso. */
export const SOLTOS = [
  { s: 18103, erguer: porPorticoDo4200 }, { s: 16183, erguer: porPainelDeLed }, { s: 16160, erguer: porSombrites }, { s: 18070, erguer: porCercaVivaDo4200 }, { s: 17250, erguer: porCarrinhosEBandeiras }, { s: 17128, erguer: porArmacaoDePropaganda }, { s: 19052, erguer: porTorreDoRelogio }, { s: 15838, erguer: porTotemDeLanche }, { s: 17866, erguer: porBanca },
  { s: 16195, erguer: porPortaoDoBosque }, ...PLACAS_DE_RUA.map((placa) => ({ s: placa.s, erguer: (obra, prancheta, noMundo) => fincarPlaca(obra, prancheta, noMundo, placa) })),
];

/** O pórtico branco de colunas na entrada do Centro Empresarial, e o número na mureta. */
function porPorticoDo4200(obra, prancheta, noMundo) {
  const em = (s, d) => noMundo(s, d);
  const meio = em(18106, -73.5);
  [-8.4, -4.6, 4.6, 8.4].forEach((lado) => obra.caixa({ x: meio.x + lado, z: meio.y, largura: 1.1, altura: 5.4, fundura: 1.1 }, T.pedraClara));
  obra.caixa({ x: meio.x, z: meio.y, y: 5.4, largura: 19.4, altura: 1.3, fundura: 1.6 }, T.pedraClara);
  obra.caixa({ x: meio.x, z: meio.y, y: 6.7, largura: 20.4, altura: 0.35, fundura: 2.2 }, T.branquinho);
  const face = medirFace(new Vector2(meio.x + 9.7, meio.y + 0.8), new Vector2(meio.x - 9.7, meio.y + 0.8));
  prancheta.pregar(NO_PORTICO, face, 9.7, 6.05, 0.06);
  const muro = em(18088, -68);
  obra.caixa({ x: muro.x, z: muro.y, largura: 6, altura: 2.6, fundura: 0.6 }, T.marrom);
  prancheta.pregar(QUATRO_DOIS_ZERO_ZERO, medirFace(new Vector2(muro.x + 3, muro.y + 0.3), new Vector2(muro.x - 3, muro.y + 0.3)), 3, 1.5, 0.05);
}

function porPainelDeLed(obra, prancheta, noMundo) {
  const { x, y: z } = noMundo(16183, 33);
  obra.caixa({ x, z, largura: 9.8, altura: 6.4, fundura: 1.1 }, T.chumbo);
  prancheta.pregar(PAINEIS[3], medirFace(new Vector2(x - 4.9, z - 0.55), new Vector2(x + 4.9, z - 0.55)), 4.9, 3.4, 0.05);
}

/** Os sombrites verdes e brancos do estacionamento do Hortifruti: lona esticada em quatro mastros. */
function porSombrites(obra, prancheta, noMundo) {
  [[16143, 46], [16154, 46], [16165, 46], [16176, 46], [16143, 58], [16154, 58], [16165, 58], [16176, 58]].forEach(([s, d], i) => {
    const cantos = [[-4.6, -4.8], [4.6, -4.8], [4.6, 4.8], [-4.6, 4.8]].map(([ao, atraves]) => noMundo(s + ao, d + atraves));
    const topo = noMundo(s, d);
    const tinta = i % 2 ? T.branquinho : T.verdeAgua;
    cantos.forEach((a, k) => {
      const b = cantos[(k + 1) % 4];
      obra.casca([[[a.x, 2.7, a.y], [b.x, 2.7, b.y]], [[(a.x * 0.45 + topo.x * 0.55), 3.3, (a.y * 0.45 + topo.y * 0.55)], [(b.x * 0.45 + topo.x * 0.55), 3.3, (b.y * 0.45 + topo.y * 0.55)]], [[topo.x, 4.1, topo.y], [topo.x + 0.01, 4.1, topo.y]]], tinta, { isDosDoisLados: true });
      obra.cilindro({ x: a.x, z: a.y, altura: 2.75, raio: 0.06, lados: 6 }, T.metalBranco);
    });
  });
}

/** A cerca viva que contorna o gramado do Centro Empresarial. */
function porCercaVivaDo4200(obra, prancheta, noMundo) {
  [[18050, 18080], [18116, 18160]].forEach(([de, ate]) => {
    for (let s = de; s < ate; s += 5) { const { x, y: z } = noMundo(s + 2.4, -68.2); obra.caixa({ x, z, largura: 4.7, altura: 0.95, fundura: 1.1 }, T.cercaViva); }
  });
}

/** Na frente do Carrefour: o abrigo dos carrinhos e as bandeiras coloridas. */
function porCarrinhosEBandeiras(obra, prancheta, noMundo) {
  [17090, 17140, 17190].forEach((s) => {
    const { x, y: z } = noMundo(s, -262);
    obra.caixa({ x, z, y: 2.4, largura: 7, altura: 0.14, fundura: 2.6 }, T.azul);
    [-3.2, 3.2].forEach((lado) => obra.caixa({ x: x + lado, z, largura: 0.1, altura: 2.4, fundura: 2.4 }, T.metalClaro));
    for (let i = 0; i < 9; i += 1) obra.caixa({ x: x - 2.6 + i * 0.6, z, y: 0.35, largura: 0.5, altura: 0.62, fundura: 0.9 }, T.metalClaro);
  });
  for (let i = 0; i < 8; i += 1) {
    const { x, y: z } = noMundo(17078 + i * 23, -88.5);
    obra.cilindro({ x, z, altura: 7.5, raio: 0.06, lados: 6 }, T.metalClaro);
    obra.caixa({ x: x + 0.5, z, y: 4.4, largura: 0.9, altura: 3, fundura: 0.04 }, [T.azul, T.vermelho, T.branquinho][i % 3]);
  }
}

/** A armação verde de painel grande, vazada, em cima do Barra Plaza. */
function porArmacaoDePropaganda(obra, prancheta, noMundo) {
  const { x, y: z } = noMundo(17128, 43.5);
  [-5, 0, 5].forEach((lado) => obra.caixa({ x: x + lado, z, largura: 0.3, altura: 12, fundura: 0.3 }, T.metalVerde));
  for (let y = 7; y <= 12; y += 1.25) obra.caixa({ x, z, y, largura: 11, altura: 0.12, fundura: 0.12 }, T.metalVerde);
  [-5, 0].forEach((lado) => obra.barra([x + lado, 7, z], [x + lado + 5, 12, z], 0.12, T.metalVerde));
}

/** A torre do Bayside, com o relógio nas quatro faces e telhado de telha. */
function porTorreDoRelogio(obra, prancheta, noMundo) {
  const { x, y: z } = noMundo(19017, -80);
  obra.caixa({ x, z, largura: 4.4, altura: 15, fundura: 4.4 }, T.pessego);
  obra.caixa({ x, z, y: 14.2, largura: 5, altura: 0.5, fundura: 5 }, T.pessegoClaro);
  const [base, topo] = [fazerRetangulo(x, z, 5.6, 5.6, 0), 17.6];
  base.forEach((a, i) => { const b = base[(i + 1) % 4]; obra.quadro([[a.x, 15, a.y], [b.x, 15, b.y], [x, topo, z], [x, topo, z]], [(a.x + b.x) / 2 - x, 1.8, (a.y + b.y) / 2 - z].map((v) => v / 3.3), T.telha, [[0, 0], [5.6, 0], [2.8, 3], [2.8, 3]]); });
  [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([nx, nz]) => {
    for (let i = 0; i < 12; i += 1) {
      const [a, b] = [i, i + 1].map((k) => (k / 12) * Math.PI * 2);
      const canto = (angulo, r) => [x + nx * 2.26 + nz * Math.cos(angulo) * r, 12.4 + Math.sin(angulo) * r, z + nz * 2.26 + nx * Math.cos(angulo) * r];
      obra.quadro([canto(a, 0), canto(a, 0), canto(b, 1.25), canto(a, 1.25)], [nx, 0, nz], T.branquinho, [[0, 0], [0, 0], [1, 1], [0, 1]]);
      obra.barra(canto(a, 1.25), canto(b, 1.25), 0.16, T.marrom);
    }
    obra.barra([x + nx * 2.34, 12.4, z + nz * 2.34], [x + nx * 2.34 + nz * 0.5, 13.0, z + nz * 2.34 + nx * 0.5], 0.09, T.preto);
    obra.barra([x + nx * 2.34, 12.4, z + nz * 2.34], [x + nx * 2.34 - nz * 0.2, 13.4, z + nz * 2.34 - nx * 0.2], 0.07, T.preto);
  });
}

/** O totem alto da lanchonete: poste e um balão amarelo e vermelho, sem marca. */
function porTotemDeLanche(obra, prancheta, noMundo) {
  const { x, y: z } = noMundo(15872, 40);
  obra.cilindro({ x, z, altura: 9, raio: 0.2 }, T.metalEscuro);
  obra.caixa({ x, z, y: 9, largura: 4.4, altura: 2.6, fundura: 0.6 }, T.vermelho);
  obra.caixa({ x, z, y: 9.9, largura: 3.4, altura: 0.8, fundura: 0.7 }, T.amarelo);
}

function porBanca(obra, prancheta, noMundo) {
  const { x, y: z } = noMundo(17866, -66);
  obra.caixa({ x, z, largura: 4.2, altura: 2.5, fundura: 2.4 }, T.metalVerde);
  obra.caixa({ x, z, y: 2.5, largura: 5, altura: 0.18, fundura: 3.6 }, T.metalVerde);
  prancheta.pregar(ORELHAO, medirFace(new Vector2(x + 2.1, z + 1.2), new Vector2(x - 2.1, z + 1.2)), 2.1, 2.15, 0.05);
}

/** Os pilares de pedra do portão do Bosque da Barra. */
function porPortaoDoBosque(obra, prancheta, noMundo) {
  [[16166, -62], [16177, -62]].forEach(([s, d]) => {
    const { x, y: z } = noMundo(s, d);
    obra.caixa({ x, z, largura: 1.8, altura: 3.4, fundura: 1.8 }, T.pedraCinza);
    obra.caixa({ x, z, y: 3.4, largura: 2.2, altura: 0.25, fundura: 2.2 }, T.concreto);
  });
}

/** Placa de rumo em dois pés, virada pra quem vem. */
function fincarPlaca(obra, prancheta, noMundo, { s, d, letreiro }) {
  const { x, y: z } = noMundo(s, d);
  const vem = d < 0 ? 1 : -1; //   na pista do norte o trânsito vem da Zona Sul (leste)
  [-1.3, 1.3].forEach((lado) => obra.cilindro({ x, z: z + lado, altura: 4.4, raio: 0.07, lados: 7 }, T.metalClaro));
  obra.caixa({ x: x - vem * 0.06, z, y: 2.6, largura: 0.06, altura: 1.76, fundura: 3.66 }, T.metalClaro);
  prancheta.pregar(letreiro, medirFace(new Vector2(x, z - vem * 1.8), new Vector2(x, z + vem * 1.8)), 1.8, 3.48, 0.03);
}

function pintarPlaca(linhas, fundo) {
  const pintarEsta = (pincel, largura, altura) => {
    pincel.fillStyle = fundo;
    pincel.fillRect(0, 0, largura, altura);
    pincel.strokeStyle = '#f2f2ec';
    pincel.lineWidth = altura * 0.03;
    pincel.strokeRect(altura * 0.05, altura * 0.05, largura - altura * 0.1, altura * 0.9);
    pincel.fillStyle = '#f2f2ec';
    pincel.textAlign = 'left';
    pincel.textBaseline = 'middle';
    linhas.forEach((linha, i) => {
      pincel.font = `800 ${altura * 0.25}px Nunito, sans-serif`;
      pincel.fillText(linha, altura * 0.16, altura * (0.32 + i * 0.36), largura - altura * 0.3);
    });
  };
  return pintarEsta;
}
