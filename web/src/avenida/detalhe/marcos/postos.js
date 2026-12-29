import { Vector2 } from 'three';
import { medirRetangulo } from '../fachadas.js';
import { emOrdem, medirFace, medirFaces } from '../obra.js';
import { TINTAS as T } from '../tintas.js';

/** Os postos de gasolina, na cor de cada bandeira e sem marca: a cobertura com as faixas, as bombas em ilhas, o totem de preço e a troca de óleo. */
const PRECOS = ['#b8202a', '#1f7a3f', '#1d4f91'].map((fundo, i) => ({ texto: `preços ${i}`, alto: 4.6, largo: 1.9, desenho: pintarPrecos(fundo, i), pontos: 420 }));
const POSTO = ['#b8202a', '#1f7a3f', '#1d4f91'].map((letra) => ({ texto: 'POSTO', alto: 0.7, largo: 4.2, letra: '#ffffff', fundo: letra }));
export const LETREIROS_DOS_POSTOS = [...PRECOS, ...POSTO];

/** Pelo número da cobertura no mapa: as cores da testeira (de cima pra baixo), o totem e quantas ilhas. */
const POSTOS = {
  'w1452865903': { faixas: [T.amarelo, T.vermelho], cor: 0, altura: 5.6, totem: [15792, 38] }, //   km 15,8, depois do Info Barra
  'w430893918': { faixas: [T.verde, T.amarelo], cor: 1, altura: 5.2, totem: [15737, 9] }, //      km 15,76, no meio da avenida
  'w121304070': { faixas: [T.vermelho, T.branquinho, T.vermelho], cor: 0, altura: 5.6, totem: [17612, 31] }, // km 17,63, em frente ao shopping
  'w316749630': { faixas: [T.verde, T.amarelo], cor: 1, altura: 5.8, totem: [18247, 34] }, //     km 18,27
  'w431673591': { faixas: [T.azul, T.amarelo], cor: 2, altura: 5.4 }, 'w431673593': { faixas: [T.azul, T.amarelo], cor: 2, altura: 5 }, // na ponta da Alvorada
};

/** A bandeira que o mapa diz -> as cores dela. */
const POR_BANDEIRA = [
  [/petrobras|\bbr\b/i, { faixas: [T.verde, T.amarelo], cor: 1 }], [/ipiranga/i, { faixas: [T.azul, T.amarelo], cor: 2 }], [/shell/i, { faixas: [T.amarelo, T.vermelho], cor: 0 }], [/esso|texaco/i, { faixas: [T.vermelho, T.branquinho, T.vermelho], cor: 0 }],
];
const SEM_BANDEIRA = [{ faixas: [T.verde, T.branquinho], cor: 1 }, { faixas: [T.azul, T.branquinho], cor: 2 }, { faixas: [T.vermelho, T.amarelo], cor: 0 }];
const TOTEM_NA_FRENTE = 9; // m da beira da cobertura

function acharPosto({ i, f: bandeira, k }) {
  if (POSTOS[i]) return POSTOS[i];
  if (bandeira === undefined) return null;
  const pintura = POR_BANDEIRA.find(([jeito]) => jeito.test(bandeira))?.[1] ?? SEM_BANDEIRA[Math.round(k * 1000) % SEM_BANDEIRA.length];
  return { ...pintura, altura: 5.5 };
}

export function erguerPosto(obra, prancheta, predio, contorno, noMundo, corte) {
  const posto = acharPosto(predio);
  if (!posto) return false;
  const cantos = emOrdem(contorno);
  const topo = porCobertura(obra, prancheta, cantos, posto);
  porIlhas(obra, cantos, posto);
  porTotem(obra, prancheta, noMundo(...(posto.totem ?? acharLugarDoTotem(predio, corte))), posto, topo);
  return true;
}

/** Na beira da calçada, um pouco antes do posto pra quem vem. */
function acharLugarDoTotem({ k, d }, corte) {
  const s = k * 1000 - 14;
  const { esquerda, direita } = corte.medirBeiras(s);
  const naCalcada = d < 0 ? esquerda - 2.5 : direita + 2.5;
  return [s, Math.abs(d) - Math.abs(naCalcada) > 40 ? d - Math.sign(d) * TOTEM_NA_FRENTE : naCalcada];
}

