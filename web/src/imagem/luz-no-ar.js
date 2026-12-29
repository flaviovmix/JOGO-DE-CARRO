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
 * Luz volumétrica: quanto da luz se espalha no ar úmido entre a câmera e o que ela vê. A de cada lâmpada tem solução exata
 * (arco tangente). A do sol anda passo a passo perguntando à sombra larga se ali bate sol com sombra em volta: é o vão entre
 * as copas que vira raio. `lampadas` é a lista de Vector3 das mais perto; `numeros`, os da sombra larga.
 */
export function criarLuzNoAr(lampadas, numeros, clima) {
  const passe = criarPasse(FRAGMENTO, {
    uProfundidade: { value: null }, uTelaPraMundo: { value: new Matrix4() }, uCamera: { value: new Vector3() },
    uLampadasNoAr: { value: lampadas }, uForca: { value: 0 }, uTempo: { value: 0 },
    uSombraLarga: numeros.uSombraLarga, uCaixaDaSombra: numeros.uCaixaDaSombra, uSolDeitado: numeros.uSolDeitado,
    uForcaDoSol: { value: 0 }, uCorDoSol: { value: clima.corDoSol }, uChao: { value: 0 },
  });

  /** Pinta só a luz, no alvo dado (que pode ser menor que a tela): quem revela a imagem soma. */
  function pintar(renderer, { profundidade, telaPraMundo, camera, tempo, forca, forcaDoSol, chao, alvo }) {
    const { uniformes } = passe;
    uniformes.uProfundidade.value = profundidade;
    uniformes.uTelaPraMundo.value.copy(telaPraMundo);
    uniformes.uCamera.value.setFromMatrixPosition(camera.matrixWorld);
    uniformes.uForca.value = forca;
    uniformes.uForcaDoSol.value = forcaDoSol;
    uniformes.uChao.value = chao;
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
uniform float uForcaDoSol;
uniform vec3 uCorDoSol;
uniform float uChao;
uniform sampler2D uSombraLarga;
uniform vec4 uCaixaDaSombra;
uniform vec2 uSolDeitado;

const float ALTO_DA_COPA = 11.0; // m: acima disso não tem copa pra fazer vão
const float SOL_ATE = 90.0;

// 1 onde o sol passa entre duas sombras. No campo aberto é 0: ali a luz é igual por toda parte e não desenha raio.
float acharVao(vec3 lugar) {
  vec2 uv = (lugar.xz - uSolDeitado * max(lugar.y - uChao, 0.0) - uCaixaDaSombra.xy) * uCaixaDaSombra.zw;
  vec2 aqui = textureLod(uSombraLarga, uv, 1.0).rg;
  vec2 emVolta = textureLod(uSombraLarga, uv, 5.0).rg;
  vec2 dentro = step(abs(uv - 0.5), vec2(0.48));
  return aqui.x * aqui.y * smoothstep(0.05, 0.6, 1.0 - emVolta.x * emVolta.y) * dentro.x * dentro.y;
}

// Quantos metros de raio de sol o olhar atravessa até o que ele vê.
float contarSol(vec3 raio, float ateOFim) {
  float ate = min(ateOFim, SOL_ATE);
  float sorte = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float soma = 0.0;
  for (int i = 0; i < 14; i++) {
    float t = (float(i) + sorte) / 14.0;
    float onde = ate * t * t; // mais passos perto da câmera, onde o raio é fino
    vec3 lugar = uCamera + raio * onde;
    soma += acharVao(lugar) * 2.0 * t * (1.0 - smoothstep(ALTO_DA_COPA * 0.6, ALTO_DA_COPA, lugar.y - uChao));
  }
  return soma / 14.0 * ate;
}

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
  if (uForca > 0.0) for (int i = 0; i < ${LAMPADAS_NO_AR}; i++) luz += espalharLuz(raio, ateOFim, uLampadasNoAr[i]);
  float sol = uForcaDoSol > 0.0 ? contarSol(raio, ateOFim) : 0.0;
  float vento = 0.88 + 0.12 * sin(raio.x * 21.0 + uTempo * 0.9) * sin(raio.y * 33.0 - uTempo * 0.6);
  gl_FragColor = vec4(vec3(1.0, 0.78, 0.52) * luz * uForca * vento + uCorDoSol * sol * uForcaDoSol, 1.0);
}
`;
