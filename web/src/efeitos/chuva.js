import { AdditiveBlending, BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector3 } from 'three';
import { LAMPADAS_NO_AR } from '../imagem/luz-no-ar.js';

const CAIXA = { x: 44, y: 22, z: 44 };

/**
 * Milhares de gotas numa caixa que acompanha a câmera. Quem sai por um lado entra pelo outro, e o risco de cada gota
 * aponta pra onde ela anda em relação à câmera: a 200 por hora, vem de frente. Perto de uma lâmpada ela acende.
 */
export function criarChuva(lampadas, { chuva, lampadas: forcaDasLampadas }, { gotas }) {
  const uniformes = {
    uTempo: { value: 0 }, uVelocidadeDaCamera: { value: new Vector3() }, uCaixa: { value: new Vector3(CAIXA.x, CAIXA.y, CAIXA.z) },
    uClaridade: { value: 0.27 }, uLampadasNoAr: { value: lampadas }, uLuzDasLampadas: { value: forcaDasLampadas * 1.6 }, uChao: { value: 0 }, uAoArLivre: { value: 1 },
  };
  const malha = new Mesh(criarGotas(gotas), new ShaderMaterial({ uniforms: uniformes, vertexShader: VERTICE, fragmentShader: FRAGMENTO, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending }));
  malha.frustumCulled = false;
  malha.renderOrder = 22;
  let isLigada = true;

  function aplicar({ particulas }) {
    isLigada = particulas;
    malha.visible = isLigada && chuva > 0;
  }

  /** `escuro` é o túnel: lá dentro não chove. */
  function animar(carro, tempo, escuro) {
    uniformes.uTempo.value = tempo;
    uniformes.uVelocidadeDaCamera.value.set(carro.vx, 0, carro.vz);
    uniformes.uChao.value = carro.y;
    uniformes.uAoArLivre.value = Math.max(0, 1 - escuro * 4);
    malha.visible = isLigada && chuva > 0 && uniformes.uAoArLivre.value > 0;
  }

  return { malha, aplicar, animar };
}

function criarGotas(quantas) {
  const geometria = new InstancedBufferGeometry();
  geometria.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
  geometria.setIndex([0, 1, 2, 0, 2, 3]);
  geometria.setAttribute('semente', new InstancedBufferAttribute(Float32Array.from({ length: quantas * 4 }, () => Math.random()), 4));
  geometria.instanceCount = quantas;
  return geometria;
}

const VERTICE = /* glsl */`
attribute vec4 semente;
uniform float uTempo;
uniform vec3 uVelocidadeDaCamera;
uniform vec3 uCaixa;
uniform float uClaridade;
uniform vec3 uLampadasNoAr[${LAMPADAS_NO_AR}];
uniform float uLuzDasLampadas;
uniform float uChao;
uniform float uAoArLivre;
varying float vClaro;
varying vec2 vRisco;

void main() {
  vec3 queda = vec3(1.4, -10.0 - semente.w * 3.0, 0.8);
  vec3 p = semente.xyz * uCaixa + queda * uTempo;
  p = mod(p - cameraPosition + uCaixa * 0.5, uCaixa) - uCaixa * 0.5 + cameraPosition;
  vec3 movimento = queda - uVelocidadeDaCamera;
  vec3 ponta = p + movimento / 110.0 * position.y;
  vec3 lado = normalize(cross(movimento, ponta - cameraPosition) + vec3(0.0001));
  float longe = length(ponta - cameraPosition);
  ponta += lado * position.x * (0.0045 + longe * 0.0007);
  float luz = 0.0;
  for (int i = 0; i < ${LAMPADAS_NO_AR}; i++) {
    vec3 ate = uLampadasNoAr[i] - p;
    luz += 9.0 / (dot(ate, ate) + 14.0);
  }
  float borda = (1.0 - smoothstep(uCaixa.x * 0.32, uCaixa.x * 0.5, longe)) * smoothstep(0.7, 2.2, longe);
  vClaro = (uClaridade + luz * uLuzDasLampadas) * borda * (0.4 + 0.6 * semente.w) * uAoArLivre;
  vRisco = position.xy;
  gl_Position = p.y < uChao ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(ponta, 1.0);
}
`;

const FRAGMENTO = /* glsl */`
varying float vClaro;
varying vec2 vRisco;
void main() {
  float miolo = (1.0 - vRisco.x * vRisco.x) * smoothstep(0.0, 0.2, vRisco.y) * (1.0 - smoothstep(0.7, 1.0, vRisco.y));
  gl_FragColor = vec4(vec3(0.82, 0.87, 0.95) * vClaro * miolo, 1.0);
}
`;
