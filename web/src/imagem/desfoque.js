import { Matrix4 } from 'three';
import { criarPasse } from './passe.js';

const TEMPO_DO_OBTURADOR = 1 / 52;

/**
 * Desfoque de movimento: descobre onde cada ponto do mundo estava no quadro anterior e borra
 * nessa direção. O carro do jogador fica de fora, porque a câmera anda junto com ele.
 * O alvo tem metade da tela: o que está borrado não precisa de mais, e o quarto número diz quanto usar dele.
 */
export function criarDesfoque() {
  const passe = criarPasse(FRAGMENTO, {
    uCena: { value: null },
    uProfundidade: { value: null },
    uTelaPraMundo: { value: new Matrix4() },
    uQuadroAnterior: { value: new Matrix4() },
    uMundoPraCarro: { value: new Matrix4() },
    uEscala: { value: 1 },
  });

  function pintar(renderer, { cena, profundidade, telaPraMundo, quadroAnterior, mundoPraCarro, dt, alvo }) {
    passe.uniformes.uCena.value = cena;
    passe.uniformes.uProfundidade.value = profundidade;
    passe.uniformes.uTelaPraMundo.value.copy(telaPraMundo);
    passe.uniformes.uQuadroAnterior.value.copy(quadroAnterior);
    passe.uniformes.uMundoPraCarro.value.copy(mundoPraCarro);
    passe.uniformes.uEscala.value = dt > 0.001 ? Math.min(2, TEMPO_DO_OBTURADOR / dt) : 0;
    passe.pintar(renderer, alvo);
  }

  return { pintar };
}

const FRAGMENTO = /* glsl */`
varying vec2 vUv;
uniform sampler2D uCena;
uniform sampler2D uProfundidade;
uniform mat4 uTelaPraMundo;
uniform mat4 uQuadroAnterior;
uniform mat4 uMundoPraCarro;
uniform float uEscala;

vec4 lerMundo(vec2 uv) {
  vec4 mundo = uTelaPraMundo * vec4(uv * 2.0 - 1.0, texture2D(uProfundidade, uv).r * 2.0 - 1.0, 1.0);
  return vec4(mundo.xyz / mundo.w, 1.0);
}

bool isDoCarro(vec4 mundo) {
  vec3 p = (uMundoPraCarro * mundo).xyz;
  return abs(p.x) < 1.12 && p.y > 0.035 && p.y < 1.35 && abs(p.z) < 3.0;
}

void main() {
  vec4 cor = vec4(min(texture2D(uCena, vUv).rgb, vec3(40.0)), 0.0);
  vec4 mundo = lerMundo(vUv);
  if (isDoCarro(mundo)) { gl_FragColor = cor; return; }
  vec4 antes = uQuadroAnterior * mundo;
  vec2 rastro = (vUv - (antes.xy / antes.w * 0.5 + 0.5)) * uEscala;
  float tamanho = length(rastro);
  if (tamanho < 0.0006 || antes.w <= 0.0) { gl_FragColor = cor; return; }
  rastro *= min(1.0, 0.075 / tamanho);
  float sorteio = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 soma = cor.rgb;
  float pesos = 1.0;
  for (int i = 0; i < 9; i++) {
    float t = (float(i) + sorteio) / 9.0 - 0.5;
    vec2 uv = vUv + rastro * t;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 || isDoCarro(lerMundo(uv))) continue;
    soma += min(texture2D(uCena, uv).rgb, vec3(40.0));
    pesos += 1.0;
  }
  gl_FragColor = vec4(soma / pesos, smoothstep(0.0012, 0.005, tamanho));
}
`;
