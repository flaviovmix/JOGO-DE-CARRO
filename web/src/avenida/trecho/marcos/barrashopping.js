import { Vector2 } from 'three';
import { erguerPredio } from '../fachadas.js';
import { emOrdem, fazerRetangulo, iluminar, medirFace, medirFaces } from '../obra.js';
import { TINTAS } from '../tintas.js';

/**
 * O BarraShopping, km 17,3 a 17,8: caixas claras e baixas com faixa cinza, entradas de vidro com cobertura branca, o totem
 * alto na esquina da Luís Carlos Prestes, o painel de propaganda da frente e a passagem coberta que vem do ponto de ônibus.
 */
const T = { ...TINTAS, branquinho: iluminar(TINTAS.branquinho, 0.3), gelo: iluminar(TINTAS.gelo, 0.3), cinzaClaro: iluminar(TINTAS.cinzaClaro, 0.3), metalBranco: iluminar(TINTAS.metalBranco, 0.35) };
export const NOME_NA_PAREDE = { texto: 'BARRASHOPPING', alto: 3.2, largo: 27, letra: '#3a3f43' };
const NOME_NA_ENTRADA = { texto: 'BARRASHOPPING', alto: 1.1, largo: 10, fundo: '#ecebe6', letra: '#3a3f43' };
const NOME_NO_TOTEM = { texto: 'BARRASHOPPING EM PÉ', alto: 19, largo: 3.6, desenho: pintarTotem, pontos: 1100 };
const ESTACIONAMENTO = { texto: 'ESTACIONAMENTO', alto: 0.8, largo: 7.5, fundo: '#1f5a3c', letra: '#ffffff' };
export const PAINEIS = [
  { texto: 'painel verão', alto: 8, largo: 5.4, desenho: pintarPropaganda(['#e8482c', '#ffd34d'], 'VERÃO', 'ATÉ 50%'), pontos: 420 },
  { texto: 'painel cinema', alto: 8, largo: 5.4, desenho: pintarPropaganda(['#1b2a6b', '#7fd4ff'], 'CINEMA', '18 SALAS'), pontos: 420 },
  { texto: 'painel festival', alto: 6, largo: 13, desenho: pintarPropaganda(['#5a1e7a', '#ff9ad5'], 'FESTIVAL DE MÚSICA', 'SÁBADO, 20H'), pontos: 300 },
  { texto: 'painel natal', alto: 5, largo: 9, desenho: pintarPropaganda(['#0f6b3c', '#ffe9a8'], 'FIM DE ANO', 'NA BARRA'), pontos: 300 },
];
export const LETREIROS_DO_SHOPPING = [NOME_NA_PAREDE, NOME_NA_ENTRADA, NOME_NO_TOTEM, ESTACIONAMENTO, ...PAINEIS];

const corpo = (altura, resto = {}) => ({ altura, parede: T.branquinho, faixaColorida: { y: altura - 2.2, alto: 1.7, tinta: T.cinzaClaro, emTodas: true }, cornija: { alto: 0.4, sai: 0.35, tinta: T.gelo }, ...resto });
const COM_VITRINE = { terreo: { altura: 4.4, vidro: T.vitrine, coluna: T.gelo, modulo: 8.5, larguraDaColuna: 1.6, soNaFrente: true } };
/** Os corpos do shopping, pelo número do contorno no mapa. */
const CORPOS = {
  'r15800919-0': corpo(14.5, COM_VITRINE), 'r15800919-1': corpo(11.5, { ...COM_VITRINE, andares: { tipo: 'faixa', de: 5.2, cada: 3.6, vidro: T.vidroEscuro, alto: 1.5, soNaFrente: true } }), 'r15800919-2': corpo(13.5, COM_VITRINE),
  'r15800919-3': corpo(15), 'r15800919-4': corpo(9), 'r15800919-5': corpo(17.5, { parede: T.gelo, terreo: { altura: 9.5, vidro: T.vidroVerde, coluna: T.metalBranco, modulo: 3.4, larguraDaColuna: 0.3, soNaFrente: true } }),
  'r15800919-6': corpo(17), 'r15800919-7': corpo(20, { parede: T.gelo }), 'w1503472012': corpo(12.5, { parede: T.cinzaClaro, ...COM_VITRINE }), 'w1168158951': corpo(11, { parede: T.gelo, terreo: { altura: 8, vidro: T.vidroClaro, modulo: 3 } }),
  'w1219027031': { altura: 12, parede: T.concreto, andares: { tipo: 'faixa', de: 0.6, cada: 3.4, vidro: T.preto, alto: 1.7, sobe: 1.1, peitoril: T.concreto } },
};
/** Onde o nome vai na parede: [número do contorno, onde na face da frente mais larga (0 a 1), altura]. */
const NOMES = [['r15800919-0', 0.55, 11.6], ['r15800919-1', 0.5, 9.2], ['r15800919-3', 0.75, 12.4]];
/** Coberturas de entrada do mapa: a altura e se tem porta de vidro atrás. */
const COBERTURAS = { 'w1219027033': 7.5, 'w1036389454': 6, 'w1036389460': 6.4, 'w1219027025': 5.4, 'w1219027026': 5.4, 'w1219027029': 5, 'w1219027034': 3.4, 'w1219027030': 3.2 };

