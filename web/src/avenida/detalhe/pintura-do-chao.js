import { MeshStandardMaterial } from 'three';
import { vestirDeSol } from '../../ceu/material-com-sol.js';
import { DECLARA_MOLHADO } from '../../realismo/molhado.js';
import { CORES_DO_CHAO } from '../cores-do-chao.js';

/** O número de cada tipo de chão, do jeito que o programa da placa lê. */
export const CHAO = {
  lote: 0, terminal: 1, patio: 2, grama: 3, jardim: 3, mata: 4, areia: 5, praca: 6, quadra: 7, lago: 8, piscina: 9, calcada: 10, ciclovia: 11,
  corredor: 12, servico: 13, rua: 14, brt: 15, avenida: 16, vaga: 17, zebra: 18, emenda: 19, recuo: 20,
};

/**
 * O chão em volta da avenida num material só. É tudo rente, uma camada pintada por cima da outra na ordem em que foi montada: por
 * isso ele não escreve profundidade (quem escreve é o terreno, logo embaixo) e as camadas nunca brigam entre si.
 */
export function criarPinturaDoChao(grao, sombraLarga) {
  const material = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  return vestirDeSol(material, sombraLarga, {
    nome: 'chao-do-detalhe',
    uniformes: { uRelevo: { value: grao } },
    declaraNoVertice: 'attribute vec4 chao;\nattribute vec2 jeito;\nvarying vec4 vChao;\nvarying vec2 vJeitoDoChao;',
    vertice: [['#include <begin_vertex>', '#include <begin_vertex>\nvChao = chao;\nvJeitoDoChao = jeito;']],
    declaraNoFragmento: `varying vec4 vChao;\nvarying vec2 vJeitoDoChao;\nuniform sampler2D uRelevo;\n${CORES_DO_CHAO}\n${DESENHOS}\n${DECLARA_MOLHADO}`,
    fragmento: [
      ['#include <map_fragment>', COR],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor = aspereza;'],
      ['#include <normal_fragment_maps>', NORMAL],
      ['#include <opaque_fragment>', 'outgoingLight = espelhar(outgoingLight, vMundo, graoNoMundo.xz, quantoMolha, poca);\n#include <opaque_fragment>'],
    ],
  });
}

const DESENHOS = /* glsl */`
// A tinta gasta: some aos poucos onde o pneu passa.
float gastar(vec2 lugar, float grao) { return 0.45 + 0.55 * smoothstep(0.15, 0.5, grao * 0.5 + texture2D(uRelevo, lugar * 0.09).a * 0.6); }

// Calçada de pedra portuguesa: a onda escura e a clara.
vec3 corDePedraPortuguesa(vec2 lugar, float grao) {
  float borda = fwidth(lugar.y) * 0.35 + 0.01;
  float onda = fract(lugar.y * 0.27 + 0.22 * sin(lugar.x * 0.9));
  float escura = smoothstep(0.5 - borda, 0.5 + borda, onda) * (1.0 - smoothstep(1.0 - borda, 1.0, onda));
  vec3 cor = mix(vec3(0.56, 0.54, 0.5), vec3(0.17, 0.165, 0.16), mix(0.35, escura, 1.0 - smoothstep(0.1, 0.45, borda)));
  return cor * (0.72 + 0.5 * grao);
}

// A seta de mão única, com a ponta pra frente: x pro lado e y pra frente, em metros.
float desenharSeta(vec2 p) {
  float haste = step(abs(p.x), 0.09) * step(0.0, p.y) * step(p.y, 1.7);
  float ponta = step(1.7, p.y) * step(p.y, 2.7) * step(abs(p.x), 0.38 * (2.7 - p.y));
  return max(haste, ponta);
}
`;

