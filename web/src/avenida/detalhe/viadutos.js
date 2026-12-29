import { Vector2 } from 'three';
import { fazerRetangulo } from './obra.js';
import { TINTAS } from './tintas.js';

const GROSSURA_DO_TABULEIRO = 1.15; // m
const ENTRE_PILARES = 9; //            m, atravessado
const VAO_QUE_PEDE_MEIO = 26; //       m: vão mais comprido que isso tem uma fila de pilares no meio
const PASSO = 6;
const DESNIVEL_DO_TABULEIRO = 1.2; //  m: tira mais baixa que isso já não é o viaduto
const MURETA = 0.82;

/** Os vãos dos viadutos: o chão, o teto, os encontros e os pilares, pra Ayrton Senna passar por baixo de verdade. */
export function erguerVaos(obra, { planicie }, corte, nivel, { de, ate }) {
  planicie.vaos.filter(([comeco]) => comeco >= de && comeco < ate).forEach(([comeco, fim]) => {
    const isComLateral = comeco === planicie.vaoComLateral[0];
    estenderChaoETeto(obra, corte, nivel, comeco, fim, isComLateral);
    [comeco, fim].forEach((s, i) => porEncontro(obra, corte, nivel, s + (i ? -0.1 : 0.1), i ? -1 : 1));
    if (isComLateral) [comeco - 1, fim + 1].forEach((s) => fecharPonta(obra, corte, nivel, s));
    if (fim - comeco > VAO_QUE_PEDE_MEIO) porPilares(obra, corte, nivel, (comeco + fim) / 2);
  });
  planicie.pontas.filter((s) => s >= de && s < ate).forEach((s, i) => fecharPonta(obra, corte, nivel, s + (i ? 1 : -1)));
}

function medirTeto(corte, nivel, s) {
  return corte.regua.amostrar(s).y - GROSSURA_DO_TABULEIRO - nivel;
}

/** De onde a onde, em metros de lado, vai a parte da avenida que está no alto. */
function medirTabuleiro(corte, s) {
  const noAlto = corte.tiras.map((tira) => corte.medirTira(tira, s)).filter(({ esquerda, direita, altoNaEsquerda, altoNaDireita }) => direita - esquerda > 0.05 && Math.min(altoNaEsquerda, altoNaDireita) > -DESNIVEL_DO_TABULEIRO);
  return [Math.min(...noAlto.map(({ esquerda }) => esquerda)), Math.max(...noAlto.map(({ direita }) => direita))];
}

function atravessar(corte, s) {
  return medirTabuleiro(corte, s).map((d) => { const { x, z } = corte.regua.posicionar(s, d); return [x, z]; });
}

function estenderChaoETeto(obra, corte, nivel, comeco, fim, temTesteira) {
  const partes = Math.ceil((fim - comeco) / PASSO);
  const linhas = Array.from({ length: partes + 1 }, (_, i) => {
    const s = Math.min(fim - 0.1, Math.max(comeco + 0.1, comeco + ((fim - comeco) * i) / partes));
    return { s, beiras: atravessar(corte, s), teto: medirTeto(corte, nivel, s) };
  });
  const canto = ([x, z], y) => [x, y, z];
  linhas.slice(1).forEach((linha, i) => {
    const antes = linhas[i];
    const medidas = [[0, antes.s], [40, antes.s], [0, linha.s], [40, linha.s]];
    obra.quadro([canto(antes.beiras[0], -0.02), canto(antes.beiras[1], -0.02), canto(linha.beiras[0], -0.02), canto(linha.beiras[1], -0.02)], [0, 1, 0], TINTAS.concretoEscuro, medidas);
    obra.quadro([canto(antes.beiras[0], antes.teto), canto(antes.beiras[1], antes.teto), canto(linha.beiras[0], linha.teto), canto(linha.beiras[1], linha.teto)], [0, -1, 0], TINTAS.concreto, medidas);
    if (temTesteira) [0, 1].forEach((lado) => porTesteira(obra, canto(antes.beiras[lado], antes.teto), canto(linha.beiras[lado], linha.teto)));
  });
}

/** A lateral do tabuleiro, de baixo dele até o alto da mureta. */
function porTesteira(obra, a, b) {
  const alto = GROSSURA_DO_TABULEIRO + MURETA;
  const subir = ([x, y, z]) => [x, y + alto / 2, z];
  const largura = Math.hypot(b[0] - a[0], b[2] - a[2]);
  obra.quadro([a, b, [a[0], a[1] + alto, a[2]], [b[0], b[1] + alto, b[2]]], [0, 0, 1], TINTAS.concreto, [[0, 0], [largura, 0], [0, alto], [largura, alto]]);
  obra.barra([subir(a)[0], a[1] + alto, a[2]], [subir(b)[0], b[1] + alto, b[2]], 0.25, TINTAS.concreto);
}

