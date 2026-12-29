import { Vector2 } from 'three';
import { emOrdem, fazerRetangulo, iluminar, medirFaces } from '../obra.js';
import { TINTAS } from '../tintas.js';
import { PAINEIS } from './barrashopping.js';

/**
 * O New York City Center, km 17,3 a 17,4: dois blocos altos (branco, verde e tijolo de um lado; tijolo com jardim vertical
 * do outro), a concha de metal em arco no meio e a Estátua da Liberdade na frente.
 */
const NOME = { texto: 'NEW YORK CITY CENTER', alto: 2.6, largo: 17, letra: '#2b2d30' };
const RESTAURANTES = { texto: 'CINEMA  ·  RESTAURANTES', alto: 1.0, largo: 10, fundo: '#1b1d1f', letra: '#f2d28a' };
/** À noite a fachada inteira tem refletor, e a estátua mais ainda. */
const T = { ...TINTAS, ...Object.fromEntries(['terracota', 'tijolo', 'verdeEscuro', 'jardim', 'chapaBranca'].map((nome) => [nome, iluminar(TINTAS[nome], 0.34)])), branquinho: iluminar(TINTAS.branquinho, 0.5), bronzeVerde: iluminar(TINTAS.bronzeVerde, 0.8), bronzeClaro: iluminar(TINTAS.bronzeClaro, 0.8), pedraClara: iluminar(TINTAS.pedraClara, 0.5) };
export const LETREIROS_DO_NEW_YORK = [NOME, RESTAURANTES];
const ALTURA = 18.5;
const [MEIO_DE, MEIO_ATE] = [17325, 17361]; // m do percurso: a rua coberta entre os blocos

export function erguerNewYork(obra, prancheta, contorno, corte, noMundo) {
  const nosEixos = emOrdem(contorno).map((canto) => { const { s, d } = corte.regua.localizar(canto.x, canto.y); return new Vector2(s, d); });
  const voltar = (pontos) => pontos.map(({ x: s, y: d }) => noMundo(s, d));
  const oeste = voltar(cortarEm(nosEixos, MEIO_DE - 1, -1));
  const leste = voltar(cortarEm(nosEixos, MEIO_ATE + 1, 1));
  [oeste, leste].forEach((bloco) => obra.prisma(bloco, 0, ALTURA, T.tijolo, { tampo: T.laje }));
  vestirOeste(obra, prancheta, noMundo);
  vestirLeste(obra, prancheta, noMundo);
  erguerMeio(obra, prancheta, noMundo);
  erguerConcha(obra, noMundo);
  erguerEstatua(obra, noMundo(17352.5, -88.5));
}

/** Corta um contorno na linha s = `onde`; `lado` -1 fica com o que vem antes dela. */
function cortarEm(pontos, onde, lado) {
  return pontos.flatMap((a, i) => {
    const b = pontos[(i + 1) % pontos.length];
    const [dentroA, dentroB] = [(a.x - onde) * lado >= 0, (b.x - onde) * lado >= 0];
    const corte = dentroA !== dentroB ? [a.clone().lerp(b, (onde - a.x) / (b.x - a.x))] : [];
    return [...(dentroA ? [a] : []), ...corte];
  });
}

/** Uma caixa na régua da avenida: de s0 a s1, de d0 a d1. */
function porBloco(obra, noMundo, [s0, s1], [d0, d1], [y0, y1], tinta) {
  const contorno = [noMundo(s0, d0), noMundo(s1, d0), noMundo(s1, d1), noMundo(s0, d1)];
  obra.prisma(contorno, y0, y1, tinta, { tampo: tinta, fundo: y0 > 0.1 ? tinta : null });
  return medirFaces(emOrdem(contorno)).find(({ normal }) => normal.y > 0.7);
}

