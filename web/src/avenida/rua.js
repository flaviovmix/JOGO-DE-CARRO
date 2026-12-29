import { Mesh, MeshStandardMaterial } from 'three';
import { vestirDeSol } from '../ceu/material-com-sol.js';
import { DECLARA_MOLHADO } from '../realismo/molhado.js';
import { CLAREAR_NO_TUNEL, LUZ_DO_TUNEL } from './luz-do-tunel.js';
import { criarMontagem } from './montagem.js';

const CODIGO = { pista: 0, brt: 1, meio: 2, calcada: 3 };
const SEPARADOR_ATE = 1.5; //     m: canteiro mais estreito que isso é de concreto
const MEIO_FIO = 0.15;
const DEGRAU_QUE_PEDE_MURO = 0.3;
const MURETA = 0.82;
const LARGO_DEMAIS_PRA_MURO = 3.2; // m: canteiro mais largo que isso é talude de grama
const ALTO_QUE_PEDE_BEIRA = 0.7;

/** Monta a rua inteira de um pedaço (asfalto, faixa do BRT, canteiros e calçadas) numa malha só. */
export function criarFabricaDeRua(corte, grao, sombraLarga, luzDoTunel) {
  const material = criarMaterialDaRua(grao, sombraLarga, luzDoTunel);
  const concreto = vestirDeSol(new MeshStandardMaterial({ color: 0xa8a297, roughness: 0.9 }), sombraLarga, {
    nome: 'muro-da-avenida', uniformes: { uRelevo: { value: grao } }, declaraNoFragmento: 'uniform sampler2D uRelevo;',
    fragmento: [['#include <map_fragment>', MURO_MANCHADO], ['#include <normal_fragment_maps>', REBOCO]],
  });

  function montar({ de, ate, origem }) {
    const montagem = criarMontagem({ position: 3, normal: 3, faixa: 4, jeito: 2 });
    corte.tiras.forEach((tira) => estenderTira(montagem, corte, tira, de, ate, origem));
    const rua = new Mesh(montagem.terminar(), material);
    rua.receiveShadow = true;
    return [rua, montarMuros(de, ate, origem)].filter(Boolean);
  }

  /** Onde duas pistas vizinhas ficam em alturas diferentes (viaduto, corredor rebaixado) e na beira de fora dele, mureta. */
  function montarMuros(de, ate, origem) {
    const montagem = criarMontagem({ position: 3, normal: 3 });
    for (let i = de; i < ate; i += 1) {
      if (corte.tunel[i] || corte.tunel[i + 1]) continue;
      corte.tiras.filter(({ tipo }) => tipo === 'meio').forEach((tira) => erguerNoDegrau(montagem, corte, tira, i, origem));
      [-1, 1].forEach((lado) => erguerNaBeira(montagem, corte, lado, i, origem));
    }
    if (montagem.isVazia()) return null;
    const muro = new Mesh(montagem.terminar(), concreto);
    muro.receiveShadow = true;
    return muro;
  }

  return { montar, material, concreto };
}

function estenderTira(montagem, { regua, tiras, tunel }, tira, de, ate, origem) {
  const colunas = tira.tipo === 'pista' || tira.tipo === 'brt' ? 2 : 4;
  let anterior = null;
  for (let i = de; i <= ate; i += 1) {
    const largura = (tira.direita[i] - tira.esquerda[i]) / 100;
    const existe = largura > 0.04 && !(tunel[i] && tira.tipo !== 'pista');
    const fileira = existe ? porFileira(montagem, regua.pontos[i], tira, i, colunas, origem) : null;
    if (anterior && fileira) for (let c = 1; c < colunas; c += 1) montagem.quadro(anterior[c - 1], anterior[c], fileira[c - 1], fileira[c]);
    anterior = fileira;
  }
  return tiras;
}

/** Os pontos de uma tira atravessada: as duas bordas e, no canteiro, o topo do meio-fio de cada lado. */
function porFileira(montagem, ponto, tira, i, colunas, origem) {
  const [esquerda, direita] = [tira.esquerda[i] / 100, tira.direita[i] / 100];
  const [altoNaEsquerda, altoNaDireita] = [tira.altoNaEsquerda[i] / 100, tira.altoNaDireita[i] / 100];
  const largura = direita - esquerda;
  const fio = Math.min(MEIO_FIO, largura / 3);
  const bordas = colunas === 2
    ? [[esquerda, altoNaEsquerda, 0], [direita, altoNaDireita, 0]]
    : [[esquerda, altoNaEsquerda - tira.sobeNaEsquerda[i] / 100, -0.6], [esquerda + fio, altoNaEsquerda, 0], [direita - fio, altoNaDireita, 0], [direita, altoNaDireita - tira.sobeNaDireita[i] / 100, 0.6]];
  const [sen, cos] = [Math.sin(ponto.rumo), Math.cos(ponto.rumo)];
  const codigo = tira.tipo === 'meio' && largura < SEPARADOR_ATE ? CODIGO.calcada : CODIGO[tira.tipo];
  return bordas.map(([d, alto, tomba]) => montagem.ponto(
    [ponto.x + cos * d - origem.x, ponto.y + alto - origem.y, ponto.z + sen * d - origem.z],
    normalizar([cos * tomba, 1, sen * tomba]),
    [d - esquerda, largura, ponto.s, tira.faixas[i]],
    [codigo, tira.cortada[i]],
  ));
}

