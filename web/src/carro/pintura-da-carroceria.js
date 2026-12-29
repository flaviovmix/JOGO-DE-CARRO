import { Color, DoubleSide, MeshPhysicalMaterial } from 'three';
import { vestirDeSol } from '../ceu/material-com-sol.js';
import { EIXO_DA_FRENTE, EIXO_DE_TRAS, RAIO_DO_PARALAMA, RODA } from './medidas.js';

/**
 * A lataria é lisa; tudo o que se vê nela (vidro, farol, friso, faixa, grade) é desenhado por conta,
 * no lugar exato, e continua nítido de qualquer distância. `aceso` leva o freio, o farol e a ré.
 */
export function criarPinturaDaCarroceria(sombraLarga, { cor, faixa, filete }) {
  const material = new MeshPhysicalMaterial({ color: cor, roughness: 0.42, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.035, side: DoubleSide });
  const uniformes = {
    uFaixa: { value: new Color(faixa) }, uFilete: { value: new Color(filete) },
    uFreio: { value: 0 }, uFarol: { value: 1 }, uRe: { value: 0 }, uAlturaDoChao: { value: 0 },
  };
  vestirDeSol(material, sombraLarga, {
    nome: 'carroceria',
    uniformes,
    declaraNoVertice: 'varying vec3 vCarro;\nvarying vec3 vNormalDoCarro;\nvarying mat3 vDoCarroPraVista;',
    vertice: [['#include <begin_vertex>', '#include <begin_vertex>\nvCarro = position;\nvNormalDoCarro = normal;\nvDoCarroPraVista = normalMatrix;']],
    declaraNoFragmento: DECLARA + GOTAS,
    fragmento: [
      ['#include <map_fragment>', DESENHO],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, asperezaDaPeca, quantoDaPeca);'],
      ['#include <clearcoat_normal_fragment_maps>', MOLHAR],
      ['#include <emissivemap_fragment>', 'totalEmissiveRadiance += luzDaPeca;'],
      ['#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= 1.0 - quantoDaPeca * smoothstep(0.2, 0.6, asperezaDaPeca);'],
      ['#include <opaque_fragment>', 'outgoingLight *= escuroDeBaixo;\n#include <opaque_fragment>'],
    ],
  });
  return { material, uniformes };
}

const emGlsl = (valor) => valor.toFixed(4);

const DECLARA = /* glsl */`
#define ALTURA_DO_CHAO uAlturaDoChao
varying vec3 vCarro;
varying vec3 vNormalDoCarro;
uniform vec3 uFaixa;
uniform vec3 uFilete;
uniform float uFreio;
uniform float uFarol;
uniform float uRe;
uniform float uAlturaDoChao;

// Distância até um quadrilátero de quatro cantos em volta: negativa por dentro.
float medirQuadro(vec2 p, vec2 a, vec2 b, vec2 c, vec2 d, float quina) {
  vec2 cantos[4];
  cantos[0] = a; cantos[1] = b; cantos[2] = c; cantos[3] = d;
  float perto = dot(p - a, p - a);
  float lado = 1.0;
  for (int i = 0; i < 4; i++) {
    vec2 vi = cantos[i];
    vec2 vj = cantos[(i + 3) % 4];
    vec2 e = vj - vi;
    vec2 w = p - vi;
    vec2 ate = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0);
    perto = min(perto, dot(ate, ate));
    bvec3 cruza = bvec3(p.y >= vi.y, p.y < vj.y, e.x * w.y > e.y * w.x);
    if (all(cruza) || all(not(cruza))) lado = -lado;
  }
  return lado * sqrt(perto) - quina;
}

float medirCaixa(vec2 p, vec2 meio, vec2 metade, float quina) {
  vec2 q = abs(p - meio) - metade + quina;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - quina;
}

float cheio(float distancia) {
  float borda = max(fwidth(distancia), 0.0004);
  return 1.0 - smoothstep(-borda, borda, distancia);
}

float risco(float distancia, float grossura) {
  float borda = max(fwidth(distancia), 0.0004);
  return (1.0 - smoothstep(grossura - borda, grossura + borda, abs(distancia))) * min(1.0, grossura * 2.5 / borda);
}
`;