/** Da esquerda pra direita: o painel branco com o nome, a torre verde e o corpo de tijolo com a roda. */
function vestirOeste(obra, prancheta, noMundo) {
  const branco = porBloco(obra, noMundo, [17288.5, 17305], [-104, -91.6], [3.4, 15.5], T.branquinho);
  porBloco(obra, noMundo, [17288.5, 17305], [-104, -91.9], [15.5, 19.8], T.chumbo);
  porBloco(obra, noMundo, [17289, 17304.6], [-103, -92.2], [0, 3.4], T.vitrine);
  prancheta.pregar({ ...NOME }, branco, branco.largura / 2, 11.5, 0.08);
  porBloco(obra, noMundo, [17305, 17311.5], [-106, -90.8], [0, 20.5], T.verdeEscuro);
  const tijolo = porBloco(obra, noMundo, [17311.5, 17324.5], [-106, -90], [0, 17.8], T.terracota);
  porBloco(obra, noMundo, [17311.5, 17324.5], [-105, -89.8], [17.0, 17.8], T.verdeEscuro);
  porRoda(obra, tijolo, 9.8, 3.4);
}

/** O enfeite redondo na parede: um aro e quatro raios. */
function porRoda(obra, face, y, raio) {
  const meio = face.largura / 2;
  const em = (angulo, r) => { const p = face.em(meio + Math.cos(angulo) * r, 0.14); return [p.x, y + Math.sin(angulo) * r, p.y]; };
  for (let i = 0; i < 24; i += 1) obra.barra(em((i / 24) * Math.PI * 2, raio), em(((i + 1) / 24) * Math.PI * 2, raio), 0.22, T.bege);
  for (let i = 0; i < 4; i += 1) obra.barra(em((i / 4) * Math.PI, raio), em((i / 4) * Math.PI + Math.PI, raio), 0.1, T.bege);
}

function vestirLeste(obra, prancheta, noMundo) {
  const tijolo = porBloco(obra, noMundo, [17361.5, 17386], [-106, -89.5], [0, 20], T.terracota);
  porBloco(obra, noMundo, [17361.5, 17386], [-105, -89.2], [19.0, 20.2], T.verdeEscuro);
  prancheta.pregar(PAINEIS[3], tijolo, tijolo.largura * 0.68, 13, 0.12);
  const verde = porBloco(obra, noMundo, [17386, 17400], [-112, -91], [0, 19], T.jardim);
  prancheta.pregar(PAINEIS[2], verde, verde.largura / 2, 12.6, 0.2);
  // A lateral que olha pra Zona Sul é o jardim vertical, em três degraus de floreira.
  [[0, 5.4], [6.2, 11.6], [12.4, 18.6]].forEach(([y0, y1]) => porBloco(obra, noMundo, [17398.5, 17400.6], [-196, -96], [y0, y1], T.jardim));
}

/** O fundo da rua coberta: vidro alto, portas e o letreiro. */
function erguerMeio(obra, prancheta, noMundo) {
  const fundo = porBloco(obra, noMundo, [MEIO_DE, MEIO_ATE], [-196, -112], [0, 13], T.vidroClaro);
  porBloco(obra, noMundo, [MEIO_DE, MEIO_ATE], [-112, -108], [4.6, 5.4], T.metalClaro);
  const testeira = porBloco(obra, noMundo, [MEIO_DE + 1, MEIO_ATE - 1], [-109, -96], [5.4, 6.4], T.metalBranco);
  prancheta.pregar(RESTAURANTES, testeira, testeira.largura / 2, 5.9, 0.08);
  for (let s = MEIO_DE + 3; s < MEIO_ATE; s += 6) { const { x, y: z } = noMundo(s, -97); obra.cilindro({ x, z, altura: 5.4, raio: 0.22 }, T.metalClaro); }
  return fundo;
}