const COR = /* glsl */`
vec2 lugar = vMundo.xz;
vec4 grao = texture2D(uRelevo, lugar * 0.42);
float qual = floor(vChao.w + 0.5);
float daEsquerda = vChao.x;
float daBeira = min(vChao.x, vChao.y - vChao.x);
float metros = vChao.z;
float aspereza = 0.92;
float relevoForte = 1.0;
bool isVerde = false;
bool isAgua = false;
float tinta = 0.0;
vec3 corDaTinta = vec3(0.72, 0.71, 0.67);
vec3 chao;
if (qual < 0.5) {
  chao = corDoConcreto(lugar, grao, vec3(0.31, 0.3, 0.28));
} else if (qual < 1.5) {
  chao = corDoConcreto(lugar, grao, vec3(0.47, 0.45, 0.41));
  chao *= 1.0 - 0.35 * max(traco((fract(lugar.x / 5.0) - 0.5) * 5.0, 0.02), traco((fract(lugar.y / 5.0) - 0.5) * 5.0, 0.02));
} else if (qual < 2.5) {
  chao = corDoAsfaltoDaRua(lugar, grao, 0.0, 0.5) * 0.9;
} else if (qual < 4.5) {
  isVerde = true;
  chao = lerCorDoGramado(uRelevo, lugar) * (0.6 + 0.75 * texture2D(uRelevo, lugar * 0.27).b);
  if (qual > 3.5) chao = mix(chao * 0.55, vec3(0.1, 0.085, 0.045), 0.15 + 0.4 * texture2D(uRelevo, lugar * 0.11).a);
  aspereza = 1.0;
  relevoForte = 1.6;
} else if (qual < 5.5) {
  chao = vec3(0.56, 0.48, 0.35) * (0.75 + 0.4 * grao.b);
} else if (qual < 6.5) {
  chao = corDePedraPortuguesa(lugar, grao.b);
  aspereza = 0.7;
} else if (qual < 7.5) {
  vec3 saibroOuAzul = mix(vec3(0.06, 0.13, 0.27), vec3(0.42, 0.16, 0.08), step(0.7, vJeitoDoChao.x));
  chao = mix(vec3(0.07, 0.2, 0.13), saibroOuAzul, step(0.4, vJeitoDoChao.x)) * (0.85 + 0.25 * grao.b);
} else if (qual < 9.5) {
  isAgua = true;
  chao = qual < 8.5 ? vec3(0.018, 0.034, 0.026) : vec3(0.03, 0.27, 0.42);
  aspereza = 0.06;
} else if (qual < 10.5) {
  chao = corDoConcreto(lugar, grao, vec3(0.44, 0.425, 0.39));
  chao *= 1.0 - 0.3 * traco((fract(metros / 1.5) - 0.5) * 1.5, 0.012);
} else if (qual < 11.5) {
  chao = corDoAsfaltoDaRua(lugar, grao, 0.0, 0.5) * vec3(1.35, 0.52, 0.42);
  tinta = traco(daBeira - 0.12, 0.05);
} else if (qual > 19.5) {
  // O recuo da loja: bloquinho de cimento, com o encardido de óleo onde o carro para.
  chao = corDoConcreto(lugar, grao, mix(vec3(0.36, 0.345, 0.32), vec3(0.4, 0.33, 0.285), step(0.6, vJeitoDoChao.x)));
  float nitido = 1.0 - smoothstep(0.03, 0.12, fwidth(lugar.x));
  vec2 bloco = vec2(lugar.x / 0.22 + 0.5 * mod(floor(lugar.y / 0.11), 2.0), lugar.y / 0.11);
  chao *= 1.0 - nitido * (0.34 * step(0.86, max(fract(bloco.x), fract(bloco.y))) + 0.12 * fract(sin(dot(floor(bloco), vec2(12.99, 78.23))) * 437.5));
  chao *= 0.78 + 0.34 * texture2D(uRelevo, lugar * 0.05).a;
} else if (qual < 14.5 || (qual > 15.5 && qual < 16.5) || qual > 18.5) {
  float faixas = max(1.0, qual > 15.5 ? vJeitoDoChao.x : vJeitoDoChao.y > 0.5 ? 1.0 : 2.0);
  float largo = max(vChao.y - 0.9, 0.5) / faixas;
  float emFaixas = (daEsquerda - 0.45) / largo;
  chao = corDoAsfaltoDaRua(lugar, grao, qual > 18.5 ? 0.0 : 0.6, fract(emFaixas)) * (qual < 12.5 ? 0.9 : 0.94);
  if (qual > 15.5 && qual < 16.5) {
    float entre = traco((fract(emFaixas + 0.5) - 0.5) * largo, 0.06) * step(0.5, emFaixas) * step(emFaixas, faixas - 0.5);
    tinta = max(traco(daBeira - 0.3, 0.06), entre * step(fract(metros / 12.0), 0.334));
  } else if (qual < 14.5 && vJeitoDoChao.y < 0.5) {
    // Mão dupla: a faixa amarela do meio, tracejada.
    corDaTinta = vec3(0.68, 0.42, 0.04);
    tinta = traco(daEsquerda - vChao.y * 0.5, 0.055) * step(fract(metros / 6.0), qual > 13.5 ? 0.6 : 0.42);
  } else if (qual < 13.5) {
    // Mão única dentro do pátio: a seta no chão, de vinte e dois em vinte e dois metros.
    tinta = desenharSeta(vec2(daEsquerda - vChao.y * 0.5, mod(metros, 22.0) - 9.0));
  }
} else if (qual < 15.5) {
  chao = corDoConcreto(lugar, grao, vec3(0.54, 0.51, 0.455));
  chao *= 1.0 - 0.45 * traco((fract(metros / 5.0) - 0.5) * 5.0, 0.02);
  chao *= 1.0 - 0.2 * exp(-pow((abs(mod(daEsquerda, 3.5) - 1.75) - 0.95) / 0.3, 2.0));
} else if (qual < 17.5) {
  // A fileira de vagas: um risco a cada vaga e a mancha de óleo no meio dela.
  float naVaga = (fract(daEsquerda / 2.5) - 0.5) * 2.5;
  chao = corDoAsfaltoDaRua(lugar, grao, 0.0, 0.5) * 0.9;
  float pingou = texture2D(uRelevo, vec2(floor(daEsquerda / 2.5) * 0.37, 0.5)).b;
  chao *= 1.0 - 0.3 * pingou * exp(-(naVaga * naVaga * 14.0 + pow(metros - vJeitoDoChao.x * 0.4, 2.0) * 5.0));
  tinta = max(traco(1.25 - abs(naVaga), 0.05), traco(metros - vJeitoDoChao.x + 0.05, 0.05));
} else {
  chao = corDoAsfaltoDaRua(lugar, grao, 0.0, 0.5);
  tinta = 1.0 - smoothstep(0.24, 0.25 + fwidth(metros), abs(fract(metros) - 0.5));
}
chao = mix(chao, corDaTinta, tinta * gastar(lugar, grao.b));
aspereza -= 0.15 * tinta;
float quantoMolha = isVerde || isAgua ? 0.0 : uMolhado;
float poca = medirPoca(lugar) * quantoMolha;
diffuseColor.rgb = chao * mix(1.0, isVerde ? 0.72 : mix(0.46, 0.34, poca), isAgua ? 0.0 : uMolhado);
aspereza = mix(aspereza, mix(0.33, 0.07, poca), quantoMolha);
`;

const NORMAL = /* glsl */`
float perto = 1.0 / (1.0 + length(vMundo - cameraPosition) * 0.05);
vec3 graoNoMundo = vec3((grao.r - 0.5) * 1.5, 0.0, (grao.g - 0.5) * 1.5) * perto * relevoForte * uNormais * mix(1.0, mix(0.5, 0.07, poca), quantoMolha);
if (isAgua) {
  vec2 onda = texture2D(uRelevo, lugar * 0.07 + uTempo * 0.012).rg + texture2D(uRelevo, lugar * 0.11 - uTempo * 0.017).rg - 1.0;
  graoNoMundo = vec3(onda.x, 0.0, onda.y) * 0.18 * uNormais;
}
graoNoMundo.xz += abrirAneis(lugar) * 0.16 * uChuva * max(quantoMolha, isAgua ? 1.0 : 0.0) * perto * step(length(vMundo - cameraPosition), 45.0) * uNormais;
graoNoMundo.xz += entortarAgua(lugar) * quantoMolha;
normal = normalize(normal + (viewMatrix * vec4(graoNoMundo, 0.0)).xyz);
`;