const GOTAS = /* glsl */`
varying mat3 vDoCarroPraVista;
uniform float uMolhado;
uniform float uTempo;

vec3 sortearGotaDoCarro(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.103, 0.0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yzz) * q.zyx);
}

// Gotas de um tamanho: xy é o tombo da água naquele ponto, z diz se tem gota ali.
vec3 porGotas(vec2 p, float porMetro, float escorre) {
  vec2 grade = p * porMetro;
  float coluna = floor(grade.x);
  grade.y += uTempo * escorre * sortearGotaDoCarro(vec2(coluna, 7.0)).x;
  vec3 sorte = sortearGotaDoCarro(vec2(coluna, floor(grade.y)));
  float raio = (0.14 + 0.3 * sorte.z) * step(0.35, sorte.x);
  vec2 ate = (fract(grade) - 0.5 - (sorte.yz - 0.5) * (1.0 - 2.0 * raio)) / max(raio, 0.001);
  float longe = length(ate);
  float some = 1.0 - smoothstep(0.35, 0.9, fwidth(grade.x) / max(raio, 0.001)); // de longe a gota é menor que o ponto da tela
  return vec3(ate * longe, 1.0 - smoothstep(0.85, 1.0, longe)) * step(0.01, raio) * some;
}
`;

/** A água em gotas na lataria: é relevo, então vive no mapa de normais. O verniz tem a normal dele, e a gota mexe nas duas. */
const MOLHAR = /* glsl */`
#include <clearcoat_normal_fragment_maps>
if (uMolhado * uNormais > 0.5 && gl_FrontFacing) {
  vec3 praOnde = abs(vNormalDoCarro);
  bool isDeitada = praOnde.y > 0.55;
  bool isDoLado = !isDeitada && praOnde.x > praOnde.z;
  vec2 naChapa = isDeitada ? vCarro.xz : isDoLado ? vCarro.zy : vCarro.xy;
  vec3 miudas = porGotas(naChapa, 58.0, 0.0);
  vec3 grossas = porGotas(naChapa + 5.3, 27.0, isDeitada ? 0.0 : 2.6);
  vec3 gota = grossas.z > 0.02 ? grossas : miudas;
  vec3 tombo = isDeitada ? vec3(gota.x, 0.0, gota.y) : isDoLado ? vec3(0.0, gota.y, gota.x) : vec3(gota.xy, 0.0);
  vec3 daGota = vDoCarroPraVista * tombo * gota.z * 1.5;
  normal = normalize(normal + daGota);
  clearcoatNormal = normalize(clearcoatNormal + daGota);
  // A gota é uma lente: a borda dela escurece o que está embaixo.
  diffuseColor.rgb *= 1.0 - 0.42 * gota.z * smoothstep(0.25, 0.95, length(gota.xy));
}
`;

const RECORTAR_AS_RODAS = /* glsl */`
vec3 c = vCarro;
float xis = abs(c.x);
float ateARoda = min(length(vec2(c.z - (${emGlsl(EIXO_DA_FRENTE)}), c.y - ${emGlsl(RODA.raio)})), length(vec2(c.z - ${emGlsl(EIXO_DE_TRAS)}, c.y - ${emGlsl(RODA.raio)}))) - ${emGlsl(RAIO_DO_PARALAMA)};
if (ateARoda < 0.0 && xis > 0.5 && c.z > -1.85 && c.z < 1.8) discard;
`;

