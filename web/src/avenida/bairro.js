import { Mesh, MeshStandardMaterial, ShapeUtils, Vector2 } from 'three';
import { vestirDeSol } from '../ceu/material-com-sol.js';
import { criarMontagem } from './montagem.js';
import { criarSorteio, repetir } from './repetir.js';

const ACIMA_DO_CHAO = 0.05;
const CORES_DE_CARRO = [0xd9dbdc, 0xe9eaea, 0x8f9498, 0x1b1d20, 0x34383d, 0x6b1518, 0x1d3557, 0x9aa1a6];
const CARROS_POR_PATIO = 220;

/** As ruas do bairro e os estacionamentos com carro parado, tudo no lugar do mapa. */
export function criarBairro({ ruas, coisas }, corte, grao, sombraLarga, pecasDoCarro) {
  const material = vestirDeSol(new MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), sombraLarga, {
    nome: 'rua-do-bairro', uniformes: { uRelevo: { value: grao } },
    declaraNoVertice: 'attribute vec3 rua;\nvarying vec3 vRua;', vertice: [['#include <begin_vertex>', '#include <begin_vertex>\nvRua = rua;']],
    declaraNoFragmento: 'varying vec3 vRua;\nuniform sampler2D uRelevo;', fragmento: [['#include <map_fragment>', COR]],
  });
  const porPedaco = repartir(ruas.map(({ l, p }) => ({ largura: l, pontos: emPares(p) })), corte.regua);
  const patios = repartir(coisas.estacionamentos.filter(({ pontos }) => pontos.length >= 8).map(({ pontos }) => ({ pontos: emPares(pontos) })), corte.regua);

  function montar({ origem, numero }) {
    const montagem = criarMontagem({ position: 3, normal: 3, rua: 3 });
    (porPedaco.get(numero) ?? []).forEach((rua) => estenderRua(montagem, rua, origem));
    const carros = (patios.get(numero) ?? []).flatMap((patio) => asfaltarPatio(montagem, patio, origem, numero));
    if (montagem.isVazia()) return null;
    const malha = new Mesh(montagem.terminar(), material);
    malha.receiveShadow = true;
    return [malha, ...repetir(pecasDoCarro.slice(0, 3), carros)];
  }

  function lerAltura(x, z, dica) {
    const { s, d, indice } = corte.regua.localizar(x, z, dica);
    return { y: corte.lerAlturaDeFora(x, z, s, d) + ACIMA_DO_CHAO, indice };
  }

  function estenderRua(montagem, { largura, pontos }, origem) {
    let anterior = null;
    let andado = 0;
    pontos.forEach((ponto, i) => {
      const [antes, depois] = [pontos[Math.max(0, i - 1)], pontos[Math.min(pontos.length - 1, i + 1)]];
      const direcao = depois.clone().sub(antes).normalize();
      if (i > 0) andado += ponto.distanceTo(pontos[i - 1]);
      const beiras = [-1, 1].map((lado) => {
        const [x, z] = [ponto.x - direcao.y * lado * (largura / 2), ponto.y + direcao.x * lado * (largura / 2)];
        return montagem.ponto([x - origem.x, lerAltura(x, z, null).y - origem.y, z - origem.z], [0, 1, 0], [(lado * largura) / 2, largura, andado]);
      });
      if (anterior) montagem.quadro(anterior[1], anterior[0], beiras[1], beiras[0]);
      anterior = beiras;
    });
  }

  /** O chão do pátio e as vagas, alinhadas com o lado mais comprido dele. */
  function asfaltarPatio(montagem, { pontos }, origem, numero) {
    const cantos = pontos[0].equals(pontos.at(-1)) ? pontos.slice(0, -1) : pontos;
    if (cantos.length < 3) return [];
    const emOrdem = ShapeUtils.isClockWise(cantos) ? [...cantos].reverse() : cantos;
    const primeiro = emOrdem.map(({ x, y: z }) => montagem.ponto([x - origem.x, lerAltura(x, z, null).y - 0.01 - origem.y, z - origem.z], [0, 1, 0], [0, 0, 0]))[0];
    ShapeUtils.triangulateShape(emOrdem, []).forEach(([a, b, c]) => montagem.triangulo(primeiro + a, primeiro + c, primeiro + b));
    return estacionar(emOrdem, origem, criarSorteio(numero + 900));
  }

  function estacionar(cantos, origem, sorteio) {
    const rumo = acharRumoMaisComprido(cantos);
    const [aoLongo, pro] = [new Vector2(Math.cos(rumo), Math.sin(rumo)), new Vector2(-Math.sin(rumo), Math.cos(rumo))];
    const us = cantos.map((canto) => canto.dot(aoLongo));
    const vs = cantos.map((canto) => canto.dot(pro));
    const carros = [];
    for (let v = Math.min(...vs) + 3.5, fileira = 0; v < Math.max(...vs) - 3; v += fileira % 2 ? 11.5 : 5.2, fileira += 1) {
      for (let u = Math.min(...us) + 2; u < Math.max(...us) - 2 && carros.length < CARROS_POR_PATIO; u += 2.65) {
        const lugar = aoLongo.clone().multiplyScalar(u).addScaledVector(pro, v);
        if (sorteio() > 0.62 || !isDentro(lugar, cantos)) continue;
        carros.push({ x: lugar.x - origem.x, y: lerAltura(lugar.x, lugar.y, null).y - origem.y, z: lugar.y - origem.z, giro: -rumo + (sorteio() < 0.5 ? 0 : Math.PI), cor: CORES_DE_CARRO[Math.floor(sorteio() * CORES_DE_CARRO.length)] });
      }
    }
    return carros;
  }

  return { montar };
}

