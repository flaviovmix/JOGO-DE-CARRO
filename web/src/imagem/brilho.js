import { CustomBlending, HalfFloatType, LinearFilter, OneFactor, Vector2, WebGLRenderTarget } from 'three';
import { criarPasse } from './passe.js';

const NIVEIS = 6;

/** Brilho HDR: só o que passa do branco vaza luz. Encolhe a imagem em degraus e devolve somando. */
export function criarBrilho() {
  const degraus = Array.from({ length: NIVEIS }, () => new WebGLRenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter }));
  const encolher = criarPasse(ENCOLHE, { uImagem: { value: null }, uPixel: { value: new Vector2() }, uCorte: { value: 0 } });
  const devolver = criarPasse(DEVOLVE, { uImagem: { value: null }, uPixel: { value: new Vector2() }, uPeso: { value: 1 } }, { blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, transparent: true });

  function ajustar(largura, altura) {
    degraus.forEach((degrau, i) => degrau.setSize(Math.max(2, largura >> (i + 1)), Math.max(2, altura >> (i + 1))));
  }

  function pintar(renderer, imagem, largura, altura) {
    let origem = { texture: imagem, width: largura, height: altura };
    degraus.forEach((degrau, i) => {
      encolher.uniformes.uImagem.value = origem.texture;
      encolher.uniformes.uPixel.value.set(1 / origem.width, 1 / origem.height);
      encolher.uniformes.uCorte.value = i === 0 ? 1 : 0;
      encolher.pintar(renderer, degrau);
      origem = degrau;
    });
    const limpavaSozinho = renderer.autoClear;
    renderer.autoClear = false;
    for (let i = NIVEIS - 1; i > 0; i -= 1) {
      devolver.uniformes.uImagem.value = degraus[i].texture;
      devolver.uniformes.uPixel.value.set(1 / degraus[i].width, 1 / degraus[i].height);
      devolver.pintar(renderer, degraus[i - 1]);
    }
    renderer.autoClear = limpavaSozinho;
    return degraus[0].texture;
  }

  return { ajustar, pintar };
}

const ENCOLHE = /* glsl */`
varying vec2 vUv;
uniform sampler2D uImagem;
uniform vec2 uPixel;
uniform float uCorte;

vec3 ler(vec2 desvio) {
  vec3 cor = min(texture2D(uImagem, vUv + desvio * uPixel).rgb, vec3(60.0));
  float claro = max(cor.r, max(cor.g, cor.b));
  float passa = max(claro - 0.95, 0.0) / max(claro, 0.0001);
  return mix(cor, cor * passa, uCorte);
}

void main() {
  vec3 soma = ler(vec2(0.0)) * 0.25;
  soma += (ler(vec2(-1.0, -1.0)) + ler(vec2(1.0, -1.0)) + ler(vec2(-1.0, 1.0)) + ler(vec2(1.0, 1.0))) * 0.125;
  soma += (ler(vec2(-2.0, 0.0)) + ler(vec2(2.0, 0.0)) + ler(vec2(0.0, -2.0)) + ler(vec2(0.0, 2.0))) * 0.0625;
  gl_FragColor = vec4(soma, 1.0);
}
`;

const DEVOLVE = /* glsl */`
varying vec2 vUv;
uniform sampler2D uImagem;
uniform vec2 uPixel;
uniform float uPeso;

void main() {
  vec3 soma = texture2D(uImagem, vUv).rgb * 4.0;
  soma += (texture2D(uImagem, vUv + vec2(-1.0, 0.0) * uPixel).rgb + texture2D(uImagem, vUv + vec2(1.0, 0.0) * uPixel).rgb + texture2D(uImagem, vUv + vec2(0.0, -1.0) * uPixel).rgb + texture2D(uImagem, vUv + vec2(0.0, 1.0) * uPixel).rgb) * 2.0;
  soma += texture2D(uImagem, vUv + vec2(-1.0, -1.0) * uPixel).rgb + texture2D(uImagem, vUv + vec2(1.0, -1.0) * uPixel).rgb + texture2D(uImagem, vUv + vec2(-1.0, 1.0) * uPixel).rgb + texture2D(uImagem, vUv + vec2(1.0, 1.0) * uPixel).rgb;
  gl_FragColor = vec4(soma / 16.0 * uPeso, 0.0);
}
`;

