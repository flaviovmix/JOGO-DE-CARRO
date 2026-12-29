import { emOrdem, iluminar, medirFaces } from '../obra.js';
import { TINTAS } from '../tintas.js';

const T = { ...TINTAS, concreto: iluminar(TINTAS.concreto, 0.22) };

/**
 * A Cidade das Artes, km 16,66 a 16,95: uma laje a dez metros do chão e outra a trinta, e entre elas velas de concreto
 * curvas com vãos escuros. Embaixo, pilares inclinados; em volta, as rampas que sobem do jardim.
 */
const NOME = { texto: 'CIDADE DAS ARTES', alto: 1.4, largo: 16, letra: '#2b2d30' };
export const LETREIROS_DA_CIDADE_DAS_ARTES = [NOME];
const PISO = 9.4;
const TETO = 28;
const VELA_A_CADA = 24;

export function erguerCidadeDasArtes(obra, prancheta, contorno) {
  const cantos = emOrdem(contorno);
  const meio = cantos.reduce((soma, canto) => soma.add(canto), cantos[0].clone().set(0, 0)).divideScalar(cantos.length);
  const encolher = (quanto) => cantos.map((canto) => canto.clone().lerp(meio, quanto));
  obra.prisma(encolher(0.01), PISO, PISO + 1.5, T.concreto, { fundo: T.concretoEscuro });
  obra.prisma(encolher(-0.03), TETO, TETO + 2.1, T.concreto, { fundo: T.concretoEscuro });
  obra.prisma(encolher(0.3), PISO + 1.5, TETO, T.vidroEscuro, { tampo: null });
  obra.prisma(encolher(0.62), 0, PISO, T.vidroEscuro, { tampo: null });
  medirFaces(cantos).forEach((face) => {
    porVelas(obra, face);
    porPilares(obra, face);
  });
  const sul = medirFaces(cantos).filter(({ normal }) => normal.y > 0.7)[0];
  if (sul) prancheta.pregar(NOME, sul, sul.largura * 0.22, PISO + 0.75, 0.05);
}

/** Cada vela é uma folha de concreto torcida: embaixo ela corre rente à beira, em cima já entrou uns metros. */
function porVelas(obra, face) {
  const quantas = Math.max(1, Math.round(face.largura / VELA_A_CADA));
  const largura = face.largura / quantas;
  for (let i = 0; i < quantas; i += 1) {
    const [u0, u1] = [i * largura + 0.6, (i + 1) * largura - largura * (i % 3 === 1 ? 0.34 : 0.1)];
    const vira = i % 2 ? 1 : -1;
    const fileiras = Array.from({ length: 9 }, (_, linha) => {
      const f = linha / 8;
      return Array.from({ length: 11 }, (_v, coluna) => {
        const g = coluna / 10;
        const anda = vira > 0 ? g : 1 - g;
        const recua = -2.2 - 8.5 * (anda ** 1.7) * f - 3.2 * Math.sin(g * Math.PI) * (1 - f);
        const p = face.em(u0 + (u1 - u0) * (g + vira * 0.16 * f * (1 - g) * g * 4), recua);
        return [p.x, PISO + 1.5 + (TETO - PISO - 1.5) * f, p.y];
      });
    });
    obra.cascaLisa(fileiras, T.concreto);
  }
}

/** Pares de pilares em V, do jardim até a primeira laje. */
function porPilares(obra, face) {
  const quantos = Math.max(1, Math.round(face.largura / 30));
  for (let i = 0; i < quantos; i += 1) {
    const u = ((i + 0.5) * face.largura) / quantos;
    const pe = face.em(u, -9);
    [-3.2, 3.2].forEach((abre) => { const topo = face.em(u + abre, -7.5); obra.barra([pe.x, -0.2, pe.y], [topo.x, PISO, topo.y], 0.95, T.concreto); });
  }
}

/** As rampas do jardim: tabuleiro grosso de concreto que sobe até a laje, com guarda-corpo e pilares inclinados. */
export function erguerRampa(obra, pontos, { sobeAte = PISO + 1.4, largura = 3.4 } = {}) {
  const andados = pontos.reduce((lista, ponto, i) => [...lista, i ? lista[i - 1] + ponto.distanceTo(pontos[i - 1]) : 0], []);
  const total = andados.at(-1) || 1;
  const alturas = andados.map((andado) => 0.3 + (sobeAte - 0.3) * Math.min(1, andado / total));
  const beiras = pontos.map((ponto, i) => {
    const [antes, depois] = [pontos[Math.max(0, i - 1)], pontos[Math.min(pontos.length - 1, i + 1)]];
    const direcao = depois.clone().sub(antes).normalize();
    return [-1, 1].map((lado) => [ponto.x - direcao.y * lado * (largura / 2), ponto.y + direcao.x * lado * (largura / 2)]);
  });
  const fileira = (i, sobe) => beiras[i].map(([x, z]) => [x, alturas[i] + sobe, z]);
  obra.casca(pontos.map((_, i) => fileira(i, 0)), T.concreto);
  obra.casca(pontos.map((_, i) => fileira(i, -0.9)), T.concretoEscuro);
  [0, 1].forEach((lado) => {
    obra.casca(pontos.map((_, i) => [fileira(i, -0.9)[lado], fileira(i, 0.12)[lado]]), T.concreto);
    pontos.slice(1).forEach((_, i) => [0.6, 1.1].forEach((alto) => obra.barra(fileira(i, alto)[lado], fileira(i + 1, alto)[lado], 0.05, T.metalClaro)));
  });
  let proximo = 14;
  pontos.forEach((ponto, i) => {
    if (andados[i] < proximo || alturas[i] < 2.4) return;
    proximo = andados[i] + 16;
    obra.barra([ponto.x + 0.9, -0.2, ponto.y + 0.4], [ponto.x, alturas[i] - 0.9, ponto.y], 0.42, T.metalEscuro);
  });
}
