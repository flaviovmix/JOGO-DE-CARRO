import { BufferAttribute, BufferGeometry, Group, Mesh, MeshLambertMaterial } from 'three';
import { vestirDeSol } from '../ceu/material-com-sol.js';
import { subirSuave } from '../pista/relevo.js';

const BURACO_SOB_A_PISTA = 0.5;
const COLUNAS_POR_PEDACO = 48;

/** O chão com os morros do original, em pedaços: o que está atrás da câmera nem é desenhado. */
export function criarTerreno({ grade }, relevoDoAsfalto, sombraLarga, { salto }) {
  const grupo = new Group();
  const material = criarMaterial(relevoDoAsfalto, sombraLarga);
  for (let coluna = 0; coluna < grade.colunas - 1; coluna += COLUNAS_POR_PEDACO) {
    for (let linha = 0; linha < grade.linhas - 1; linha += COLUNAS_POR_PEDACO) {
      const malha = new Mesh(criarPedaco(grade, coluna, linha, salto), material);
      malha.receiveShadow = true;
      grupo.add(malha);
    }
  }
  grupo.add(criarSerra(grade, sombraLarga));
  return grupo;
}

function criarPedaco(grade, colunaInicial, linhaInicial, salto) {
  const colunas = marcarPassos(colunaInicial, grade.colunas - 1, salto);
  const linhas = marcarPassos(linhaInicial, grade.linhas - 1, salto);
  const posicoes = [];
  const normais = [];
  const longes = [];
  const indices = [];
  colunas.forEach((coluna, i) => linhas.forEach((linha, k) => {
    const longe = grade.distancias[coluna * grade.linhas + linha];
    const altura = grade.alturas[coluna * grade.linhas + linha];
    posicoes.push(grade.x0 + coluna * grade.passo, altura - BURACO_SOB_A_PISTA * (1 - subirSuave(3, 5, longe)), grade.z0 + linha * grade.passo);
    normais.push(...medirNormal(grade, coluna, linha));
    longes.push(longe);
    if (i === 0 || k === 0) return;
    const [a, b] = [(i - 1) * linhas.length + k - 1, i * linhas.length + k - 1];
    indices.push(a, a + 1, b, b, a + 1, b + 1);
  }));
  const geometria = new BufferGeometry();
  geometria.setAttribute('position', new BufferAttribute(new Float32Array(posicoes), 3));
  geometria.setAttribute('normal', new BufferAttribute(new Float32Array(normais), 3));
  geometria.setAttribute('longe', new BufferAttribute(new Float32Array(longes), 1));
  geometria.setIndex(indices);
  return geometria;
}

function marcarPassos(inicio, ultimo, salto) {
  const fim = Math.min(inicio + COLUNAS_POR_PEDACO, ultimo);
  const passos = [];
  for (let i = inicio; i < fim; i += salto) passos.push(i);
  return [...passos, fim];
}

/** A normal sai da grade inteira, não do pedaço: a emenda entre dois pedaços não aparece. */
function medirNormal(grade, coluna, linha) {
  const ler = (c, l) => grade.alturas[Math.max(0, Math.min(grade.colunas - 1, c)) * grade.linhas + Math.max(0, Math.min(grade.linhas - 1, l))];
  const emX = (ler(coluna - 1, linha) - ler(coluna + 1, linha)) / (2 * grade.passo);
  const emZ = (ler(coluna, linha - 1) - ler(coluna, linha + 1)) / (2 * grade.passo);
  const tamanho = Math.hypot(emX, 1, emZ);
  return [emX / tamanho, 1 / tamanho, emZ / tamanho];
}

function criarMaterial(relevoDoAsfalto, sombraLarga) {
  return vestirDeSol(new MeshLambertMaterial({ color: 0xffffff }), sombraLarga, {
    nome: 'terreno',
    uniformes: { uRelevo: { value: relevoDoAsfalto } },
    declaraNoVertice: 'attribute float longe;\nvarying float vLonge;',
    vertice: [['#include <begin_vertex>', '#include <begin_vertex>\nvLonge = longe;']],
    declaraNoFragmento: `varying float vLonge;\nuniform sampler2D uRelevo;\n${COR_DO_GRAMADO}`,
    fragmento: [['#include <map_fragment>', COR_DO_TERRENO]],
  });
}

