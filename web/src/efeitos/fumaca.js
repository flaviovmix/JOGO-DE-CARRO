import { Color, Mesh, NormalBlending, ShaderMaterial, UniformsLib } from 'three';
import { EIXO_DA_FRENTE, EIXO_DE_TRAS, RODA } from '../carro/medidas.js';
import { criarFilaDeParticulas } from './fila-de-particulas.js';

const POR_SEGUNDO = 70; //      por roda, na derrapada cheia
const POEIRA = 1; //            somado no `extra`: a partícula é de terra, não de borracha

/** Fumaça branca do pneu que derrapa e poeira de terra de quem sai da pista. */
export function criarFumaca(clima, { fumaca: quantas }) {
  const fila = criarFilaDeParticulas(quantas);
  const luz = new Color();
  clima.seguir(({ corDoSol, horizonteOposto }) => luz.copy(corDoSol).multiplyScalar(0.55).add(horizonteOposto.clone().multiplyScalar(0.75)));
  const uniformes = {
    ...UniformsLib.fog, uTempo: { value: 0 }, uLuz: { value: luz },
    uBorracha: { value: new Color(0.62, 0.62, 0.63) }, uTerra: { value: new Color(0.42, 0.3, 0.18) },
  };
  const material = new ShaderMaterial({ uniforms: uniformes, vertexShader: VERTICE, fragmentShader: FRAGMENTO, transparent: true, depthWrite: false, blending: NormalBlending, fog: true });
  const malha = new Mesh(fila.geometria, material);
  malha.frustumCulled = false;
  malha.renderOrder = 20;
  const sobras = [0, 0, 0, 0];

  function animar(carro, tempo, dt) {
    uniformes.uTempo.value = tempo;
    if (dt <= 0 || carro.isNoAr) return;
    const isNaTerra = carro.chao === 'grama';
    [[-1, EIXO_DA_FRENTE], [1, EIXO_DA_FRENTE], [-1, EIXO_DE_TRAS], [1, EIXO_DE_TRAS]].forEach(([lado, eixo], i) => {
      const forca = isNaTerra ? medirPoeira(carro, eixo) : medirCantada(carro, eixo);
      sobras[i] += forca * POR_SEGUNDO * dt;
      while (sobras[i] >= 1) {
        sobras[i] -= 1;
        soltar(carro, lado * RODA.x, eixo, tempo, forca, isNaTerra);
      }
    });
  }

  function soltar(carro, aoLado, eixo, tempo, forca, isNaTerra) {
    const [sen, cos] = [Math.sin(carro.rumo), Math.cos(carro.rumo)];
    const origem = [carro.x - sen * eixo + cos * aoLado, carro.y + 0.12, carro.z + cos * eixo + sen * aoLado];
    const espalha = () => (Math.random() - 0.5) * 1.8;
    const velocidade = [carro.vx * 0.24 + espalha(), 0.7 + Math.random() * 0.9, carro.vz * 0.24 + espalha()];
    fila.nascer(tempo, origem, velocidade, Math.min(0.99, forca * 0.6 + Math.random() * 0.39) + (isNaTerra ? POEIRA : 0));
  }

  return { malha, animar, limpar: fila.limpar };
}

/** De 0 a 1: quanto o pneu deste eixo está cantando. A marca no chão e o som usam a mesma medida. */
export function medirCantada(carro, eixo) {
  const pressa = Math.min(1, Math.hypot(carro.vx, carro.vz) / 9);
  const escorrega = eixo > 0 ? carro.escorrega.tras : carro.escorrega.frente;
  const deLado = Math.min(1, Math.max(0, (escorrega - 0.17) / 0.28));
  const travada = eixo > 0 && carro.isMaoPuxada ? 0.7 : 0;
  const freada = carro.isFreando && carro.aceleracao.frente < -17 ? 0.24 : 0;
  return Math.max(deLado, travada, freada) * pressa;
}

function medirPoeira(carro, eixo) {
  const pressa = Math.min(1, Math.abs(carro.velocidade) / 26);
  return (eixo > 0 ? 0.75 : 0.35) * pressa;
}

const VERTICE = /* glsl */`
#include <common>
#include <fog_pars_vertex>
attribute vec4 origem;
attribute vec4 velocidade;
uniform float uTempo;
varying vec2 vLugar;
varying float vIdade;
varying float vForca;
varying float vIsTerra;

void main() {
  vIsTerra = step(1.0, velocidade.w);
  vForca = velocidade.w - vIsTerra;
  float vida = 0.7 + vForca * 1.5;
  vIdade = (uTempo - origem.w) / vida;
  if (vIdade < 0.0 || vIdade > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float anda = (1.0 - exp(-vIdade * vida * 1.7)) / 1.7;
  vec3 centro = origem.xyz + velocidade.xyz * anda;
  float tamanho = mix(0.16, 1.5 + vForca * 1.5, sqrt(vIdade));
  float gira = vForca * 40.0 + vIdade * (vForca - 0.5) * 2.0;
  vec2 canto = mat2(cos(gira), sin(gira), -sin(gira), cos(gira)) * position.xy;
  vLugar = position.xy;
  vec4 mvPosition = viewMatrix * vec4(centro, 1.0);
  mvPosition.xy += canto * tamanho;
  mvPosition.y += tamanho * 0.45;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const FRAGMENTO = /* glsl */`
#include <common>
#include <fog_pars_fragment>
varying vec2 vLugar;
varying float vIdade;
varying float vForca;
varying float vIsTerra;
uniform vec3 uLuz;
uniform vec3 uBorracha;
uniform vec3 uTerra;

float sortear(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(sortear(i), sortear(i + vec2(1.0, 0.0)), f.x), mix(sortear(i + vec2(0.0, 1.0)), sortear(i + vec2(1.0)), f.x), f.y);
}

void main() {
  float novelo = ruido(vLugar * 2.2 + vForca * 71.0) * 0.65 + ruido(vLugar * 5.3 + vForca * 33.0) * 0.35;
  float redonda = 1.0 - smoothstep(0.25, 1.0, length(vLugar) + (novelo - 0.5) * 0.75);
  float some = smoothstep(0.0, 0.08, vIdade) * pow(1.0 - vIdade, 1.5);
  float alfa = redonda * some * mix(0.16 + vForca * 0.3, 0.34, vIsTerra);
  if (alfa < 0.004) discard;
  vec3 cor = mix(uBorracha, uTerra, vIsTerra) * uLuz * (0.75 + 0.5 * (vLugar.y * 0.5 + 0.5) + novelo * 0.3);
  gl_FragColor = vec4(cor, alfa);
  #include <fog_fragment>
}
`;