/** A parede em pé que segura cada ponta do tabuleiro. */
function porEncontro(obra, corte, nivel, s, praDentro) {
  const [a, b] = atravessar(corte, s);
  const { rumo } = corte.regua.amostrar(s);
  const teto = medirTeto(corte, nivel, s);
  const largura = Math.hypot(b[0] - a[0], b[1] - a[1]);
  obra.quadro([[a[0], -0.5, a[1]], [b[0], -0.5, b[1]], [a[0], teto, a[1]], [b[0], teto, b[1]]], [Math.sin(rumo) * praDentro, 0, -Math.cos(rumo) * praDentro], TINTAS.concreto, [[0, 0], [largura, 0], [0, teto], [largura, teto]]);
}

/** Onde o canteiro em ladeira acaba de repente, na beira de um vão: o corte dele vira muro de arrimo. */
function fecharPonta(obra, corte, nivel, s) {
  const { y, rumo } = corte.regua.amostrar(s);
  const beiras = corte.medirBeiras(s);
  const partes = Math.ceil((beiras.direita - beiras.esquerda) / 1.5);
  const linha = Array.from({ length: partes + 1 }, (_, i) => {
    const d = beiras.esquerda + ((beiras.direita - beiras.esquerda) * i) / partes;
    const { x, z } = corte.regua.posicionar(s, d);
    return { x, z, topo: y + (corte.acharTira(s, d)?.altura ?? 0) - nivel };
  });
  linha.slice(1).forEach((b, i) => {
    const a = linha[i];
    if (Math.max(a.topo, b.topo) < 0.4) return;
    obra.quadro([[a.x, -0.4, a.z], [b.x, -0.4, b.z], [a.x, a.topo, a.z], [b.x, b.topo, b.z]], [Math.sin(rumo), 0, -Math.cos(rumo)], TINTAS.concreto, [[i * 1.5, 0], [i * 1.5 + 1.5, 0], [i * 1.5, a.topo], [i * 1.5 + 1.5, b.topo]]);
  });
}

function porPilares(obra, corte, nivel, s) {
  const [esquerda, direita] = medirTabuleiro(corte, s);
  const teto = medirTeto(corte, nivel, s);
  const { rumo } = corte.regua.amostrar(s);
  const quantos = Math.max(1, Math.round((direita - esquerda) / ENTRE_PILARES));
  for (let i = 0; i <= quantos; i += 1) {
    const { x, z } = corte.regua.posicionar(s, esquerda + 1.2 + ((direita - esquerda - 2.4) * i) / quantos);
    obra.cilindro({ x, z, altura: teto - 0.8, raio: 0.55, lados: 12 }, TINTAS.concreto);
  }
  const { x, z } = corte.regua.posicionar(s, (esquerda + direita) / 2);
  obra.prisma(fazerRetangulo(x, z, direita - esquerda - 0.6, 1.3, rumo), teto - 0.85, teto, TINTAS.concreto, { fundo: TINTAS.concreto });
}

/** As paredes que não deixam o carro pular do viaduto: um risco em cada beira, onde a queda passa de um metro. */
export function listarBeirasDoViaduto({ planicie }, corte) {
  const paredes = [];
  const medir = (s) => ({ alto: corte.regua.amostrar(s).y - corte.lerChao(s), beiras: atravessar(corte, s) });
  let antes = medir(planicie.de);
  for (let s = planicie.de + PASSO; s < planicie.ate; s += PASSO) {
    const aqui = medir(s);
    const isAlto = Math.min(antes.alto, aqui.alto) > 1;
    [0, 1].forEach((lado) => {
      const [[ax, az], [bx, bz]] = [antes.beiras[lado], aqui.beiras[lado]];
      // Onde o viaduto alarga de um passo pro outro não há beira: é a emenda com a lateral.
      if (isAlto && Math.hypot(bx - ax, bz - az) < PASSO * 1.6) paredes.push({ ax, az, bx, bz });
    });
    antes = aqui;
  }
  return paredes;
}

/** O meio-fio: uma guia baixa de concreto por cima de cada linha do mapa. */
export function assentarGuias(obra, guias) {
  const [larga, alta] = [0.15, 0.13];
  guias.forEach((guia) => {
    for (let i = 2; i < guia.length; i += 2) {
      const [a, b] = [new Vector2(guia[i - 2] / 10, guia[i - 1] / 10), new Vector2(guia[i] / 10, guia[i + 1] / 10)];
      const comprimento = a.distanceTo(b);
      if (comprimento < 0.05) continue;
      const [dx, dz] = [(b.x - a.x) / comprimento, (b.y - a.y) / comprimento];
      const [nx, nz] = [-dz * (larga / 2), dx * (larga / 2)];
      const canto = (p, lado, y) => [p.x + nx * lado, y, p.y + nz * lado];
      const medidas = [[0, 0], [comprimento, 0], [0, larga], [comprimento, larga]];
      obra.quadro([canto(a, -1, alta), canto(b, -1, alta), canto(a, 1, alta), canto(b, 1, alta)], [0, 1, 0], TINTAS.cinzaClaro, medidas);
      [-1, 1].forEach((lado) => obra.quadro([canto(a, lado, -0.02), canto(b, lado, -0.02), canto(a, lado, alta), canto(b, lado, alta)], [-dz * lado, 0, dx * lado], TINTAS.cinzaClaro, medidas));
    }
  });
}