/** A mesma conta serve pro chão e pros fios de grama: o tapete nasce na cor do que está embaixo. */
export const COR_DO_GRAMADO = /* glsl */`
vec3 lerCorDoGramado(sampler2D relevo, vec2 lugar) {
  float largo = texture2D(relevo, lugar * 0.0031).a;
  float medio = texture2D(relevo, lugar * 0.021).a;
  vec3 verde = mix(vec3(0.045, 0.085, 0.016), vec3(0.12, 0.165, 0.032), medio);
  return mix(verde, vec3(0.2, 0.175, 0.06), smoothstep(0.42, 0.72, largo) * 0.75);
}
`;

const COR_DO_TERRENO = /* glsl */`
vec3 gramado = lerCorDoGramado(uRelevo, vMundo.xz);
float tufo = texture2D(uRelevo, vMundo.xz * 0.19).b * 0.6 + texture2D(uRelevo, vMundo.xz * 0.05).a * 0.7;
gramado *= 0.55 + 0.75 * tufo;
// Beira da pista: terra batida e brita, onde o carro escapa.
float beira = 1.0 - smoothstep(8.4, 10.6, vLonge + (texture2D(uRelevo, vMundo.xz * 0.08).a - 0.5) * 3.0);
vec3 terra = vec3(0.2, 0.145, 0.095) * (0.6 + 0.7 * texture2D(uRelevo, vMundo.xz * 0.5).b);
// Morro de longe: mata fechada, mais escura e mais fria.
float mata = smoothstep(170.0, 330.0, vLonge);
vec3 copas = mix(vec3(0.02, 0.043, 0.014), vec3(0.055, 0.085, 0.024), texture2D(uRelevo, vMundo.xz * 0.034).a * 0.6 + texture2D(uRelevo, vMundo.xz * 0.11).b * 0.5);
diffuseColor.rgb = mix(mix(gramado, copas, mata), terra, beira * 0.85);
`;

/** A serra ao fundo, em três fileiras: a neblina pinta cada uma de um tom. */
function criarSerra(grade, sombraLarga) {
  const centro = { x: grade.x0 + ((grade.colunas - 1) * grade.passo) / 2, z: grade.z0 + ((grade.linhas - 1) * grade.passo) / 2 };
  const fileiras = [{ raio: 1150, altura: 90, fase: 0.4 }, { raio: 1600, altura: 190, fase: 2.1 }, { raio: 2150, altura: 330, fase: 4.4 }];
  const posicoes = [];
  const indices = [];
  fileiras.forEach((fileira) => erguerFileira(fileira, centro, posicoes, indices));
  const geometria = new BufferGeometry();
  geometria.setAttribute('position', new BufferAttribute(new Float32Array(posicoes), 3));
  geometria.setIndex(indices);
  geometria.computeVertexNormals();
  return new Mesh(geometria, new MeshLambertMaterial({ color: 0x2c3a1c }));
}

function erguerFileira({ raio, altura, fase }, centro, posicoes, indices) {
  const partes = 220;
  const degraus = [[-190, -30], [-90, 0.45], [0, 1], [130, 0.5], [260, -30]];
  const primeiro = posicoes.length / 3;
  for (let i = 0; i <= partes; i += 1) {
    const angulo = (i / partes) * Math.PI * 2;
    const pico = 0.45 + 0.26 * Math.sin(angulo * 5 + fase) + 0.17 * Math.sin(angulo * 11 + fase * 3) + 0.09 * Math.sin(angulo * 29 + fase * 7) + 0.05 * Math.sin(angulo * 61);
    degraus.forEach(([recuo, quanto], k) => {
      const torto = 26 * Math.sin(angulo * 37 + k * 2 + fase);
      const longe = raio + recuo + torto;
      const y = quanto < 0 ? quanto : Math.max(4, altura * pico * quanto + torto * 0.4 * quanto);
      posicoes.push(centro.x + Math.cos(angulo) * longe, y, centro.z + Math.sin(angulo) * longe);
      if (i === 0 || k === 0) return;
      const [a, b] = [primeiro + (i - 1) * degraus.length + k - 1, primeiro + i * degraus.length + k - 1];
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    });
  }
}