function porCobertura(obra, prancheta, cantos, { faixas, altura, cor }) {
  const alto = 1.15 / faixas.length;
  obra.prisma(cantos, altura, altura + 1.15, T.branquinho, { fundo: T.branquinho, tampo: T.lajeClara });
  medirFaces(cantos).forEach((face) => {
    faixas.forEach((tinta, i) => obra.naFace(face, [0, face.largura], [altura + 1.15 - alto * (i + 1), altura + 1.15 - alto * i], 0.05, tinta));
    if (face.largura > 9) prancheta.pregar(POSTO[cor], face, face.largura * 0.24, altura + 0.6, 0.09);
  });
  return altura + 1.15;
}

/** Duas colunas por ilha, as bombas entre elas, a luz embaixo da laje. */
function porIlhas(obra, cantos, { altura, faixas }) {
  const { meio, aoLongo, atraves, comprido, largo, rumo } = medirRetangulo(cantos);
  const quantas = Math.max(1, Math.round(comprido / 9));
  for (let i = 0; i < quantas; i += 1) {
    const centro = meio.clone().addScaledVector(aoLongo, ((i + 0.5) / quantas - 0.5) * comprido);
    const em = (v) => centro.clone().addScaledVector(atraves, v);
    const alcance = Math.min(3.4, largo * 0.3);
    obra.caixa({ x: centro.x, z: centro.y, largura: 1.3, altura: 0.18, fundura: alcance * 2 + 1.6, rumo }, T.cinzaClaro);
    [-alcance, alcance].forEach((v) => { const p = em(v); obra.caixa({ x: p.x, z: p.y, largura: 0.42, altura, fundura: 0.42, rumo }, T.branquinho); });
    [-alcance * 0.42, alcance * 0.42].forEach((v) => {
      const p = em(v);
      obra.caixa({ x: p.x, z: p.y, y: 0.18, largura: 0.62, altura: 1.5, fundura: 0.95, rumo }, T.branquinho);
      obra.caixa({ x: p.x, z: p.y, y: 1.0, largura: 0.66, altura: 0.42, fundura: 0.7, rumo }, T.preto);
      obra.caixa({ x: p.x, z: p.y, y: 1.68, largura: 0.7, altura: 0.34, fundura: 1.0, rumo }, faixas[0]);
    });
    [-largo * 0.3, 0, largo * 0.3].forEach((v) => { const p = em(v); obra.caixa({ x: p.x, z: p.y, y: altura - 0.06, largura: 1.1, altura: 0.07, fundura: 0.6, rumo }, T.luz); });
  }
}

/** O totem de preço, virado pros dois lados da avenida. */
function porTotem(obra, prancheta, { x, y: z }, { faixas, cor }) {
  obra.caixa({ x, z, largura: 0.55, altura: 7.4, fundura: 2.2 }, T.branquinho);
  obra.caixa({ x, z, y: 6.1, largura: 0.62, altura: 1.5, fundura: 2.3 }, faixas[0]);
  obra.caixa({ x, z, largura: 1.4, altura: 0.4, fundura: 3 }, T.cinzaClaro);
  [[-1, 1], [1, -1]].forEach(([de, ate]) => {
    const face = medirFace(new Vector2(x, z + de * 1.1), new Vector2(x, z + ate * 1.1));
    prancheta.pregar(PRECOS[cor], face, 1.1, 3.5, 0.3);
  });
}

function pintarPrecos(fundo, numero) {
  const linhas = [['GASOLINA', ['6,19', '6,09', '6,25'][numero]], ['ADITIVADA', ['6,39', '6,29', '6,45'][numero]], ['ETANOL', ['4,49', '4,39', '4,55'][numero]], ['DIESEL', ['5,99', '5,89', '6,05'][numero]]];
  const pintarEsta = (pincel, largura, altura) => {
    pincel.fillStyle = fundo;
    pincel.fillRect(0, 0, largura, altura);
    pincel.textBaseline = 'middle';
    pincel.textAlign = 'center';
    linhas.forEach(([nome, preco], i) => {
      const y = altura * ((i + 0.5) / linhas.length);
      pincel.fillStyle = '#101214';
      pincel.fillRect(largura * 0.08, y - altura * 0.015, largura * 0.84, altura * 0.115);
      pincel.fillStyle = '#ffffff';
      pincel.font = `800 ${altura * 0.055}px Nunito, sans-serif`;
      pincel.fillText(nome, largura / 2, y - altura * 0.055, largura * 0.86);
      pincel.fillStyle = '#ffd24a';
      pincel.font = `800 ${altura * 0.1}px Nunito, sans-serif`;
      pincel.fillText(preco, largura / 2, y + altura * 0.045, largura * 0.8);
    });
  };
  return pintarEsta;
}
