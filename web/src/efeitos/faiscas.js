import { AdditiveBlending, DoubleSide, Mesh, ShaderMaterial, Vector3 } from 'three';
import { criarFilaDeParticulas } from './fila-de-particulas.js';

const NA_PANCADA_CHEIA = 90;

/** Faísca de quando o assoalho bate no chão (na lombada) ou a lataria raspa em alguma coisa. */
export function criarFaiscas({ faiscas: quantas }) {
  const fila = criarFilaDeParticulas(quantas);
  const uniformes = { uTempo: { value: 0 }, uVelocidadeDaCamera: { value: new Vector3() } };
  const malha = new Mesh(fila.geometria, new ShaderMaterial({ uniforms: uniformes, vertexShader: VERTICE, fragmentShader: FRAGMENTO, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending }));
  malha.frustumCulled = false;
  malha.renderOrder = 25;

  function animar(carro, tempo) {
    uniformes.uTempo.value = tempo;
    uniformes.uVelocidadeDaCamera.value.set(carro.vx, 0, carro.vz);
    if (carro.pancada < 0.18 || carro.chao === 'grama') return;
    for (let i = 0; i < carro.pancada * NA_PANCADA_CHEIA; i += 1) soltarUma(carro, tempo);
  }

  function soltarUma(carro, tempo) {
    const [sen, cos] = [Math.sin(carro.rumo), Math.cos(carro.rumo)];
    const [pros, tras] = [(Math.random() - 0.5) * 1.5, (Math.random() - 0.3) * 1.9];
    const origem = [carro.x - sen * tras + cos * pros, carro.y + 0.06, carro.z + cos * tras + sen * pros];
    const [segue, abre] = [0.4 + Math.random() * 0.45, (Math.random() - 0.5) * 8];
    fila.nascer(tempo, origem, [carro.vx * segue + cos * abre, 0.6 + Math.random() ** 2 * 5, carro.vz * segue + sen * abre], Math.random());
  }

  return { malha, animar, limpar: fila.limpar };
}

const VERTICE = /* glsl */`
attribute vec4 origem;
attribute vec4 velocidade;
uniform float uTempo;
uniform vec3 uVelocidadeDaCamera;
varying float vCalor;
varying vec2 vRisco;

void main() {
  float vida = 0.3 + velocidade.w * 0.5;
  float idade = uTempo - origem.w;
  if (idade < 0.0 || idade > vida) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 agora = velocidade.xyz * exp(-idade * 1.1) - vec3(0.0, 9.8 * idade, 0.0);
  float sobe = velocidade.y * idade - 4.9 * idade * idade;
  vec3 p = origem.xyz + vec3(velocidade.x, 0.0, velocidade.z) * (1.0 - exp(-idade * 1.1)) / 1.1;
  p.y += abs(sobe) * (sobe < 0.0 ? 0.4 : 1.0);
  vec3 movimento = agora - uVelocidadeDaCamera;
  vec3 ponta = p - movimento * (position.y * 0.5 + 0.5) / 70.0;
  vec3 lado = normalize(cross(movimento, ponta - cameraPosition) + vec3(0.0001));
  ponta += lado * position.x * (0.006 + length(ponta - cameraPosition) * 0.0007);
  vCalor = 1.0 - idade / vida;
  vRisco = position.xy;
  gl_Position = projectionMatrix * viewMatrix * vec4(ponta, 1.0);
}
`;

const FRAGMENTO = /* glsl */`
varying float vCalor;
varying vec2 vRisco;
void main() {
  float miolo = (1.0 - vRisco.x * vRisco.x) * (0.55 - vRisco.y * 0.45);
  vec3 cor = mix(vec3(1.0, 0.18, 0.02), vec3(1.0, 0.62, 0.2), vCalor);
  gl_FragColor = vec4(cor * miolo * vCalor * 13.0, 1.0);
}
`;