export function erguerParteDoShopping(obra, prancheta, predio, contorno) {
  if (COBERTURAS[predio.i]) { porCobertura(obra, prancheta, contorno, COBERTURAS[predio.i]); return true; }
  const receita = CORPOS[predio.i];
  if (!receita) return false;
  const faces = erguerPredio(obra, contorno, predio.d, receita);
  NOMES.filter(([id]) => id === predio.i).forEach(([, onde, y]) => {
    const maior = faces.filter(({ isDaFrente }) => isDaFrente).sort((a, b) => b.largura - a.largura)[0];
    if (maior) prancheta.pregar(NOME_NA_PAREDE, maior, maior.largura * onde, y, 0.4);
  });
  return true;
}

/** Cobertura branca de entrada: laje fina em colunas de aço, com a luz por baixo e o nome na testeira. */
function porCobertura(obra, prancheta, contorno, altura) {
  const cantos = emOrdem(contorno);
  obra.prisma(cantos, altura, altura + 0.45, T.metalBranco, { fundo: T.branquinho });
  const meio = cantos.reduce((soma, canto) => soma.add(canto), new Vector2()).divideScalar(cantos.length);
  cantos.forEach((canto) => { const { x, y: z } = canto.clone().lerp(meio, 0.12); obra.cilindro({ x, z, altura, raio: 0.16, lados: 8 }, T.metalBranco); });
  obra.caixa({ x: meio.x, z: meio.y, y: altura - 0.12, largura: 3, altura: 0.08, fundura: 0.5 }, T.luz);
  const frente = medirFaces(cantos).filter(({ normal }) => normal.y > 0.35).sort((a, b) => b.largura - a.largura)[0];
  if (frente && frente.largura > 7 && altura > 5) prancheta.pregar(NOME_NA_ENTRADA, frente, frente.largura / 2, altura + 0.75, 0.05);
}

/** A entrada (km 17,51) e a saída (km 17,49) do estacionamento: [m do percurso, m de lado]. */
const PORTICOS = [[17510, -98], [17493.4, -109]];

/** O que fica solto na frente do shopping: totem, painéis, a passagem coberta e o pórtico das cancelas. */
export function porFrenteDoShopping(obra, prancheta, noMundo) {
  porTotem(obra, prancheta, noMundo(17800, -84));
  porPainelNoPoste(obra, prancheta, noMundo(17642, -88.5), PAINEIS[0]);
  porPainelNoPoste(obra, prancheta, noMundo(17548, -89.5), PAINEIS[1]);
  cobrirPassagem(obra, noMundo, 17640.5, [-93, -150]);
  PORTICOS.forEach(([s, d]) => porPorticoDasCancelas(obra, prancheta, noMundo(s, d)));
}

/** A lâmina escura de 26 m, de ponta inclinada, com o nome em pé nas duas faces. */
function porTotem(obra, prancheta, { x, y: z }) {
  const rumo = 0.42; // a face larga olha pra quem vem da Zona Sul e pra quem vai pra lá
  const base = fazerRetangulo(x, z, 5.2, 1.5, rumo);
  obra.prisma(base, 0, 24, T.chumbo, { tampo: null });
  const cantos = emOrdem(base);
  const alto = ([p, y]) => [p.x, y, p.y];
  const faces = medirFaces(cantos);
  faces.filter(({ largura }) => largura > 3).forEach((face, i) => {
    prancheta.pregar(NOME_NO_TOTEM, face, face.largura / 2, 12.4, 0.06);
    const [baixo, cima] = i === 0 ? [face.b, face.a] : [face.a, face.b];
    obra.quadro([alto([face.b, 24]), alto([face.a, 24]), alto([face.b, face.b === cima ? 26.4 : 24]), alto([face.a, face.a === cima ? 26.4 : 24])], [face.normal.x, 0, face.normal.y], T.chumbo, [[0, 0], [5, 0], [0, 2], [5, 2]]);
    obra.barra([baixo.x, 24, baixo.y], [cima.x, 26.4, cima.y], 0.16, T.verdeAgua);
  });
  obra.caixa({ x, z, largura: 7, altura: 0.7, fundura: 3, rumo }, T.pedraCinza);
}

function porPainelNoPoste(obra, prancheta, { x, y: z }, painel) {
  obra.cilindro({ x, z, altura: 6, raio: 0.32, lados: 10 }, T.metalEscuro);
  obra.caixa({ x, z, y: 5.6, largura: painel.largo + 0.4, altura: painel.alto + 0.4, fundura: 0.55 }, T.preto);
  const metade = painel.largo / 2 + 0.2;
  [[-1, 1], [1, -1]].forEach(([de, ate]) => {
    const face = medirFace(new Vector2(x + de * metade, z), new Vector2(x + ate * metade, z));
    prancheta.pregar(painel, face, metade, 5.8 + painel.alto / 2, 0.3);
  });
}