/** A concha: arcos de metal que nascem nos blocos, mais altos e largos no meio, com a boca aberta pra avenida. */
function erguerConcha(obra, noMundo) {
  const centro = (MEIO_DE + MEIO_ATE) / 2;
  const [frente, fundo] = [-88, -202];
  const medir = (f) => ({ meia: 14.5 + 9 * Math.sin(Math.min(1, f * 1.25 + 0.12) * Math.PI) ** 0.8, sobe: 7.5 + 5.5 * Math.sin(Math.min(1, f * 1.1 + 0.2) * Math.PI) });
  const fileira = (f, desce = 0) => {
    const { meia, sobe } = medir(f);
    const d = frente + (fundo - frente) * f;
    return Array.from({ length: 15 }, (_, k) => {
      const angulo = (k / 14) * Math.PI;
      const { x, y: z } = noMundo(centro - Math.cos(angulo) * meia, d);
      return [x, 16.5 + Math.sin(angulo) * sobe - desce, z];
    });
  };
  const fatias = 18;
  const fileiras = Array.from({ length: fatias + 1 }, (_, i) => fileira(i / fatias));
  obra.cascaLisa(fileiras, T.chapaBranca);
  // A armação: um arco grosso por fatia, na frente dobrado em treliça.
  for (let i = 0; i <= fatias; i += 2) {
    const [cima, baixo] = [fileiras[i], fileira(i / fatias, 1.1)];
    cima.slice(1).forEach((ponto, k) => {
      obra.barra(baixo[k], baixo[k + 1], 0.16, T.metalClaro);
      if (i < 4) obra.barra(cima[k], baixo[k + 1], 0.09, T.metalClaro);
      if (i === 0) obra.barra(cima[k], ponto, 0.3, T.metalClaro);
    });
  }
  [-1, 1].forEach((lado) => [0, 0.16, 0.32].forEach((f) => {
    const { meia } = medir(f);
    const { x, y: z } = noMundo(centro + lado * meia, frente + (fundo - frente) * f);
    obra.cilindro({ x, z, altura: 16.5, raio: 0.35 }, T.metalClaro);
  }));
}

/** A Estátua da Liberdade: pedestal, manto de dobras, a tábua no braço esquerdo, a tocha no direito e a coroa de sete pontas. */
function erguerEstatua(obra, { x, y: z }) {
  const pe = 3.2;
  obra.prisma(fazerRetangulo(x, z, 6.4, 6.4, 0), 0, 1.1, T.pedraCinza);
  obra.prisma(fazerRetangulo(x, z, 5, 5, 0), 1.1, pe, T.pedraClara);
  // O corpo: [altura, raio pros lados, raio pra frente, quanto as dobras saltam]
  const corpo = [[0, 2.35, 2.1, 0.3], [2.5, 2.1, 1.85, 0.3], [5, 1.85, 1.6, 0.26], [7.5, 1.7, 1.45, 0.2], [9.4, 1.62, 1.3, 0.14], [11, 1.72, 1.2, 0.1], [12.2, 1.6, 1.0, 0.06], [12.9, 0.62, 0.6, 0.02], [13.4, 0.52, 0.52, 0]];
  const lados = 28;
  const fileiras = corpo.map(([y, largo, fundo, dobra]) => Array.from({ length: lados + 1 }, (_, k) => {
    const angulo = -(k / lados) * Math.PI * 2;
    const salta = dobra * (0.5 + 0.5 * Math.cos(angulo * 9 + y * 0.35));
    return [x + Math.cos(angulo) * (largo + salta), pe + y, z + Math.sin(angulo) * (fundo + salta)];
  }));
  obra.cascaLisa(fileiras, T.bronzeVerde);
  const cabeca = Array.from({ length: 7 }, (_, i) => {
    const f = (i / 6) * Math.PI;
    return Array.from({ length: 13 }, (_v, k) => { const angulo = -(k / 12) * Math.PI * 2; return [x + Math.cos(angulo) * Math.sin(f) * 0.86, pe + 14.5 - Math.cos(f) * 1.15, z + Math.sin(angulo) * Math.sin(f) * 0.92]; });
  });
  obra.cascaLisa(cabeca, T.bronzeClaro);
  porCoroa(obra, x, pe + 15.0, z);
  // Braço direito erguido (pra quem olha de frente, à esquerda) e a tocha.
  const [ombro, cotovelo, mao] = [[x - 1.35, pe + 12.0, z], [x - 2.3, pe + 14.6, z + 0.25], [x - 2.15, pe + 18.2, z + 0.3]];
  porBraco(obra, [ombro, cotovelo, mao], [0.72, 0.6, 0.28]);
  obra.cilindro({ x: mao[0], z: mao[2], y: mao[1] - 0.2, altura: 1.3, raio: 0.16, raioEmCima: 0.42 }, T.bronzeClaro);
  obra.cilindro({ x: mao[0], z: mao[2], y: mao[1] + 1.1, altura: 0.22, raio: 0.66 }, T.bronzeClaro);
  obra.cilindro({ x: mao[0], z: mao[2], y: mao[1] + 1.32, altura: 1.4, raio: 0.42, raioEmCima: 0.05 }, T.luzAmarela);
  // Braço esquerdo dobrado com a tábua.
  porBraco(obra, [[x + 1.35, pe + 11.9, z], [x + 2.05, pe + 9.7, z + 0.55], [x + 1.0, pe + 9.5, z + 1.75]], [0.68, 0.56, 0.3]);
  obra.prisma(fazerRetangulo(x + 1.75, z + 1.5, 1.7, 0.32, -0.5), pe + 9.0, pe + 11.8, T.bronzeClaro, { fundo: T.bronzeClaro });
}

