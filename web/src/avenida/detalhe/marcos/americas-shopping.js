import { CatmullRomCurve3, Vector2, Vector3 } from 'three';
import { erguerPredio } from '../fachadas.js';
import { criarTinta, emOrdem, fazerRetangulo, iluminar, medirFace, medirFaces } from '../obra.js';
import { TINTAS } from '../tintas.js';

/**
 * O Américas Shopping, km 6,7 a 7,05: a torre branca e redonda da esquina com a Benvindo de Novaes, em quatro anéis; a
 * frente de granito rosado e vidro escuro com a marquise vermelha dos táxis; e o lado comprido, com as molduras, a
 * garagem e a segunda entrada. As medidas de lado e de comprimento são do mapa; as de altura foram estimadas olhando a rua.
 */
export const AMERICAS = 'w261947913';
/** A marquise e a claraboia que o mapa desenha à parte: entram junto com o prédio. */
export const JUNTO_DO_AMERICAS = ['w483329496', 'w484634488'];

const T = {
  ...TINTAS, granito: iluminar(criarTinta('#a3908a', { padrao: 'pastilha', aspereza: 0.45 }), 0.22), painel: iluminar(criarTinta('#d9dbd9', { padrao: 'chapa', aspereza: 0.5, metal: 0.08 }), 0.3),
  creme: iluminar(criarTinta('#cfc8b6'), 0.2), moldura: criarTinta('#85766f', { padrao: 'pastilha', aspereza: 0.6 }), marquise: iluminar(criarTinta('#b3242c', { aspereza: 0.35, metal: 0.1 }), 0.35),
  vidroNoite: criarTinta('#122038', { padrao: 'vidro', aspereza: 0.05, metal: 0.55, acende: 0.5 }),
};
const NOME = { texto: 'AMÉRICAS SHOPPING em duas linhas', alto: 3.4, largo: 9.6, desenho: pintarNome, pontos: 230 };
const NOME_EM_PE = { texto: 'AMÉRICAS SHOPPING em pé', alto: 8, largo: 2.7, desenho: pintarEmPe, pontos: 620 };
const solto = (texto, largo, alto = 1.15) => ({ texto, alto, largo, letra: '#2a2d31' });
const naChapa = (texto, largo, alto = 1.2) => ({ texto, alto, largo, fundo: '#24272b', letra: '#f1f1ee' });
/** Quem tem o nome nos anéis da torre: [letreiro, parte da curva (0 é a Benvindo, 1 é a avenida), altura]. */
const NA_TORRE = [[solto('KALUNGA', 4.6), 0.38, 12.6], [solto('RENNER', 4.6), 0.55, 12.6], [solto('RIO DECOR', 5.8), 0.74, 12.6], [solto('CINESYSTEM', 5.6), 0.44, 7.8], [solto('PERNAMBUCANAS', 6.4), 0.62, 7.8], [solto('O AMIGÃO', 5.6), 0.86, 7.8]];
const [RIACHUELO, PONTO, FORMULA, GARAGEM] = [naChapa('RCHLO', 5.4), naChapa('PONTO', 5.4), solto('FÓRMULA ACADEMIA', 9), { texto: 'ESTACIONAMENTO', alto: 0.8, largo: 8, fundo: '#1f5a3c', letra: '#ffffff' }];
export const LETREIROS_DO_AMERICAS = [NOME, NOME_EM_PE, RIACHUELO, PONTO, FORMULA, GARAGEM, ...NA_TORRE.map(([letreiro]) => letreiro)];

const [ALTO_DA_TORRE, ALTO_DA_FRENTE, ALTO_DO_CORPO] = [18.6, 20, 12.6];
/** Anéis da torre: [de, até, quanto sai]. Entre um e outro fica o vão escuro. */
const SALTO_DO_ANEL = 0.95;
const ANEIS = [[0, 4.2, 0.45], [4.9, 9.4, SALTO_DO_ANEL], [10.1, 14.2, SALTO_DO_ANEL], [14.9, ALTO_DA_TORRE, 0.45]];
/** Em metros do percurso e de lado, do canto da Benvindo de Novaes até a frente de granito. */
const CURVA = [[6700, -105], [6698, -95.5], [6698.6, -87.5], [6703.4, -80.6], [6711, -76.6], [6719, -77], [6728, -81]];
const FUNDO_DA_TORRE = [[6770, -80], [6768, -98], [6778, -126], [6746, -156]];
const LADO_DA_BENVINDO = [[6746, -156], [6748, -151], [6790, -182], [6788, -187], [6832, -221], [6838, -225], [6852, -235], [6854, -236], [6940, -299], [6936, -302], [6978, -329], [6980, -332], [7012, -355]];
const RESTO_DO_CORPO = [[7032, -332], [7052, -305], [6838, -125], [6848, -112], [6768, -98], [6778, -126]];
const CLARABOIAS = [[6811, -175, 27, 13], [6901, -243, 25, 13], [6968, -286, 25, 13]]; // m, lado, comprido, largo

