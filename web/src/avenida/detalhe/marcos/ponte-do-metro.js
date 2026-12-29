import { CatmullRomCurve3, Vector3 } from 'three';
import { criarTinta, iluminar } from '../obra.js';
import { TINTAS } from '../tintas.js';

/**
 * A ponte estaiada do metrô, km 22,95 a 23,3: a linha sai do chão no canteiro, sobe do lado esquerdo da avenida, vira por
 * cima do canal e entra no morro. O caminho é o do mapa; as alturas, a do mastro inclusive, foram estimadas olhando a rua.
 */
const T = { ...TINTAS, concreto: iluminar(criarTinta('#c2beb4', { padrao: 'concreto', aspereza: 0.88 }), 0.3), cabo: iluminar(criarTinta('#d9dcdc', { aspereza: 0.4, metal: 0.3 }), 0.55), grade: criarTinta('#5d6a6c', { aspereza: 0.4, metal: 0.5 }) };
/** [m do percurso, m de lado, altura do trilho]. */
const CAMINHO = [[22945, -32, 0.4], [22993, -32, 2.6], [23060, -34.5, 5.6], [23127, -38, 7.8], [23169, -43.5, 8.6], [23200, -62, 9], [23222, -86, 9.2], [23238, -125, 9.4], [23248, -170, 9.4], [23252, -214, 9.4], [23253, -234, 9.4]];
const LARGURA = 10.4;
const FUNDURA = 2.1; //         m da viga
const PARAPEITO = 1.1;
const PASSO = 4; //             m entre duas seções
const ENTRE_PILARES = 28;
const MASTRO = { onde: 232, altura: 56, abre: 6.4, larga: 2.4, funda: 3.6 }; // `onde` é em metros andados na ponte
const VIGAS_DO_MASTRO = [[5.6, 2.2], [31, 2.6], [49, 2.4]]; //                  [altura, grossura] do H
const CABOS = { quantos: 9, primeiro: 15, entre: 8.2, maisBaixo: 33, sobe: 2.3 };

export function erguerPonteDoMetro(obra, prancheta, noMundo) {
  const curva = new CatmullRomCurve3(CAMINHO.map(([s, d, y]) => { const { x, y: z } = noMundo(s, d); return new Vector3(x, y, z); }), false, 'centripetal');
  const comprimento = curva.getLength();
  const secao = (metros) => {
    const t = Math.min(1, Math.max(0, metros / comprimento));
    const ponto = curva.getPointAt(t);
    const { x, z } = curva.getTangentAt(t).setY(0).normalize();
    /** `atraves` é positivo pro lado direito de quem sai da avenida. */
    return { ponto, em: (atraves, y) => [ponto.x - z * atraves, ponto.y + y, ponto.z + x * atraves] };
  };
  estenderViga(obra, secao, comprimento);
  for (let metros = 62; metros < comprimento - 10; metros += ENTRE_PILARES) if (Math.abs(metros - MASTRO.onde) > 12 && !isNoCanal(metros)) porPilar(obra, secao(metros));
  erguerMastro(obra, secao(MASTRO.onde));
  porBocaDoTunel(obra, secao(comprimento - 1));
  esticarCabos(obra, secao);
}

/** Do mastro até a outra margem não tem pilar: é pra isso que servem os cabos. */
function isNoCanal(metros) {
  return metros > MASTRO.onde && metros < MASTRO.onde + 120;
}

