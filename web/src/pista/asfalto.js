import { MeshStandardMaterial } from 'three';
import { vestirDeSol } from '../ceu/material-com-sol.js';

/** O asfalto da pista e o da área de derrapar: o mesmo grão, com pinturas diferentes. */
export function criarAsfaltoDaPista(relevo, sombraLarga, { meiaLargura, largadaEm }) {
  return criarAsfalto(relevo, sombraLarga, 'asfalto-da-pista', PINTURA_DA_PISTA, {
    uMeiaLargura: { value: meiaLargura }, uLargadaEm: { value: largadaEm },
  });
}

export function criarAsfaltoDaArea(relevo, sombraLarga, { linhaDosCones, circulos }) {
  return criarAsfalto(relevo, sombraLarga, 'asfalto-da-area', PINTURA_DA_AREA, {
    uLinhaDosCones: { value: linhaDosCones }, uCirculos: { value: [circulos.d, circulos.s, ...circulos.raios] },
  });
}

function criarAsfalto(relevo, sombraLarga, nome, pintura, uniformes) {
  const material = new MeshStandardMaterial({ color: 0x55565a, roughness: 0.9, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  return vestirDeSol(material, sombraLarga, {
    nome,
    uniformes: { uRelevo: { value: relevo }, ...uniformes },
    declaraNoVertice: 'attribute vec2 pista;\nvarying vec2 vPista;',
    vertice: [['#include <begin_vertex>', '#include <begin_vertex>\nvPista = pista;']],
    declaraNoFragmento: DECLARA + pintura,
    fragmento: [
      ['#include <map_fragment>', COR],
      ['#include <roughnessmap_fragment>', ASPEREZA],
      ['#include <normal_fragment_maps>', NORMAL],
    ],
  });
}

const DECLARA = /* glsl */`
varying vec2 vPista;
uniform sampler2D uRelevo;

float faixaPintada(float distancia, float centro, float meiaLargura) {
  float borda = fwidth(distancia) + 0.004;
  return (1.0 - smoothstep(meiaLargura - borda, meiaLargura + borda, abs(distancia - centro))) * min(1.0, meiaLargura * 3.0 / borda);
}

float xadrez(vec2 lugar) {
  vec2 casa = floor(lugar);
  return mod(casa.x + casa.y, 2.0);
}
`;

const PINTURA_DA_PISTA = /* glsl */`
uniform float uMeiaLargura;
uniform float uLargadaEm;

// Devolve a cor da tinta e, no alfa, quanto dela aparece.
vec4 pintar(vec2 p) {
  float bordas = faixaPintada(abs(p.x), uMeiaLargura - 0.28, 0.1);
  float adiante = p.y - uLargadaEm - 4.0;
  float largada = faixaPintada(adiante, 0.0, 0.9) * step(abs(p.x), uMeiaLargura - 0.4);
  vec3 cor = mix(vec3(0.75), vec3(mix(0.02, 0.8, xadrez(vec2(p.x, adiante) / 0.6 + 40.0))), step(0.01, largada));
  // As marcas do grid: um colchete a cada 8 metros, alternando o lado.
  float vaga = floor(-adiante / 8.0);
  float naVaga = -adiante - vaga * 8.0;
  float ladoDaVaga = p.x * (mod(vaga, 2.0) * 2.0 - 1.0);
  float grid = step(0.0, vaga) * step(vaga, 2.0) * step(1.4, ladoDaVaga) * step(ladoDaVaga, 4.4) * faixaPintada(naVaga, 1.2, 0.07);
  return vec4(cor, max(max(bordas, largada), grid));
}

// Borracha: dois trilhos escuros por onde os carros passam, falhados pelo grão largo.
float lerBorracha(vec2 p, float falha) {
  float meio = sin(p.y * 0.0137) * 2.4;
  float trilho = exp(-pow((abs(p.x - meio) - 0.8) / 0.5, 2.0));
  return trilho * smoothstep(0.3, 0.8, falha);
}
`;

const PINTURA_DA_AREA = /* glsl */`
uniform float uLinhaDosCones;
uniform float uCirculos[4];

vec4 pintar(vec2 p) {
  float linha = faixaPintada(p.x, uLinhaDosCones, 0.08) * step(188.0, p.y) * step(p.y, 412.0);
  float doMeio = length(p - vec2(uCirculos[0], uCirculos[1]));
  float circulos = max(faixaPintada(doMeio, uCirculos[2], 0.1), faixaPintada(doMeio, uCirculos[3], 0.1));
  float moldura = max(faixaPintada(p.x, -127.0, 0.1), max(faixaPintada(p.y, 151.0, 0.1), faixaPintada(p.y, 449.0, 0.1)));
  vec3 cor = mix(vec3(0.8), vec3(0.85, 0.5, 0.02), step(0.01, linha));
  return vec4(cor, max(max(linha, circulos), moldura));
}

// Riscos de quem já derrapou ali: arcos soltos em volta dos círculos e do zigue-zague.
float lerBorracha(vec2 p, float falha) {
  float doMeio = length(p - vec2(uCirculos[0], uCirculos[1]));
  float roda = exp(-pow((doMeio - uCirculos[2] - 3.4) / 1.5, 2.0)) + exp(-pow((doMeio - uCirculos[3] + 4.2) / 1.3, 2.0)) * 0.7;
  float onda = exp(-pow((p.x - uLinhaDosCones - 5.0 * sin((p.y - 200.0) * 0.1257)) / 1.1, 2.0)) * step(180.0, p.y) * step(p.y, 420.0);
  return (roda + onda * 0.8) * smoothstep(0.35, 0.75, falha);
}
`;

const COR = /* glsl */`
vec4 grao = texture2D(uRelevo, vMundo.xz * 0.42);
vec4 mancha = texture2D(uRelevo, vMundo.xz * 0.011);
vec4 remendo = texture2D(uRelevo, vMundo.xz * 0.063);
float distanciaDaCamera = length(vMundo - cameraPosition);
vec3 corDaPista = diffuseColor.rgb * (0.62 + 0.5 * grao.b) * (0.7 + 0.6 * mancha.a) * (0.88 + 0.24 * remendo.a);
float borracha = lerBorracha(vPista, texture2D(uRelevo, vec2(vPista.x * 0.05, vPista.y * 0.006)).a);
corDaPista *= 1.0 - 0.55 * clamp(borracha, 0.0, 1.0);
vec4 tinta = pintar(vPista);
float gasto = smoothstep(0.12, 0.5, grao.b * 0.6 + remendo.a * 0.5);
diffuseColor.rgb = mix(corDaPista, tinta.rgb, tinta.a * (0.55 + 0.45 * gasto));
`;

const ASPEREZA = /* glsl */`
float roughnessFactor = roughness * (0.8 + 0.25 * grao.b) - 0.16 * clamp(borracha, 0.0, 1.0) - 0.12 * tinta.a;
`;

const NORMAL = /* glsl */`
float perto = 1.0 / (1.0 + distanciaDaCamera * 0.05);
vec3 graoNoMundo = vec3((grao.r - 0.5) * 1.3, 0.0, (grao.g - 0.5) * 1.3) * perto * (1.0 - 0.6 * tinta.a);
normal = normalize(normal + (viewMatrix * vec4(graoNoMundo, 0.0)).xyz);
`;