export function erguerAmericas(obra, prancheta, noMundo) {
  const curva = alisar(CURVA.map(([s, d]) => noMundo(s, d)));
  erguerTorre(obra, prancheta, curva, FUNDO_DA_TORRE.map(([s, d]) => noMundo(s, d)));
  vestirFrente(obra, prancheta, medirFace(noMundo(6770, -80), noMundo(6728, -81)));
  const daBenvindo = LADO_DA_BENVINDO.map(([s, d]) => noMundo(s, d));
  erguerPredio(obra, [...daBenvindo, ...RESTO_DO_CORPO.map(([s, d]) => noMundo(s, d))], -180, { altura: ALTO_DO_CORPO, parede: T.creme, cornija: { alto: 0.5, sai: 0.15, tinta: T.cinzaClaro } });
  vestirLado(obra, prancheta, (i) => medirFace(daBenvindo[i], daBenvindo[i + 1]));
  CLARABOIAS.forEach(([s, d, comprido, largo]) => porClaraboia(obra, noMundo(s, d), comprido, largo));
  fincarTotem(obra, prancheta, noMundo(6691, -69));
}

/** A curva do mapa tem seis quinas; a parede de verdade é redonda. */
function alisar(pontos) {
  const curva = new CatmullRomCurve3(pontos.map(({ x, y }) => new Vector3(x, 0, y)), false, 'centripetal');
  return curva.getSpacedPoints(30).map(({ x, z }) => new Vector2(x, z));
}

function erguerTorre(obra, prancheta, curva, fundo) {
  obra.prisma([...curva, ...fundo], 0, ALTO_DA_TORRE - 0.4, T.painel, { tampo: T.lajeClara });
  const paraFora = curva.map((ponto, i) => {
    const [antes, depois] = [curva[Math.max(0, i - 1)], curva[Math.min(curva.length - 1, i + 1)]];
    const aoLongo = depois.clone().sub(antes).normalize();
    return new Vector2(-aoLongo.y, aoLongo.x);
  });
  const fileira = (salto, y) => curva.map((ponto, i) => { const p = ponto.clone().addScaledVector(paraFora[i], salto); return [p.x, y, p.y]; });
  obra.casca([fileira(0.12, 0), fileira(0.12, ALTO_DA_TORRE)], T.chumbo);
  ANEIS.forEach(([de, ate, sai]) => {
    obra.casca([fileira(0.1, de), fileira(sai, de), fileira(sai, ate), fileira(-0.6, ate)], T.painel);
  });
  NA_TORRE.forEach(([letreiro, onde, y]) => {
    const meio = Math.round(onde * (curva.length - 1));
    const face = medirFace(curva[Math.min(curva.length - 1, meio + 1)], curva[Math.max(0, meio - 1)]);
    const barriga = curva[meio].clone().sub(face.em(face.largura / 2)).dot(face.normal); // a parede é redonda e a placa é reta
    prancheta.pregar(letreiro, face, face.largura / 2, y, barriga + SALTO_DO_ANEL + 0.15);
  });
}

/** A frente da avenida: `u` corre da direita pra esquerda de quem olha. */
function vestirFrente(obra, prancheta, face) {
  const daEsquerda = (v0, v1) => [face.largura - v1, face.largura - v0];
  const vidro = (v0, v1, y0, y1, tinta = T.vidroNoite) => obra.naFace(face, daEsquerda(v0, v1), [y0, y1], 0.75, tinta);
  obra.blocoNaFace(face, [0, face.largura], [0, ALTO_DA_FRENTE], [-0.4, 0.7], T.granito);
  obra.blocoNaFace(face, daEsquerda(38.4, 42), [0, ALTO_DA_FRENTE + 0.6], [0.7, 1.7], T.granito);
  vidro(3, 13.4, 7.6, 17.2);
  vidro(29, 38, 7.6, 17.2);
  vidro(13.8, 28.6, 12.8, 18.8);
  vidro(16.4, 26.8, 8.0, 10.2);
  vidro(4, 9.4, 3.4, 4.9, T.vidroEscuro);
  vidro(31, 37, 3.4, 4.9, T.vidroEscuro);
  vidro(21, 29.4, 0.1, 4.3, T.chapaCinza);
  vidro(14.4, 20.8, 0.1, 4.3, T.vitrine);
  obra.blocoNaFace(face, daEsquerda(0.6, 37.6), [5.4, 7.0], [0.7, 8.2], T.marquise);
  obra.naFace(face, daEsquerda(0.6, 37.6), [5.36, 5.42], 8.21, T.branquinho);
  for (let v = 4; v < 37; v += 5.5) { const { x, y: z } = face.em(face.largura - v, 5); obra.caixa({ x, z, y: 5.33, largura: 1.2, altura: 0.06, fundura: 0.5 }, T.luz); }
  prancheta.pregar(NOME, face, face.largura - 21.2, 15.8, 0.9);
}

