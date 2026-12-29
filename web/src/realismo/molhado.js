import { Matrix4, Vector2, Vector4 } from 'three';

/**
 * O chão molhado, em pedaços de programa que a rua, a pintura e as ruas do bairro usam: a poça, a água que escurece o
 * asfalto, os anéis das gotas e o espelho. Quem usa já tem `lugar` (o xz do mundo) e `uRelevo`.
 */
export const DECLARA_MOLHADO = /* glsl */`
uniform float uMolhado;
uniform float uChuva;
uniform float uTempo;
uniform sampler2D uReflexo;
uniform mat4 uReflexoMatriz;
uniform vec2 uReflexoPixel;
uniform vec4 uPlanoDoReflexo;
uniform float uTemReflexo;

float medirPoca(vec2 lugar) {
  float baixada = texture2D(uRelevo, lugar * 0.011).a * 0.7 + texture2D(uRelevo, lugar * 0.047).a * 0.3;
  return smoothstep(0.47, 0.58, baixada);
}

float sortearGota(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

// Os anéis que cada gota abre na lâmina de água.
vec2 abrirAneis(vec2 p) {
  vec2 soma = vec2(0.0);
  for (int camada = 0; camada < 2; camada++) {
    vec2 q = p * (2.1 + float(camada) * 1.3) + float(camada) * 17.3;
    vec2 casa = floor(q);
    float fase = fract(uTempo * 1.7 + sortearGota(casa));
    vec2 centro = 0.3 + 0.4 * vec2(sortearGota(casa + 3.1), sortearGota(casa + 9.7));
    vec2 ate = fract(q) - centro;
    float raio = length(ate);
    float onda = sin((raio - fase * 0.34) * 58.0) * (1.0 - smoothstep(0.0, 0.07, abs(raio - fase * 0.34)));
    soma += (ate / max(raio, 0.001)) * onda * (1.0 - fase);
  }
  return soma;
}

// A lâmina de água acompanha o asfalto, que nunca é plano: é o que entorta o reflexo.
vec2 entortarAgua(vec2 lugar) {
  return (texture2D(uRelevo, lugar * 0.19).rg + texture2D(uRelevo, lugar * 0.053).rg - 1.0) * 0.3 * uNormais;
}

// O que o chão devolve: a cena vista de baixo, esticada na vertical como em lâmina de água. A rua tem ladeira e o
// espelho é um plano só: onde o chão foge dele, a força cai e fica só o céu refletido no molhado.
vec3 espelhar(vec3 cor, vec3 mundo, vec2 inclinacao, float quantoMolha, float poca) {
  float foraDoPlano = abs(dot(mundo, uPlanoDoReflexo.xyz) + uPlanoDoReflexo.w);
  float vale = quantoMolha * uTemReflexo * (1.0 - smoothstep(0.3, 2.4, foraDoPlano));
  if (vale < 0.004) return cor;
  vec4 noEspelho = uReflexoMatriz * vec4(mundo, 1.0);
  vec2 uv = noEspelho.xy / noEspelho.w + inclinacao * vec2(0.09, 0.2);
  float estica = mix(9.0, 2.0, poca) * uReflexoPixel.y;
  vec3 espelho = vec3(0.0);
  float pesos = 0.0;
  for (int i = -4; i <= 4; i++) {
    float peso = exp(-float(i * i) * 0.13);
    float treme = (sortearGota(floor(mundo.xz * 60.0) + float(i)) - 0.5) * 0.4;
    espelho += min(textureLod(uReflexo, clamp(uv + vec2(0.0, (float(i) + treme) * estica), 0.002, 0.998), mix(2.4, 0.4, poca)).rgb, vec3(5.0)) * peso;
    pesos += peso;
  }
  float rasante = 1.0 - max(dot(normalize(cameraPosition - mundo), uPlanoDoReflexo.xyz), 0.0);
  float forca = mix(0.05, 0.9, pow(rasante, 3.2)) * mix(0.62, 1.0, poca);
  return mix(cor, espelho / pesos, forca * vale);
}
`;

/** Os números do espelho da rua. `uTemReflexo` liga e desliga. */
export function criarNumerosDoEspelho() {
  return {
    uTemReflexo: { value: 0 }, uReflexo: { value: null },
    uReflexoMatriz: { value: new Matrix4() }, uReflexoPixel: { value: new Vector2(1, 1) }, uPlanoDoReflexo: { value: new Vector4(0, 1, 0, 0) },
  };
}