/** A viga: fundo, dois lados, o tabuleiro e o parapeito com a grade. */
function estenderViga(obra, secao, comprimento) {
  const metade = LARGURA / 2;
  const quantas = Math.ceil(comprimento / PASSO);
  let antes = secao(0);
  for (let i = 1; i <= quantas; i += 1) {
    const depois = secao((comprimento * i) / quantas);
    const medidas = (alto) => [[(i - 1) * PASSO, 0], [i * PASSO, 0], [(i - 1) * PASSO, alto], [i * PASSO, alto]];
    const [dx, , dz] = [0, 1, 2].map((eixo) => (depois.em(1, 0)[eixo] - depois.em(-1, 0)[eixo]) / 2);
    obra.quadro([antes.em(metade, 0), antes.em(-metade, 0), depois.em(metade, 0), depois.em(-metade, 0)], [0, 1, 0], T.concretoEscuro, medidas(LARGURA));
    obra.quadro([antes.em(-metade, -FUNDURA), antes.em(metade, -FUNDURA), depois.em(-metade, -FUNDURA), depois.em(metade, -FUNDURA)], [0, -1, 0], T.concreto, medidas(LARGURA));
    [-1, 1].forEach((lado) => {
      const beira = (secaoDela, y, folga = 0) => secaoDela.em(lado * (metade - folga), y);
      const cantos = [beira(antes, -FUNDURA), beira(depois, -FUNDURA), beira(antes, PARAPEITO), beira(depois, PARAPEITO)];
      const avesso = [beira(depois, 0, 0.25), beira(antes, 0, 0.25), beira(depois, PARAPEITO, 0.25), beira(antes, PARAPEITO, 0.25)];
      const normal = [dx * lado, 0, dz * lado];
      obra.quadro(lado > 0 ? cantos : [cantos[1], cantos[0], cantos[3], cantos[2]], normal, T.concreto, medidas(FUNDURA + PARAPEITO));
      obra.quadro(lado > 0 ? avesso : [avesso[1], avesso[0], avesso[3], avesso[2]], normal.map((v) => -v), T.concreto, medidas(PARAPEITO));
      [1.6, 2.2].forEach((y) => obra.barra(beira(antes, y), beira(depois, y), 0.07, T.grade));
      obra.barra(beira(antes, PARAPEITO), beira(antes, 2.2), 0.08, T.grade);
    });
    antes = depois;
  }
}

function porPilar(obra, { ponto }) {
  const altura = ponto.y - FUNDURA;
  if (altura > 1.2) obra.caixa({ x: ponto.x, z: ponto.z, y: -0.5, largura: 2.2, altura: altura + 0.5, fundura: 2.2 }, T.concreto, { tampo: null });
}

/** Onde a linha entra no morro: um muro de concreto com o buraco escuro. */
function porBocaDoTunel(obra, { ponto, em }) {
  const rumo = Math.atan2(em(1, 0)[2] - ponto.z, em(1, 0)[0] - ponto.x);
  [-1, 1].forEach((lado) => { const [x, , z] = em(lado * 7.2, 0); obra.caixa({ x, z, largura: 4, altura: ponto.y + 8, fundura: 7, rumo }, T.concreto); });
  obra.caixa({ x: ponto.x, z: ponto.z, y: ponto.y + 6, largura: 12, altura: 3, fundura: 7, rumo }, T.concreto);
  obra.caixa({ x: ponto.x, z: ponto.z, y: ponto.y, largura: 10.6, altura: 6, fundura: 0.4, rumo }, T.preto);
}

/** O H: duas pernas em pé dos lados do trilho e três vigas atravessadas. */
function erguerMastro(obra, { ponto, em }) {
  const { altura, abre, larga, funda } = MASTRO;
  const rumo = Math.atan2(em(1, 0)[2] - ponto.z, em(1, 0)[0] - ponto.x);
  [-1, 1].forEach((lado) => {
    const [x, , z] = em(lado * abre, 0);
    obra.caixa({ x, z, y: -0.5, largura: larga, altura: altura + 0.5, fundura: funda, rumo }, T.concreto);
    obra.caixa({ x, z, y: -0.5, largura: larga + 1.6, altura: 1.6, fundura: funda + 1.6, rumo }, T.concreto);
  });
  VIGAS_DO_MASTRO.forEach(([y, grossura]) => obra.caixa({ x: ponto.x, z: ponto.z, y, largura: abre * 2 - larga, altura: grossura, fundura: funda * 0.7, rumo }, T.concreto));
}

/** Em leque, de cada perna pros dois lados da ponte. */
function esticarCabos(obra, secao) {
  const mastro = secao(MASTRO.onde);
  for (let i = 0; i < CABOS.quantos; i += 1) {
    const longe = CABOS.primeiro + i * CABOS.entre;
    const noAlto = CABOS.maisBaixo + i * CABOS.sobe - mastro.ponto.y;
    [-1, 1].forEach((lado) => [-1, 1].forEach((sentido) => {
      const naPonte = secao(MASTRO.onde + sentido * longe);
      obra.barra(mastro.em(lado * MASTRO.abre, noAlto), naPonte.em(lado * (LARGURA / 2 - 0.3), PARAPEITO), 0.17, T.cabo);
    }));
  }
}