/** O lado da Benvindo de Novaes, do cinema pro fundo; `pegarFace(i)` dá a parede i. */
function vestirLado(obra, prancheta, pegarFace) {
  const daGaragem = pegarFace(1);
  porGaragem(obra, prancheta, daGaragem, [20, 36]);
  prancheta.pregar(FORMULA, daGaragem, 30, 9.4, 0.1);
  prancheta.pregar(RIACHUELO, daGaragem, 45, 9.8, 0.1);
  prancheta.pregar(PONTO, daGaragem, 45, 7.3, 0.1);
  porMoldura(obra, pegarFace(3), [0, 55]);
  porEntrada(obra, prancheta, medirFace(pegarFace(4).a, pegarFace(6).b));
  const comprida = pegarFace(7);
  porMoldura(obra, comprida, [12, 42]);
  porGaragem(obra, prancheta, comprida, [50, 66]);
  porMoldura(obra, comprida, [73, 104]);
  porMoldura(obra, pegarFace(9), [8, 42]);
}

/** A moldura escura com o painel branco dentro. */
function porMoldura(obra, face, [u0, u1]) {
  const ate = Math.min(u1, face.largura);
  obra.blocoNaFace(face, [u0, ate], [0, ALTO_DO_CORPO + 2], [-0.6, 0.7], T.moldura);
  obra.naFace(face, [u0 + 5, ate - 4], [1.1, ALTO_DO_CORPO - 0.4], 0.75, T.painel);
}

function porGaragem(obra, prancheta, face, [u0, u1]) {
  obra.naFace(face, [u0, u1], [0, 3.6], 0.06, T.preto);
  obra.blocoNaFace(face, [u0 - 1.5, u1 + 1.5], [3.6, 4.9], [0, 2.2], T.concreto);
  [u0, (u0 + u1) / 2, u1 - 0.6].forEach((u) => obra.blocoNaFace(face, [u, u + 0.6], [0, 3.6], [0, 1.6], T.concreto));
  prancheta.pregar(GARAGEM, face, (u0 + u1) / 2, 4.25, 2.25);
}

/** A segunda entrada: caixa de vidro azul com a testeira e a marquise vermelhas. */
function porEntrada(obra, prancheta, face) {
  const inteira = [0, face.largura];
  obra.blocoNaFace(face, inteira, [0, 15], [-1, 1.6], T.creme);
  obra.naFace(face, [0.8, face.largura - 0.8], [6.4, 15], 1.66, T.vidroAzul);
  obra.naFace(face, [1.2, face.largura - 1.2], [0.1, 4.4], 1.66, T.vitrine);
  obra.blocoNaFace(face, [-0.8, face.largura + 0.8], [15, 16.5], [-1, 3], T.marquise);
  obra.blocoNaFace(face, [-1, face.largura + 1], [4.8, 6.3], [1.6, 6.4], T.marquise);
  prancheta.pregar(NOME, face, face.largura / 2, 11, 1.8);
}

/** A meia-cana de vidro em cima do corredor das lojas. */
function porClaraboia(obra, meio, comprido, largo) {
  const base = fazerRetangulo(meio.x, meio.y, comprido, largo, -0.38);
  const [a, b, c, d] = base;
  const fileiras = Array.from({ length: 9 }, (_, i) => {
    const angulo = (i / 8) * Math.PI;
    const f = (1 - Math.cos(angulo)) / 2;
    const y = ALTO_DO_CORPO + 0.9 + Math.sin(angulo) * largo * 0.34;
    return [a.clone().lerp(d, f), b.clone().lerp(c, f)].map(({ x, y: z }) => [x, y, z]);
  });
  obra.prisma(base, ALTO_DO_CORPO, ALTO_DO_CORPO + 0.9, T.branquinho, { tampo: null });
  obra.casca(fileiras, T.vidroAzul, { isDosDoisLados: true });
}

/** A lâmina escura do gramado da esquina, com o nome em pé dos dois lados. */
function fincarTotem(obra, prancheta, { x, y: z }) {
  const base = emOrdem(fazerRetangulo(x, z, 3.4, 0.8, 0.5));
  obra.prisma(base, 0, 9.6, T.pedraPreta);
  medirFaces(base).filter(({ largura }) => largura > 2).forEach((face) => prancheta.pregar(NOME_EM_PE, face, face.largura / 2, 5, 0.05));
  obra.caixa({ x, z, largura: 4.4, altura: 0.35, fundura: 1.8, rumo: 0.5 }, T.pedraCinza);
}

function escrever(pincel, texto, x, y, largura, altura) {
  pincel.font = `800 ${altura}px Nunito, sans-serif`;
  pincel.fillText(texto, x, y, largura);
}

function pintarNome(pincel, largura, altura) {
  pincel.textAlign = 'center';
  pincel.textBaseline = 'middle';
  pincel.fillStyle = '#eef2f4';
  escrever(pincel, 'AMÉRICAS', largura / 2, altura * 0.27, largura * 0.92, altura * 0.44);
  escrever(pincel, 'SHOPPING', largura / 2, altura * 0.72, largura * 0.92, altura * 0.44);
}

function pintarEmPe(pincel, largura, altura) {
  pincel.translate(largura / 2, altura / 2);
  pincel.rotate(-Math.PI / 2);
  pincel.translate(-altura / 2, -largura / 2);
  pintarNome(pincel, altura, largura);
}
