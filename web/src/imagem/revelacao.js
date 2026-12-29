import { Vector3 } from 'three';
import { criarPasse } from './passe.js';

/** Último passe: os raios do sol, o brilho, os riscos de vento do turbo e a passagem do HDR pra cor de tela. */
export function criarRevelacao({ exposicao, tom, corDoSol }) {
  const passe = criarPasse(FRAGMENTO, {
    uCena: { value: null }, uBrilho: { value: null }, uProfundidade: { value: null },
    uSolNaTela: { value: new Vector3() }, uExposicao: { value: exposicao },
    uTomDaSombra: { value: new Vector3(...tom.sombra) }, uTomDaLuz: { value: new Vector3(...tom.luz) }, uCorDosRaios: { value: corDoSol },
    uProporcao: { value: 1 }, uTempo: { value: 0 }, uVento: { value: 0 },
  });

  function pintar(renderer, valores, alvo) {
    Object.entries(valores).forEach(([nome, valor]) => { passe.uniformes[nome].value = valor; });
    passe.pintar(renderer, alvo);
  }

  return { pintar };
}

const FRAGMENTO = /* glsl */`
varying vec2 vUv;
uniform sampler2D uCena;
uniform sampler2D uBrilho;
uniform sampler2D uProfundidade;
uniform vec3 uSolNaTela;
uniform float uExposicao;
uniform vec3 uTomDaSombra;
uniform vec3 uTomDaLuz;
uniform vec3 uCorDosRaios;
uniform float uProporcao;
uniform float uTempo;
uniform float uVento;

float sortear(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.103, 0.0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.x + q.y) * q.z);
}

// Raios do sol: anda da tela até o sol e conta quanto céu aberto tem no caminho.
float medirRaios(vec2 uv) {
  if (uSolNaTela.z < 0.5) return 0.0;
  vec2 ate = (uSolNaTela.xy - uv);
  float longe = length(ate * vec2(uProporcao, 1.0));
  vec2 passo = ate / 14.0 * min(1.0, 0.75 / max(longe, 0.001));
  float sorte = sortear(gl_FragCoord.xy);
  float aberto = 0.0;
  for (int i = 0; i < 14; i++) {
    vec2 onde = uv + passo * (float(i) + sorte);
    if (onde.x < 0.0 || onde.x > 1.0 || onde.y < 0.0 || onde.y > 1.0) { aberto += 0.5; continue; }
    aberto += step(0.99995, texture2D(uProfundidade, onde).r);
  }
  float naBeira = (1.0 - smoothstep(0.2, 1.5, length((uSolNaTela.xy - 0.5) * 2.0) * 0.6));
  return aberto / 14.0 * exp(-longe * 2.1) * naBeira;
}

// Riscos em leque saindo do meio, como no original: 220 fatias, metade delas com risco, cada uma na sua pressa.
float riscarVento(vec2 uv) {
  vec2 p = (uv - 0.5) * vec2(uProporcao, 1.0);
  float raio = length(p);
  float volta = atan(p.y, p.x) / 6.28318 + 0.5;
  float fatia = floor(volta * 220.0);
  float sorteio = fract(sin(fatia * 12.9898) * 43758.5453);
  float fino = 1.0 - smoothstep(0.0, 0.22, abs(fract(volta * 220.0) - 0.5));
  float corre = fract(raio * 1.4 - uTempo * (1.8 + 2.2 * sorteio) + sorteio * 9.0);
  float traco = smoothstep(0.0, 0.06, corre) * (1.0 - smoothstep(0.22, 0.42, corre));
  float beira = smoothstep(0.42, 0.95, raio / max(uProporcao * 0.5625, 0.7));
  return fino * traco * beira * step(0.5, sorteio);
}

vec3 passarProFilme(vec3 cor) {
  // Curva ACES na aproximação de Stephen Hill, com as matrizes de entrada e saída.
  cor = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * cor;
  vec3 a = cor * (cor + 0.0245786) - 0.000090537;
  vec3 b = cor * (0.983729 * cor + 0.4329510) + 0.238081;
  return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * (a / b), 0.0, 1.0);
}

vec3 emSrgb(vec3 cor) {
  return mix(cor * 12.92, 1.055 * pow(max(cor, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, cor));
}

void main() {
  vec2 doMeio = vUv - 0.5;
  // No turbo as cores se separam de leve na beira da lente.
  vec2 separa = doMeio * dot(doMeio, doMeio) * 0.016 * uVento;
  vec3 cor = vec3(texture2D(uCena, vUv - separa).r, texture2D(uCena, vUv).g, texture2D(uCena, vUv + separa).b);
  cor += texture2D(uBrilho, vUv).rgb * 0.075;
  cor += uCorDosRaios * medirRaios(vUv) * 0.42;
  cor += vec3(0.75, 0.86, 1.0) * riscarVento(vUv) * uVento * 0.75;
  cor *= 1.0 - dot(doMeio, doMeio) * (0.62 + 0.3 * uVento);
  vec3 naTela = emSrgb(passarProFilme(cor * uExposicao * 1.55));
  // Cada clima puxa a sombra pra uma cor e a luz pra outra: no fim de tarde, azul e dourado.
  float claro = dot(naTela, vec3(0.299, 0.587, 0.114));
  naTela = mix(naTela, naTela * mix(uTomDaSombra, uTomDaLuz, smoothstep(0.08, 0.75, claro)), 0.8);
  naTela += (sortear(gl_FragCoord.xy + fract(uTempo) * 91.0) - 0.5) * 0.014;
  gl_FragColor = vec4(naTela, 1.0);
}
`;