const DESENHO = /* glsl */`
${RECORTAR_AS_RODAS}
bool isFrente = c.z < -0.9 && vNormalDoCarro.z < -0.32;
bool isTraseira = c.z > 1.42 && vNormalDoCarro.z > 0.3;
bool isLado = !isFrente && !isTraseira && abs(vNormalDoCarro.x) > 0.45;
vec2 deFrente = vec2(xis, c.y);
vec2 deLado = vec2(c.z, c.y);
vec2 deCima = vec2(xis, c.z);

vec3 corDaPeca = vec3(0.012, 0.013, 0.016);
vec3 luzDaPeca = vec3(0.0);
float asperezaDaPeca = 0.06;
float quantoDaPeca = 0.0;
float fresta = 0.0;

// Faixas ao comprido: capô, teto e tampa.
if (!isLado) {
  float larga = cheio(xis - 0.17);
  float filete = cheio(abs(xis - 0.225) - 0.026);
  diffuseColor.rgb = mix(diffuseColor.rgb, uFaixa, larga);
  diffuseColor.rgb = mix(diffuseColor.rgb, uFilete, filete);
}

// Vidros: para-brisa, laterais e o de trás.
float paraBrisa = medirQuadro(vec2(xis, c.y), vec2(-0.4, 0.985), vec2(0.68, 0.975), vec2(0.525, 1.318), vec2(-0.4, 1.36), 0.012);
if (c.z < 0.16 && c.z > -0.95 && !isLado) quantoDaPeca = max(quantoDaPeca, cheio(paraBrisa));
float vidroDaPorta = medirQuadro(deLado, vec2(-0.56, 0.93), vec2(0.4, 0.945), vec2(0.4, 1.29), vec2(0.04, 1.275), 0.015);
float vidroDeTras = medirQuadro(deLado, vec2(0.47, 0.945), vec2(1.44, 0.985), vec2(1.2, 1.275), vec2(0.47, 1.29), 0.018);
if (isLado && c.y > 0.9) quantoDaPeca = max(quantoDaPeca, max(cheio(vidroDaPorta), cheio(vidroDeTras)));
float vigia = medirQuadro(deFrente, vec2(-0.4, 1.0), vec2(0.62, 1.01), vec2(0.5, 1.272), vec2(-0.4, 1.285), 0.012);
if (c.z > 1.3 && !isLado) quantoDaPeca = max(quantoDaPeca, cheio(vigia));

// Frente: farol, grade fina entre eles, boca de baixo e as entradas de ar.
if (isFrente) {
  float farol = medirQuadro(deFrente, vec2(0.36, 0.575), vec2(0.76, 0.6), vec2(0.72, 0.675), vec2(0.4, 0.635), 0.012);
  float grade = medirCaixa(deFrente, vec2(0.0, 0.602), vec2(0.36, 0.022), 0.01);
  float boca = medirQuadro(deFrente, vec2(-0.5, 0.235), vec2(0.5, 0.235), vec2(0.4, 0.43), vec2(-0.5, 0.43), 0.02);
  float entrada = medirQuadro(deFrente, vec2(0.6, 0.25), vec2(0.76, 0.27), vec2(0.72, 0.42), vec2(0.62, 0.4), 0.015);
  float preto = max(max(cheio(grade), cheio(boca)), cheio(entrada));
  float colmeia = step(0.35, abs(fract(c.x * 26.0) - 0.5) + abs(fract(c.y * 30.0) - 0.5));
  corDaPeca = mix(corDaPeca, vec3(0.05) * colmeia, preto);
  asperezaDaPeca = mix(asperezaDaPeca, 0.6, preto);
  quantoDaPeca = max(quantoDaPeca, max(preto, cheio(farol)));
  float filamento = risco(farol + 0.018, 0.0065) + cheio(length((deFrente - vec2(0.62, 0.627)) * vec2(0.8, 1.0)) - 0.021);
  luzDaPeca += vec3(1.0, 0.95, 0.86) * filamento * uFarol * cheio(farol) * 7.0;
}

// Traseira: a barra de luz de ponta a ponta, a placa e o difusor.
if (isTraseira) {
  float lanterna = medirQuadro(deFrente, vec2(-0.4, 0.785), vec2(0.79, 0.77), vec2(0.8, 0.868), vec2(-0.4, 0.848), 0.01);
  float difusor = c.y - 0.37 - 0.03 * smoothstep(0.55, 0.8, xis);
  float laminas = step(0.12, abs(fract(c.x * 6.0) - 0.5) * 2.0);
  corDaPeca = mix(corDaPeca, vec3(0.022) * (0.4 + 0.6 * laminas), cheio(difusor));
  asperezaDaPeca = mix(asperezaDaPeca, 0.7, cheio(difusor));
  quantoDaPeca = max(quantoDaPeca, max(cheio(lanterna), cheio(difusor)));
  float fio = cheio(medirCaixa(deFrente, vec2(0.0, 0.818), vec2(0.745, 0.008), 0.006));
  float garra = risco(medirCaixa(deFrente, vec2(0.665, 0.816), vec2(0.085, 0.028), 0.012), 0.0085);
  float re = cheio(medirCaixa(deFrente, vec2(0.49, 0.816), vec2(0.045, 0.014), 0.008));
  corDaPeca = mix(corDaPeca, vec3(0.16, 0.004, 0.006), cheio(lanterna) * 0.8);
  luzDaPeca += vec3(1.0, 0.022, 0.028) * ((fio + garra) * (1.6 + uFreio * 13.0) + cheio(lanterna) * uFreio * 0.9);
  luzDaPeca += vec3(1.0, 0.95, 0.9) * re * uRe * 6.0;
  fresta = max(fresta, risco(medirQuadro(deFrente, vec2(-0.4, 0.69), vec2(0.64, 0.69), vec2(0.7, 1.05), vec2(-0.4, 1.05), 0.0), 0.0032) * step(c.y, 0.98));
}

// Lado: porta, saia preta, friso e a faixa.
if (isLado) {
  float porta = medirQuadro(deLado, vec2(-0.72, 0.3), vec2(0.4, 0.3), vec2(0.43, 0.94), vec2(-0.66, 0.92), 0.03);
  fresta = max(fresta, risco(porta, 0.0035) * step(c.y, 0.95));
  float maca = medirCaixa(deLado, vec2(0.27, 0.8), vec2(0.075, 0.014), 0.012);
  fresta = max(fresta, risco(maca, 0.003));
  float saia = c.y - 0.262;
  float alto = 0.36 + 0.07 * (c.z + 1.35) / 2.6;
  float faixaDeLado = cheio(abs(c.y - alto) - 0.03 * smoothstep(-1.0, 0.8, c.z)) * step(0.03, ateARoda) * step(c.z, 1.0);
  float filete = cheio(abs(c.y - alto - 0.062) - 0.011 * smoothstep(-1.0, 0.8, c.z)) * step(0.03, ateARoda) * step(c.z, 1.0);
  diffuseColor.rgb = mix(mix(diffuseColor.rgb, uFaixa, faixaDeLado), uFilete, filete);
  corDaPeca = mix(corDaPeca, vec3(0.018), cheio(saia));
  asperezaDaPeca = mix(asperezaDaPeca, 0.65, cheio(saia));
  quantoDaPeca = max(quantoDaPeca, cheio(saia));
}

// Capô e tampa: as emendas da lataria. E a boca preta em volta da roda.
if (!isLado && c.z < -0.8) fresta = max(fresta, risco(medirQuadro(deCima, vec2(-0.4, -1.93), vec2(0.6, -1.86), vec2(0.72, -0.86), vec2(-0.4, -0.86), 0.0), 0.0035));
float beiraDaRoda = cheio(ateARoda - 0.03) * step(0.55, xis);
corDaPeca = mix(corDaPeca, vec3(0.015), beiraDaRoda);
asperezaDaPeca = mix(asperezaDaPeca, 0.7, beiraDaRoda);
quantoDaPeca = max(quantoDaPeca, beiraDaRoda);

diffuseColor.rgb = mix(diffuseColor.rgb, corDaPeca, quantoDaPeca);
diffuseColor.rgb *= 1.0 - 0.85 * fresta;
float escuroDeBaixo = 0.45 + 0.55 * smoothstep(0.12, 0.5, c.y);
if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.01);
`;
