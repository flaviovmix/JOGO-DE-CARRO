import { Matrix4, Vector3 } from 'three';
import { criarPasse } from './passe.js';

/** Quantas lâmpadas entram na conta: as mais perto da câmera. O número é fixo no programa. */
export const LAMPADAS_NO_AR = 10;
export const LONGE_DE_TUDO = 1e5;

/** A lista cheia de lâmpadas longe demais pra iluminar: o programa sempre lê o mesmo número delas. */
export function criarLampadasApagadas() {
  return Array.from({ length: LAMPADAS_NO_AR }, () => new Vector3(LONGE_DE_TUDO, 0, 0));
}

/**
 * Luz volumétrica: quanto da luz de cada lâmpada se espalha no ar úmido entre a câmera e o que ela vê. A conta tem
 * solução exata (arco tangente), então não precisa andar passo a passo. `lampadas` é a lista de Vector3 das mais perto.
 */
export function criarLuzNoAr(lampadas) {
  const passe = criarPasse(FRAGMENTO, {
    uProfundidade: { value: null }, uTelaPraMundo: { value: new Matrix4() }, uCamera: { value: new Vector3() },
    uLampadasNoAr: { value: lampadas }, uForca: { value: 0 }, uTempo: { value: 0 },
  });

  /** Pinta só a luz, no alvo dado (que pode ser menor que a tela): quem revela a imagem soma. */
  function pintar(renderer, { profundidade, telaPraMundo, camera, tempo, forca, alvo }) {
    const { uniformes } = passe;
    uniformes.uProfundidade.value = profundidade;
    uniformes.uTelaPraMundo.value.copy(telaPraMundo);
    uniformes.uCamera.value.setFromMatrixPosition(camera.matrixWorld);
    uniformes.uForca.value = forca;
    uniformes.uTempo.value = tempo;
    passe.pintar(renderer, alvo);
  }

  return { pintar };
}

const FRAGMENTO = /* glsl */`
varying vec2 vUv;
uniform sampler2D uProfundidade;
uniform mat4 uTelaPraMundo;
uniform vec3 uCamera;
uniform vec3 uLampadasNoAr[${LAMPADAS_NO_AR}];
uniform float uForca;
uniform float uTempo;

float espalharLuz(vec3 raio, float ateOFim, vec3 lampada) {
  vec3 ate = lampada - uCamera;
  float projecao = dot(ate, raio);
  float afastamento = sqrt(max(dot(ate, ate) - projecao * projecao, 0.09));
  float soma = (atan((ateOFim - projecao) / afastamento) + atan(projecao / afastamento)) / afastamento;
  vec3 maisPerto = uCamera + raio * clamp(projecao, 0.0, ateOFim);
  float noCone = smoothstep(0.15, 0.95, (lampada.y - maisPerto.y) / max(length(maisPerto - lampada), 0.01));
  return soma * mix(0.05, 1.7, noCone * noCone) * exp(-length(ate) * 0.0075);
}

void main() {
  float z = texture2D(uProfundidade, vUv).r;
  vec4 mundo = uTelaPraMundo * vec4(vUv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0);
  vec3 caminho = mundo.xyz / mundo.w - uCamera;
  float ateOFim = min(length(caminho), 420.0);
  vec3 raio = normalize(caminho);
  float luz = 0.0;
  for (int i = 0; i < ${LAMPADAS_NO_AR}; i++) luz += espalharLuz(raio, ateOFim, uLampadasNoAr[i]);
  float vento = 0.88 + 0.12 * sin(raio.x * 21.0 + uTempo * 0.9) * sin(raio.y * 33.0 - uTempo * 0.6);
  gl_FragColor = vec4(vec3(1.0, 0.78, 0.52) * luz * uForca * vento, 1.0);
}
`;