function normalizar([x, y, z]) {
  const tamanho = Math.hypot(x, y, z);
  return [x / tamanho, y / tamanho, z / tamanho];
}

/** O separador estreito entre duas pistas: se um lado dele é bem mais alto, vira muro com mureta em cima. */
function erguerNoDegrau(montagem, { regua }, tira, i, origem) {
  const lados = [i, i + 1].map((linha) => {
    const [esquerda, direita] = [(tira.altoNaEsquerda[linha] - tira.sobeNaEsquerda[linha]) / 100, (tira.altoNaDireita[linha] - tira.sobeNaDireita[linha]) / 100];
    const isAltoNaDireita = direita > esquerda;
    const largura = (tira.direita[linha] - tira.esquerda[linha]) / 100;
    return { ponto: regua.pontos[linha], largura, d: (isAltoNaDireita ? tira.direita : tira.esquerda)[linha] / 100 + (isAltoNaDireita ? -0.2 : 0.2), menor: Math.min(esquerda, direita), maior: Math.max(esquerda, direita) };
  });
  if (lados.some(({ menor, maior, largura }) => maior - menor < DEGRAU_QUE_PEDE_MURO || largura > LARGO_DEMAIS_PRA_MURO || largura < 0.05)) return;
  porMureta(montagem, lados, origem);
}

/** A beira de fora do viaduto: do chão lá embaixo até a mureta. */
function erguerNaBeira(montagem, corte, lado, i, origem) {
  const lados = [i, i + 1].map((linha) => {
    const ponto = corte.regua.pontos[linha];
    const tira = lado < 0 ? corte.tiras[0] : corte.tiras.at(-1);
    const d = (lado < 0 ? tira.esquerda : tira.direita)[linha] / 100;
    const maior = (lado < 0 ? tira.altoNaEsquerda : tira.altoNaDireita)[linha] / 100;
    const [x, z] = [ponto.x + Math.cos(ponto.rumo) * d, ponto.z + Math.sin(ponto.rumo) * d];
    return { ponto, d, maior, menor: Math.min(maior, corte.lerAlturaDeFora(x, z, ponto.s, d) - ponto.y) };
  });
  if (lados.some(({ menor, maior }) => maior - menor < ALTO_QUE_PEDE_BEIRA)) return;
  porMureta(montagem, lados, origem);
}

/** Mureta de 25 cm: as duas faces e o tampo. */
function porMureta(montagem, lados, origem) {
  const beira = (lado, d, alto) => {
    const { ponto } = lado;
    return [ponto.x + Math.cos(ponto.rumo) * d - origem.x, ponto.y + alto - origem.y, ponto.z + Math.sin(ponto.rumo) * d - origem.z];
  };
  const { rumo } = lados[0].ponto;
  const praDireita = [Math.cos(rumo), 0, Math.sin(rumo)];
  const praEsquerda = praDireita.map((valor) => -valor);
  const [a, b] = lados;
  const [d0, d1] = [a.d - 0.12, a.d + 0.13];
  montagem.retangulo([beira(a, d1, a.menor - 0.3), beira(b, d1, b.menor - 0.3), beira(a, d1, a.maior + MURETA), beira(b, d1, b.maior + MURETA)], praDireita);
  montagem.retangulo([beira(b, d0, b.menor - 0.3), beira(a, d0, a.menor - 0.3), beira(b, d0, b.maior + MURETA), beira(a, d0, a.maior + MURETA)], praEsquerda);
  montagem.retangulo([beira(a, d0, a.maior + MURETA), beira(a, d1, a.maior + MURETA), beira(b, d0, b.maior + MURETA), beira(b, d1, b.maior + MURETA)], [0, 1, 0]);
}

