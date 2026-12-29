import { FramebufferTexture, NormalBlending, Vector2 } from 'three';
import { criarPasse } from './passe.js';

const DURA = 0.9; //  s que a faixa leva pra atravessar a tela

/**
 * A faixa de luz que atravessa a tela quando um efeito liga ou desliga: do lado que ela já passou se vê a rua nova, do outro
 * a foto de como estava. Só funciona com o jogo parado, que é quando o painel está aberto.
 */
export function criarCortina() {
  const passe = criarPasse(FRAGMENTO, { uAntes: { value: null }, uOnde: { value: 0 }, uTela: { value: new Vector2() } }, { transparent: true, blending: NormalBlending });
  let antes = null;
  let andou = 1;

  /** Guarda a tela como está. Chamar logo depois de desenhar, antes de o navegador mostrar e limpar. */
  function guardar(renderer) {
    const { width, height } = renderer.domElement;
    if (antes?.image.width !== width || antes?.image.height !== height) {
      antes?.dispose();
      antes = new FramebufferTexture(width, height);
    }
    renderer.copyFramebufferToTexture(antes);
    passe.uniformes.uAntes.value = antes;
    andou = 0;
  }

  /** O relógio da faixa é o de verdade: ela anda com o jogo parado. */
  function avancar(dt) {
    andou = Math.min(1, andou + dt / DURA);
  }

  function pintar(renderer, { largura, altura }) {
    if (andou >= 1) return;
    passe.uniformes.uOnde.value = -0.04 + 1.08 * andou * andou * (3 - 2 * andou);
    passe.uniformes.uTela.value.set(largura, altura);
    const limpava = renderer.autoClear;
    renderer.autoClear = false;
    passe.pintar(renderer, null);
    renderer.autoClear = limpava;
  }

  return { guardar, avancar, pintar };
}

const FRAGMENTO = /* glsl */`
varying vec2 vUv;
uniform sampler2D uAntes;
uniform float uOnde;
uniform vec2 uTela;

void main() {
  float distancia = (vUv.x - uOnde) * uTela.x / uTela.y;
  float fio = exp(-abs(distancia) * 420.0) + exp(-abs(distancia) * 26.0) * 0.42;
  vec3 luz = vec3(0.82, 0.95, 1.0);
  gl_FragColor = distancia < 0.0 ? vec4(luz, min(fio, 1.0)) : vec4(texture2D(uAntes, vUv).rgb + luz * fio, 1.0);
}
`;