function emPares(decimetros) {
  return Array.from({ length: decimetros.length / 2 }, (_, i) => new Vector2(decimetros[i * 2] / 10, decimetros[i * 2 + 1] / 10));
}

/** Cada coisa vai pro pedaço da avenida (240 m) em que cai o meio dela. */
function repartir(lista, regua) {
  const porPedaco = new Map();
  lista.forEach((coisa) => {
    const meio = coisa.pontos[coisa.pontos.length >> 1];
    const numero = Math.floor(regua.localizar(meio.x, meio.y).indice / 120);
    porPedaco.set(numero, [...(porPedaco.get(numero) ?? []), coisa]);
  });
  return porPedaco;
}

function acharRumoMaisComprido(cantos) {
  let [maior, rumo] = [0, 0];
  cantos.forEach((a, i) => {
    const b = cantos[(i + 1) % cantos.length];
    const tamanho = a.distanceTo(b);
    if (tamanho > maior) [maior, rumo] = [tamanho, Math.atan2(b.y - a.y, b.x - a.x)];
  });
  return rumo;
}

function isDentro(ponto, cantos) {
  let dentro = false;
  for (let i = 0, k = cantos.length - 1; i < cantos.length; k = i, i += 1) {
    const [a, b] = [cantos[i], cantos[k]];
    if ((a.y > ponto.y) !== (b.y > ponto.y) && ponto.x < ((b.x - a.x) * (ponto.y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro;
  }
  return dentro;
}

const COR = /* glsl */`
vec4 grao = texture2D(uRelevo, vMundo.xz * 0.42);
float mancha = texture2D(uRelevo, vMundo.xz * 0.019).a;
diffuseColor.rgb = mix(vec3(0.21, 0.198, 0.178), vec3(0.32, 0.3, 0.265), mancha) * (0.72 + 0.4 * grao.b);
float beira = vRua.y * 0.5 - abs(vRua.x);
if (vRua.y > 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.4, 0.385, 0.35) * (0.8 + 0.3 * grao.b), 1.0 - smoothstep(0.18, 0.24, beira));
`;
