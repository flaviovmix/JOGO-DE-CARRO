import { MeshStandardMaterial } from 'three';
import { vestirDeSol } from '../ceu/material-com-sol.js';

/**
 * A fachada de todos os prédios num programa só. Cada parede sabe onde está (metros pro lado e pra cima) e
 * que jeito de prédio é; janela, varanda, vitrine e telha são desenhadas por conta, sem textura nenhuma.
 * Os números dos jeitos são a ordem da lista JEITOS do exporta_pra_web.py.
 */
/** `janelas`: de 0 a 1, quantas estão acesas. */
export function criarMaterialDaFachada(grao, sombraLarga, janelas) {
  const uniformes = { uRelevo: { value: grao }, uNoite: { value: janelas } };
  const material = vestirDeSol(new MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0 }), sombraLarga, {
    nome: 'fachada-da-avenida',
    // A parede pega a sombra do chão na frente dela (a árvore da calçada), só até a altura da árvore; o telhado, nenhuma.
    sombra: 'isLaje ? 1.0 : mix(lerSombraLarga(vMundo + vFora * 2.5, vMundo.y), 1.0, smoothstep(4.0, 11.0, vParede.y))',
    acimaDoChao: 'vParede.y',
    uniformes,
    declaraNoVertice: 'attribute vec4 parede;\nattribute vec4 jeito;\nvarying vec4 vParede;\nflat varying vec4 vJeito;\nvarying vec3 vFora;',
    vertice: [['#include <begin_vertex>', '#include <begin_vertex>\nvParede = parede;\nvJeito = jeito;\nvFora = normal;']],
    declaraNoFragmento: DECLARA,
    fragmento: [
      ['#include <map_fragment>', DESENHA],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor = aspereza;'],
      ['#include <metalnessmap_fragment>', 'float metalnessFactor = metalico;'],
      ['#include <emissivemap_fragment>', 'totalEmissiveRadiance += acesa;'],
      ['#include <normal_fragment_maps>', RELEVO],
    ],
  });
  material.userData.uniformes = uniformes;
  return material;
}

const DECLARA = /* glsl */`
varying vec4 vParede;
flat varying vec4 vJeito;
varying vec3 vFora;
uniform sampler2D uRelevo;
uniform float uNoite;

float sortear(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

// De 0 a 1 dentro de um retângulo de meia medida "meio", com a borda na nitidez da tela.
float dentroDe(vec2 p, vec2 meio) {
  vec2 borda = fwidth(p) * 0.7 + 0.004;
  vec2 dentro = 1.0 - smoothstep(meio - borda, meio + borda, abs(p));
  return dentro.x * dentro.y;
}

vec3 corDaParede(float sorte, float isBarra) {
  if (sorte < 0.3) return vec3(0.68, 0.66, 0.61);
  if (sorte < 0.48) return vec3(0.6, 0.54, 0.43);
  if (sorte < 0.62) return vec3(0.5, 0.49, 0.47);
  if (sorte < 0.74) return vec3(0.62, 0.45, 0.33);
  if (sorte < 0.86) return vec3(0.42, 0.17, 0.105);
  return vec3(0.72, 0.7, 0.62);
}

vec3 corDeLoja(float sorte) {
  if (sorte < 0.22) return vec3(0.62, 0.05, 0.04);
  if (sorte < 0.42) return vec3(0.03, 0.12, 0.42);
  if (sorte < 0.55) return vec3(0.72, 0.42, 0.03);
  if (sorte < 0.7) return vec3(0.03, 0.27, 0.12);
  if (sorte < 0.85) return vec3(0.05, 0.05, 0.055);
  return vec3(0.6, 0.59, 0.56);
}
`;

/** De perto o reboco tem grão e o vidro entorta um pouco cada um pro seu lado: é o que faz a fachada espelhar em pedaços. */
const RELEVO = /* glsl */`
if (!isLaje) {
  vec3 aoLongoDaParede = normalize(vec3(-vFora.z, 0.0, vFora.x));
  float perto = 1.0 / (1.0 + length(vMundo - cameraPosition) * 0.03);
  vec2 grao2 = (texture2D(uRelevo, vec2(aoLado, acima) * 0.45).rg - 0.5) * perto * smoothstep(0.3, 0.7, aspereza);
  vec2 torto = (vec2(sortear(floor(vec2(aoLado / 1.6, acima / 3.6)) + sorte), sortear(floor(vec2(aoLado / 1.6, acima / 3.6)) + 7.0 + sorte)) - 0.5) * 0.035 * (1.0 - smoothstep(0.1, 0.3, aspereza));
  vec3 inclina = aoLongoDaParede * (grao2.x + torto.x) + vec3(0.0, grao2.y + torto.y, 0.0);
  normal = normalize(normal + (viewMatrix * vec4(inclina, 0.0)).xyz * uNormais);
}
`;