/** Um braço redondo que afina: passa pelos pontos, com o raio de cada um. */
function porBraco(obra, pontos, raios) {
  const fileiras = [];
  pontos.slice(1).forEach((b, i) => {
    const a = pontos[i];
    for (let k = i ? 1 : 0; k <= 5; k += 1) {
      const f = k / 5;
      const [x, y, z] = [0, 1, 2].map((eixo) => a[eixo] + (b[eixo] - a[eixo]) * f);
      const raio = raios[i] + (raios[i + 1] - raios[i]) * f;
      const [dx, dy, dz] = [0, 1, 2].map((eixo) => b[eixo] - a[eixo]);
      const tamanho = Math.hypot(dx, dy, dz);
      // Dois eixos atravessados no braço, pra roda ficar em pé nele.
      const lado = Math.hypot(dy, dz) > 0.01 ? [0, dz / Math.hypot(dy, dz), -dy / Math.hypot(dy, dz)] : [0, 1, 0];
      const cima = [(dy * lado[2] - dz * lado[1]) / tamanho, (dz * lado[0] - dx * lado[2]) / tamanho, (dx * lado[1] - dy * lado[0]) / tamanho];
      fileiras.push(Array.from({ length: 11 }, (_, n) => { const angulo = (n / 10) * Math.PI * 2; const [c, s] = [Math.cos(angulo) * raio, Math.sin(angulo) * raio]; return [x + lado[0] * c + cima[0] * s, y + lado[1] * c + cima[1] * s, z + lado[2] * c + cima[2] * s]; }));
    }
  });
  obra.cascaLisa(fileiras, T.bronzeVerde);
}

function porCoroa(obra, x, y, z) {
  obra.cilindro({ x, z, y: y - 0.2, altura: 0.5, raio: 0.98, raioEmCima: 1.06, lados: 16 }, T.bronzeVerde);
  for (let i = 0; i < 7; i += 1) {
    const angulo = Math.PI * (0.06 + (0.88 * i) / 6);
    const [lado, sobe] = [Math.cos(angulo), Math.sin(angulo)];
    obra.barra([x + lado * 0.9, y + sobe * 0.6, z], [x + lado * 2.3, y + 0.2 + sobe * 1.95, z], 0.16, T.bronzeClaro);
  }
}