/** Do ponto de ônibus até a porta: lona branca em arco, de vão em vão, com guarda-corpo. */
function cobrirPassagem(obra, noMundo, s, [de, ate]) {
  const meiaLargura = 2.4;
  const vao = 6.5;
  for (let d = de; d > ate; d -= vao) {
    const fileiras = Array.from({ length: 7 }, (_, i) => {
      const f = i / 6;
      return Array.from({ length: 9 }, (_v, k) => {
        const g = k / 8;
        const { x, y: z } = noMundo(s + (g - 0.5) * 2 * meiaLargura, d - vao * f);
        return [x, 3.1 + Math.sin(g * Math.PI) * (0.75 + 0.55 * Math.sin(f * Math.PI)) - 0.35 * Math.sin(f * Math.PI) * Math.abs(g - 0.5), z];
      });
    });
    obra.cascaLisa(fileiras, T.metalBranco);
    [-1, 1].forEach((lado) => {
      const [a, b] = [noMundo(s + lado * meiaLargura, d), noMundo(s + lado * meiaLargura, d - vao)];
      obra.cilindro({ x: a.x, z: a.y, altura: 3.1, raio: 0.09, lados: 7 }, T.metalBranco);
      obra.barra([a.x, 3.08, a.y], [b.x, 3.08, b.y], 0.14, T.metalBranco);
      [0.55, 1.0].forEach((y) => obra.barra([a.x, y, a.y], [b.x, y, b.y], 0.05, T.metalBranco));
    });
  }
}

function porPorticoDasCancelas(obra, prancheta, { x, y: z }) {
  const [largura, altura] = [15, 4.6];
  obra.caixa({ x, z, y: altura, largura, altura: 0.5, fundura: 7 }, T.metalBranco);
  obra.caixa({ x, z, y: altura - 0.1, largura: largura - 2, altura: 0.08, fundura: 0.4 }, T.luz);
  // A pista passa no meio: colunas e cabines ficam de fora dela.
  [-6.8, -2.9, 2.9, 6.8].forEach((lado) => obra.caixa({ x: x + lado, z, largura: 0.3, altura, fundura: 0.3 }, T.metalVerde));
  [-3.9, 3.9].forEach((lado) => obra.caixa({ x: x + lado, z: z + 1.2, largura: 1.3, altura: 2.5, fundura: 2.4 }, T.vidroVerde));
  const face = medirFace(new Vector2(x + largura / 2, z + 3.5), new Vector2(x - largura / 2, z + 3.5));
  prancheta.pregar(ESTACIONAMENTO, face.normal.y > 0 ? face : medirFace(face.b, face.a), largura / 2, altura + 0.75, 0.04);
}

/** O nome subindo de baixo pra cima. */
function pintarTotem(pincel, largura, altura) {
  pincel.translate(largura * 0.5, altura * 0.5);
  pincel.rotate(-Math.PI / 2);
  pincel.fillStyle = '#e9ebe8';
  pincel.font = `800 ${largura * 0.62}px Nunito, sans-serif`;
  pincel.textAlign = 'center';
  pincel.textBaseline = 'middle';
  pincel.fillText('BarraShopping', 0, largura * 0.04, altura * 0.96);
}

/** Propaganda inventada: duas cores, um sol de faixas e duas linhas de letra. */
function pintarPropaganda([escura, clara], titulo, linha) {
  const pintarEsta = (pincel, largura, altura) => {
    const fundo = pincel.createLinearGradient(0, 0, largura, altura);
    fundo.addColorStop(0, escura);
    fundo.addColorStop(1, clara);
    pincel.fillStyle = fundo;
    pincel.fillRect(0, 0, largura, altura);
    pincel.globalAlpha = 0.22;
    pincel.fillStyle = clara;
    for (let i = 0; i < 9; i += 1) {
      const angulo = (i / 9) * Math.PI * 2;
      pincel.beginPath();
      pincel.moveTo(largura * 0.7, altura * 0.28);
      pincel.arc(largura * 0.7, altura * 0.28, Math.max(largura, altura), angulo, angulo + 0.34);
      pincel.fill();
    }
    pincel.globalAlpha = 1;
    pincel.fillStyle = '#ffffff';
    pincel.textAlign = 'center';
    pincel.textBaseline = 'middle';
    [[titulo, 0.55, 0.2], [linha, 0.76, 0.13]].forEach(([texto, onde, alto]) => {
      pincel.font = `800 ${Math.min(altura * alto * 1.2, (largura * 1.5) / texto.length)}px Nunito, sans-serif`;
      pincel.fillText(texto, largura / 2, altura * onde, largura * 0.9);
    });
  };
  Object.defineProperty(pintarEsta, 'name', { value: titulo });
  return pintarEsta;
}