function criarMaterialDaRua(grao, sombraLarga, luzDoTunel) {
  const material = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 });
  return vestirDeSol(material, sombraLarga, {
    nome: 'rua-da-avenida',
    uniformes: { uRelevo: { value: grao }, ...luzDoTunel.uniformes },
    declaraNoVertice: 'attribute vec4 faixa;\nattribute vec2 jeito;\nvarying vec4 vFaixa;\nvarying vec2 vJeito;',
    vertice: [['#include <begin_vertex>', '#include <begin_vertex>\nvFaixa = faixa;\nvJeito = jeito;']],
    declaraNoFragmento: DECLARA + DECLARA_MOLHADO + LUZ_DO_TUNEL,
    fragmento: [
      ['#include <map_fragment>', COR],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor = aspereza;'],
      ['#include <normal_fragment_maps>', NORMAL],
      ['#include <opaque_fragment>', `outgoingLight = espelhar(outgoingLight, vMundo, graoNoMundo.xz, quantoMolha, poca);\n${CLAREAR_NO_TUNEL}`],
    ],
  });
}

const MURO_MANCHADO = /* glsl */`
float escorrido = texture2D(uRelevo, vec2((vMundo.x + vMundo.z) * 0.11, vMundo.y * 0.02)).a;
float sujo = texture2D(uRelevo, vec2((vMundo.x + vMundo.z) * 0.9, vMundo.y * 0.7)).b;
diffuseColor.rgb *= (0.5 + 0.7 * escorrido) * (0.8 + 0.35 * sujo);
`;

/** O reboco da mureta: o mesmo grão do asfalto, posto em pé. */
const REBOCO = /* glsl */`
vec2 emPe = texture2D(uRelevo, vec2(vMundo.x + vMundo.z, vMundo.y) * 0.7).rg - 0.5;
normal = normalize(normal + (viewMatrix * vec4(emPe.x, emPe.y, -emPe.x, 0.0)).xyz * 0.9 * uNormais / (1.0 + length(vMundo - cameraPosition) * 0.05));
`;

/** O chão do canteiro e os fios de grama leem a mesma conta: o fio nasce na cor do que está embaixo. */
export const COR_DO_GRAMADO_DA_AVENIDA = /* glsl */`
vec3 lerCorDoGramado(sampler2D relevo, vec2 lugar) {
  float largo = texture2D(relevo, lugar * 0.0071).a;
  float medio = texture2D(relevo, lugar * 0.043).a;
  vec3 verde = mix(vec3(0.088, 0.128, 0.026), vec3(0.185, 0.225, 0.062), medio);
  return mix(verde, vec3(0.3, 0.25, 0.12), smoothstep(0.44, 0.72, largo) * 0.6);
}
`;

const DECLARA = /* glsl */`
varying vec4 vFaixa;
varying vec2 vJeito;
uniform sampler2D uRelevo;

float traco(float distancia, float meiaLargura) {
  float borda = fwidth(distancia) + 0.003;
  return (1.0 - smoothstep(meiaLargura - borda, meiaLargura + borda, abs(distancia))) * min(1.0, meiaLargura * 3.0 / borda);
}

vec3 corDoAsfaltoDaRua(vec2 lugar, vec4 grao, float larga, float naFaixa) {
  float mancha = texture2D(uRelevo, lugar * 0.013).a;
  float remendo = texture2D(uRelevo, lugar * vec2(0.047, 0.051)).a;
  vec3 cor = mix(vec3(0.235, 0.218, 0.193), vec3(0.355, 0.33, 0.29), mancha) * (0.72 + 0.42 * grao.b);
  cor *= mix(1.0, 0.86, smoothstep(0.6, 0.63, remendo) * 0.7);
  // Dois trilhos mais lisos por faixa, onde o pneu passa, e o óleo no meio.
  float trilho = exp(-pow((abs(naFaixa - 0.5) - 0.23) / 0.09, 2.0));
  float oleo = exp(-pow((naFaixa - 0.5) / 0.09, 2.0));
  return cor * (1.0 - 0.13 * trilho - 0.2 * oleo * larga);
}

${COR_DO_GRAMADO_DA_AVENIDA}

vec3 corDoConcreto(vec2 lugar, vec4 grao, vec3 claro) {
  float mancha = texture2D(uRelevo, lugar * 0.031).a;
  return claro * (0.68 + 0.5 * mancha) * (0.86 + 0.22 * grao.b);
}
`;

