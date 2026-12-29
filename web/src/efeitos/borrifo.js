import { Color, Mesh, NormalBlending, ShaderMaterial, UniformsLib } from 'three';
import { EIXO_DA_FRENTE, EIXO_DE_TRAS, RODA } from '../carro/medidas.js';
import { criarFilaDeParticulas } from './fila-de-particulas.js';

const VELOCIDADE_CHEIA = 55; //  m/s
const POR_SEGUNDO = 210; //      de cada carro, com a rua encharcada
const DO_JOGADOR = 0.62; //      o do jogador solta menos, pra não tapar a vista

/** A água que o pneu levanta da rua molhada, do carro do jogador e dos carros do trânsito mais perto. */
export function criarBorrifo(clima, { borrifo: quantas }) {
  const fila = criarFilaDeParticulas(quantas);
  const uniformes = { ...UniformsLib.fog, uTempo: { value: 0 }, uCor: { value: new Color() }, uVermelho: { value: 0 } };
  clima.seguir(({ horizonteOposto, farol }) => {
    uniformes.uCor.value.copy(horizonteOposto).multiplyScalar(1.75).add(new Color(0.05, 0.045, 0.036));
    uniformes.uVermelho.value = farol > 0 ? 1 : 0;
  });
  const malha = new Mesh(fila.geometria, new ShaderMaterial({ uniforms: uniformes, vertexShader: VERTICE, fragmentShader: FRAGMENTO, transparent: true, depthWrite: false, blending: NormalBlending, fog: true }));
  malha.frustumCulled = false;
  malha.renderOrder = 15;
  const devendo = new Map();

  function aplicar({ particulas }) {
    malha.visible = particulas;
  }

  /** `carros`: [{ chave, x, y, z, rumo, velocidade, isJogador }]. No túnel a rua está seca. */
  function animar(carros, tempo, dt, escuro) {
    uniformes.uTempo.value = tempo;
    if (dt <= 0 || !malha.visible || escuro > 0.4) return;
    carros.forEach((carro) => soltar(carro, tempo, dt));
  }

  function soltar(carro, tempo, dt) {
    const intensidade = Math.min(1, Math.abs(carro.velocidade) / VELOCIDADE_CHEIA);
    const divida = (devendo.get(carro.chave) ?? 0) + dt * POR_SEGUNDO * intensidade ** 1.6 * clima.molhado * (0.35 + 0.65 * clima.chuva);
    devendo.set(carro.chave, divida % 1);
    for (let i = 0; i < Math.floor(divida); i += 1) soltarUma(carro, tempo, intensidade);
  }

  function soltarUma({ x, y, z, rumo, velocidade, isJogador }, tempo, intensidade) {
    const [sen, cos] = [Math.sin(rumo), Math.cos(rumo)];
    const roda = Math.random() < 0.5 ? -1 : 1;
    const pros = roda * (RODA.x + (Math.random() - 0.2) * 0.3);
    // Do carro do jogador a água sai das quatro rodas e corre junto dele por um instante: solta pra trás, passaria da câmera sem ser vista.
    const eixo = isJogador && Math.random() < 0.5 ? EIXO_DA_FRENTE : EIXO_DE_TRAS;
    const tras = eixo + 0.3 + Math.random() * (isJogador ? 0.5 : velocidade * 0.016);
    const origem = [x - sen * tras + cos * pros, y + 0.12 + Math.random() * 0.4, z + cos * tras + sen * pros];
    const puxa = velocidade * ((isJogador ? 0.8 : 0.42) + Math.random() * 0.2);
    const abre = roda * (isJogador ? 1.6 + Math.random() * 4.2 : 0.6 + Math.random() * 2.6) * intensidade;
    fila.nascer(tempo, origem, [sen * puxa + cos * abre, 1.4 + Math.random() * 3.6 * intensidade, -cos * puxa + sen * abre], (isJogador ? DO_JOGADOR : 0.9) + Math.random() * 0.0999);
  }

  return { malha, aplicar, animar, limpar: fila.limpar };
}

const VERTICE = /* glsl */`
#include <common>
#include <fog_pars_vertex>
attribute vec4 origem;
attribute vec4 velocidade;
uniform float uTempo;
varying vec2 vCanto;
varying float vForca;
varying float vPertoDoChao;
varying float vSorte;

void main() {
  float vida = 1.15;
  float idade = uTempo - origem.w;
  if (idade < 0.0 || idade > vida) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float freio = 2.6;
  vec3 p = origem.xyz + velocidade.xyz * (1.0 - exp(-freio * idade)) / freio;
  float subiu = max(p.y - 1.5 * idade * idade - origem.y, -0.3);
  p.y = origem.y + subiu;
  float t = idade / vida;
  vSorte = fract(velocidade.w * 91.7 + origem.w * 7.3);
  float tamanho = mix(0.22, 1.75, sqrt(t)) * (0.7 + 0.6 * vSorte);
  vec4 mvPosition = viewMatrix * vec4(p, 1.0);
  float angulo = vSorte * 6.28;
  mvPosition.xy += mat2(cos(angulo), -sin(angulo), sin(angulo), cos(angulo)) * position.xy * tamanho;
  vCanto = position.xy;
  vForca = velocidade.w * smoothstep(0.0, 0.08, t) * (1.0 - t) * (1.0 - t) * smoothstep(1.2, 4.5, -mvPosition.z);
  vPertoDoChao = exp(-max(subiu, 0.0) * 1.4) * (1.0 - t);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const FRAGMENTO = /* glsl */`
#include <common>
#include <fog_pars_fragment>
varying vec2 vCanto;
varying float vForca;
varying float vPertoDoChao;
varying float vSorte;
uniform vec3 uCor;
uniform float uVermelho;

void main() {
  float nuvem = 1.0 - smoothstep(0.0, 1.0, length(vCanto));
  nuvem *= 0.7 + 0.3 * sin(vCanto.x * 7.0 + vSorte * 20.0) * sin(vCanto.y * 6.0 + vSorte * 13.0);
  float alfa = nuvem * nuvem * vForca * 0.5;
  if (alfa < 0.003) discard;
  // No escuro a lanterna de trás acende a água perto do chão.
  vec3 cor = uCor + vec3(0.17, 0.012, 0.013) * vPertoDoChao * uVermelho;
  gl_FragColor = vec4(cor, alfa);
  #include <fog_fragment>
}
`;