const DESENHA = /* glsl */`
float qual = floor(vJeito.x + 0.5);
float sorte = vJeito.y;
float aoLado = vParede.x;
float acima = vParede.y;
float larguraDaParede = vParede.z;
float alturaDoPredio = vJeito.z;
float aspereza = 0.86;
float metalico = 0.0;
vec3 acesa = vec3(0.0);
vec3 corDoPredio = corDaParede(sorte, 0.0);
float sujeira = texture2D(uRelevo, vec2(aoLado * 0.0055 + sorte * 7.0, acima * 0.0042)).a;
float grao = texture2D(uRelevo, vec2(aoLado, acima) * 0.31).b;
vec3 cor = corDoPredio * (0.84 + 0.26 * sujeira) * (0.93 + 0.12 * grao);
bool isLaje = larguraDaParede < 0.01;

if (isLaje) {
  // Telhado: laje cinza com mancha de água; casa tem telha.
  cor = vec3(0.3, 0.29, 0.275) * (0.6 + 0.7 * texture2D(uRelevo, vMundo.xz * 0.043).a);
  if (qual > 1.5 && qual < 2.5) cor = vec3(0.36, 0.13, 0.065) * (0.7 + 0.45 * step(0.5, fract(vMundo.x * 2.2)));
  if (qual > 2.5 && qual < 3.5) cor = vec3(0.46, 0.46, 0.45) * (0.8 + 0.25 * step(0.12, fract(vMundo.z * 0.9)));
} else if (acima > 90.0) {
  cor *= 0.92; //                                   a caixa d'água: parede lisa
} else if (qual < 1.5) {
  // Moradia: módulos de janela e de varanda. A varanda tem fundo, laje clara e vidro.
  float andar = 3.1;
  float modulo = mix(3.0, 4.2, fract(sorte * 13.7));
  float quantos = max(1.0, floor(larguraDaParede / modulo));
  float largo = larguraDaParede / quantos;
  vec2 casa = vec2(floor(aoLado / largo), floor(acima / andar));
  vec2 p = vec2((fract(aoLado / largo) - 0.5) * largo, (fract(acima / andar) - 0.5) * andar);
  float temVarandaNaFace = step(0.25, sortear(vec2(floor(sorte * 97.0), floor(vFora.x * 3.0 + vFora.z * 7.0))));
  float isVaranda = temVarandaNaFace * step(0.42, sortear(vec2(casa.x, floor(sorte * 53.0)))) * step(7.0, larguraDaParede);
  bool isTerreo = acima < andar;
  bool isPlatibanda = acima > alturaDoPredio - 0.2;
  float faixaVertical = step(0.72, fract(sorte * 5.3)) * step(0.5, sortear(vec2(casa.x * 0.5, sorte * 31.0)));
  cor = mix(cor, corDaParede(fract(sorte * 3.7), 0.0) * (0.8 + 0.3 * sujeira), faixaVertical * (1.0 - isVaranda));
  vec3 vidro = vec3(0.028, 0.04, 0.046);
  float acendeu = step(0.62, sortear(casa + floor(sorte * 211.0))) * uNoite;
  vec3 luzDeCasa = mix(vec3(1.0, 0.72, 0.4), vec3(0.8, 0.9, 1.0), step(0.75, sortear(casa * 1.7 + sorte)));
  if (isTerreo) {
    float vao = dentroDe(p - vec2(0.0, -0.1), vec2(largo * 0.42, 1.15));
    cor = mix(cor * 0.8, vidro, vao * 0.9);
    aspereza = mix(aspereza, 0.2, vao);
  } else if (!isPlatibanda && isVaranda > 0.5) {
    // O fundo da varanda anda com o olhar: é uma caixa de 1,3 m pra dentro da parede.
    vec3 olhar = normalize(vMundo - cameraPosition);
    vec3 aoLongo = normalize(vec3(-vFora.z, 0.0, vFora.x));
    float praDentro = max(-dot(olhar, vFora), 0.12);
    vec2 noFundo = p + vec2(-dot(olhar, aoLongo), olhar.y) / praDentro * 1.3;
    float vao = dentroDe(p - vec2(0.0, 0.16), vec2(largo * 0.47, 1.2));
    float bateuNoLado = step(largo * 0.47, abs(noFundo.x));
    float bateuNoTeto = step(1.36, noFundo.y);
    float bateuNoPiso = step(noFundo.y, -1.04);
    vec3 fundo = cor * mix(0.42, 0.2, smoothstep(-1.0, 1.3, noFundo.y));
    float porta = dentroDe(noFundo - vec2(0.0, -0.08), vec2(largo * 0.34, 0.98));
    fundo = mix(fundo, vidro, porta);
    fundo = mix(fundo, cor * 0.5, bateuNoLado);
    fundo = mix(fundo, cor * 0.28, bateuNoTeto);
    fundo = mix(fundo, vec3(0.24, 0.22, 0.19), bateuNoPiso);
    cor = mix(cor * 1.06, fundo, vao);
    // O peito de vidro (ou de alvenaria) na frente.
    float peito = dentroDe(p - vec2(0.0, -0.62), vec2(largo * 0.47, 0.42));
    vec3 corDoPeito = mix(vec3(0.16, 0.22, 0.21), corDoPredio * 0.95, step(0.55, fract(sorte * 9.1)));
    cor = mix(cor, corDoPeito, peito * 0.86);
    aspereza = mix(aspereza, 0.25, max(peito * step(fract(sorte * 9.1), 0.55), vao * porta));
    acesa = luzDeCasa * acendeu * vao * (1.0 - peito * 0.7) * (0.35 + 0.65 * porta) * 1.5;
  } else if (!isPlatibanda) {
    vec2 meia = vec2(largo * mix(0.2, 0.34, fract(sorte * 17.0)), mix(0.55, 0.78, fract(sorte * 23.0)));
    float janela = dentroDe(p - vec2(0.0, 0.1), meia);
    float moldura = dentroDe(p - vec2(0.0, 0.1), meia + 0.09);
    float caixilho = 1.0 - 0.8 * (1.0 - smoothstep(0.02, 0.05, abs(p.x))) ;
    cor = mix(cor, cor * 0.62, moldura);
    cor = mix(cor, vidro * caixilho, janela);
    aspereza = mix(aspereza, 0.12, janela);
    acesa = luzDeCasa * acendeu * janela * 1.6;
  }
  // A laje de cada andar, um risco claro que corta o prédio.
  float laje = (1.0 - smoothstep(0.06, 0.1, abs(p.y + andar * 0.5 - 0.05))) * step(andar, acima);
  cor = mix(cor, corDoPredio * 1.04, laje * 0.55);
} else if (qual < 2.5) {
  vec2 p = vec2((fract(aoLado / 3.6) - 0.5) * 3.6, (fract(acima / 2.9) - 0.5) * 2.9);
  float janela = dentroDe(p, vec2(0.75, 0.6)) * step(4.0, larguraDaParede) * step(acima, alturaDoPredio - 0.6);
  cor = mix(vec3(0.66, 0.63, 0.56) * (0.8 + 0.3 * sujeira), vec3(0.03, 0.04, 0.045), janela);
  aspereza = mix(aspereza, 0.15, janela);
  acesa = vec3(1.0, 0.7, 0.38) * janela * uNoite * step(0.5, sortear(vec2(floor(aoLado / 3.6), sorte * 91.0))) * 1.4;
} else if (qual < 3.5) {
  // Comércio: vitrine embaixo, faixa com a cor da loja e parede lisa em cima.
  float loja = floor(aoLado / 11.0);
  float qualLoja = sortear(vec2(loja, floor(sorte * 311.0)));
  float vitrine = dentroDe(vec2((fract(aoLado / 5.5) - 0.5) * 5.5, acima - 1.55), vec2(2.55, 1.4));
  float letreiro = step(3.3, acima) * step(acima, 4.5) * step(6.0, larguraDaParede);
  cor = mix(vec3(0.6, 0.59, 0.56), corDoPredio, 0.45) * (0.8 + 0.32 * sujeira);
  // A junta das placas da parede some de longe, senão vira listra.
  float junta = abs(fract(aoLado / 2.8) - 0.5) * 2.8;
  float nitida = 1.0 - smoothstep(0.03, 0.12, fwidth(aoLado));
  cor *= 1.0 - 0.22 * smoothstep(1.37, 1.39, junta) * step(4.5, acima) * nitida;
  cor = mix(cor, corDeLoja(qualLoja), letreiro * step(0.25, qualLoja));
  float letras = letreiro * step(abs(acima - 3.9), 0.3) * step(0.45, sortear(vec2(floor(aoLado * 2.1), loja))) * step(abs(fract(aoLado / 11.0) - 0.5), 0.3);
  cor = mix(cor, vec3(0.78), letras);
  cor = mix(cor, vec3(0.04, 0.05, 0.055), vitrine);
  float janelaDeCima = dentroDe(vec2((fract(aoLado / 4.0) - 0.5) * 4.0, (fract((acima - 4.6) / 4.2) - 0.5) * 4.2), vec2(1.5, 0.85)) * step(5.0, acima) * step(acima, alturaDoPredio - 1.0) * step(0.45, sorte);
  cor = mix(cor, vec3(0.035, 0.048, 0.055), janelaDeCima);
  aspereza = mix(aspereza, 0.12, max(vitrine, janelaDeCima));
  // De noite uma em cada três lojas já fechou; na aberta, a luz vem do teto e a mercadoria faz sombra.
  float isAberta = step(0.34, sortear(vec2(loja * 1.7, floor(sorte * 173.0))));
  float mercadoria = step(0.45, sortear(vec2(floor(aoLado * 1.3), floor(sorte * 71.0)))) * step(acima, 0.7 + 1.1 * sortear(vec2(floor(aoLado * 1.3), 5.0)));
  vec3 luzDaLoja = mix(vec3(1.0, 0.8, 0.52), vec3(0.78, 0.9, 1.0), step(0.6, qualLoja)) * mix(0.35, 0.95, smoothstep(0.2, 3.0, acima)) * (1.0 - 0.72 * mercadoria);
  acesa = (luzDaLoja * vitrine * isAberta * 0.62 + cor * (letreiro * 0.9 + letras * 1.5) * isAberta + vec3(0.8, 0.9, 1.0) * janelaDeCima * step(0.5, qualLoja)) * uNoite;
} else if (qual < 4.5) {
  // Escritório: pele de vidro com a malha dos caixilhos, e a base de pedra.
  vec2 p = vec2((fract(aoLado / 1.6) - 0.5) * 1.6, (fract(acima / 3.6) - 0.5) * 3.6);
  vec2 casa = vec2(floor(aoLado / 1.6), floor(acima / 3.6));
  float vidro = dentroDe(p, vec2(0.76, 1.7));
  float peitoril = step(p.y, -1.0);
  float espelhado = 0.6 + 0.4 * sortear(casa + sorte);
  vec3 corDoVidro = mix(vec3(0.05, 0.11, 0.115), vec3(0.055, 0.075, 0.105), step(0.5, sorte)) * espelhado;
  float isPedra = step(0.72, fract(sorte * 7.7)) * step(0.5, fract(aoLado / 9.6));
  cor = mix(vec3(0.5, 0.49, 0.47), mix(corDoVidro, corDoVidro * 0.5, peitoril), vidro * (1.0 - isPedra));
  aspereza = mix(0.55, 0.07, vidro * (1.0 - isPedra));
  metalico = 0.55 * vidro * (1.0 - isPedra);
  acesa = vec3(0.85, 0.93, 1.0) * vidro * (1.0 - isPedra) * (1.0 - peitoril) * step(0.68, sortear(casa * 0.37 + sorte * 9.0)) * uNoite;
} else if (qual < 5.5) {
  cor = vec3(0.62, 0.62, 0.6) * (0.8 + 0.3 * sujeira);
} else {
  // Concreto aparente: a marca das tábuas e o escorrido da chuva.
  float tabua = (1.0 - smoothstep(0.0, 0.02, abs(fract(acima / 0.6) - 0.5) - 0.47));
  cor = vec3(0.4, 0.385, 0.36) * (0.6 + 0.6 * sujeira) * (1.0 - 0.18 * tabua);
  if (vJeito.w > 1.5) {
    // Entre as lajes: paredões curvos com vãos escuros no meio.
    float onda = sin(aoLado * 0.21 + sorte * 6.0) + 0.6 * sin(aoLado * 0.47);
    float vao = smoothstep(0.25, 0.4, onda + 0.35 * sin(acima * 0.18));
    cor = mix(cor * (0.8 + 0.25 * cos(aoLado * 0.42)), vec3(0.03, 0.035, 0.04), vao);
    acesa = vec3(1.0, 0.8, 0.5) * vao * uNoite * mix(0.4, 0.14, fract(acima / 9.0));
  }
}
diffuseColor.rgb = cor;
`;