const COR = /* glsl */`
vec2 lugar = vMundo.xz;
vec4 grao = texture2D(uRelevo, lugar * 0.42);
float codigo = floor(vJeito.x + 0.5);
float daEsquerda = vFaixa.x;
float daDireita = vFaixa.y - vFaixa.x;
float daBeira = min(daEsquerda, daDireita);
float metros = vFaixa.z;
float ladoNoTunel = daEsquerda - vFaixa.y * 0.5;
float alturaNoTunel = 0.0;
float quantasFaixas = max(1.0, floor(vFaixa.w + 0.5));
float largoDaFaixa = (vFaixa.y - 0.9) / quantasFaixas;
float emFaixas = (daEsquerda - 0.45) / largoDaFaixa;
float aspereza = 0.9;
float relevoForte = 1.0;
vec3 asfalto = corDoAsfaltoDaRua(lugar, grao, 1.0, fract(emFaixas));

if (codigo < 0.5) {
  float beiras = traco(daBeira - 0.32, 0.065);
  float entre = traco((fract(emFaixas + 0.5) - 0.5) * largoDaFaixa, 0.06) * step(0.5, emFaixas) * step(emFaixas, quantasFaixas - 0.5);
  float tracejada = entre * step(fract(metros / 12.0), 0.334);
  float tinta = max(beiras, tracejada) * (0.5 + 0.5 * smoothstep(0.15, 0.5, grao.b * 0.5 + texture2D(uRelevo, lugar * 0.09).a * 0.6));
  asfalto = mix(asfalto, vec3(0.72, 0.71, 0.67), tinta);
  aspereza = 0.88 - 0.15 * tinta;
} else if (codigo < 1.5) {
  // O corredor do BRT é de placas de concreto claro, com a junta a cada cinco metros e o rastro do pneu.
  asfalto = corDoConcreto(lugar, grao, vec3(0.54, 0.51, 0.455));
  asfalto *= 1.0 - 0.45 * traco((fract(metros / 5.0) - 0.5) * 5.0, 0.02);
  float rastro = exp(-pow((abs(mod(daEsquerda, 3.5) - 1.75) - 0.95) / 0.3, 2.0));
  asfalto *= 1.0 - 0.2 * rastro;
  // O bloco escuro que separa o corredor da pista dos carros.
  float separador = step(daDireita, 0.34) + step(daEsquerda, 0.2);
  asfalto = mix(asfalto, vec3(0.1, 0.095, 0.088), min(1.0, separador) * (0.7 + 0.3 * step(0.25, fract(metros / 1.2))));
} else {
  float meioFio = 1.0 - smoothstep(0.14, 0.17, daBeira);
  vec3 topo;
  if (codigo < 2.5) {
    topo = lerCorDoGramado(uRelevo, lugar) * (0.6 + 0.75 * texture2D(uRelevo, lugar * 0.27).b);
    float terra = (1.0 - smoothstep(0.2, 0.75, daBeira)) * texture2D(uRelevo, lugar * 0.12).a;
    topo = mix(topo, vec3(0.23, 0.17, 0.105), terra);
    aspereza = 1.0;
  } else {
    topo = corDoConcreto(lugar, grao, vec3(0.38, 0.365, 0.335));
    float junta = max(traco((fract(metros / 1.5) - 0.5) * 1.5, 0.012), traco((fract(daEsquerda / 1.5) - 0.5) * 1.5, 0.012));
    topo *= 1.0 - 0.35 * junta;
  }
  vec3 guia = corDoConcreto(lugar, grao, vec3(0.42, 0.4, 0.37)) * (1.0 - 0.5 * traco((fract(metros) - 0.5), 0.015));
  topo = mix(topo, guia, meioFio);
  asfalto = mix(topo, asfalto, smoothstep(0.35, 0.65, vJeito.y));
  relevoForte = mix(1.6, 1.0, vJeito.y);
}
// A água segura a luz dentro do asfalto: molhado, ele escurece. A grama só fica um pouco mais funda; o túnel é seco.
bool isGramado = codigo > 1.5 && codigo < 2.5;
float encharca = uMolhado * (1.0 - medirEscuro(metros));
float quantoMolha = isGramado ? 0.0 : encharca;
float poca = medirPoca(lugar) * quantoMolha;
diffuseColor.rgb = asfalto * mix(1.0, isGramado ? 0.72 : mix(0.46, 0.34, poca), encharca);
aspereza = mix(aspereza, mix(0.33, 0.07, poca), quantoMolha);
`;

const NORMAL = /* glsl */`
float perto = 1.0 / (1.0 + length(vMundo - cameraPosition) * 0.05);
vec3 graoNoMundo = vec3((grao.r - 0.5) * 1.5, 0.0, (grao.g - 0.5) * 1.5) * perto * relevoForte * uNormais * mix(1.0, mix(0.5, 0.07, poca), quantoMolha);
graoNoMundo.xz += abrirAneis(lugar) * 0.16 * uChuva * quantoMolha * perto * step(length(vMundo - cameraPosition), 45.0) * uNormais;
normal = normalize(normal + (viewMatrix * vec4(graoNoMundo, 0.0)).xyz);
`;
