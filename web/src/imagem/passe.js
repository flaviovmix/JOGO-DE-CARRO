import { BufferAttribute, BufferGeometry, Mesh, NoBlending, OrthographicCamera, ShaderMaterial } from 'three';

const VERTICE = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
const telaCheia = new BufferGeometry();
telaCheia.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));

/** Um passe é um efeito aplicado na imagem inteira: entra textura, sai textura (ou a tela, com alvo null). */
export function criarPasse(fragmento, uniformes, opcoes = {}) {
  const material = new ShaderMaterial({ uniforms: uniformes, vertexShader: VERTICE, fragmentShader: fragmento, depthTest: false, depthWrite: false, blending: NoBlending, ...opcoes });
  const malha = new Mesh(telaCheia, material);
  malha.frustumCulled = false;

  function pintar(renderer, alvo) {
    renderer.setRenderTarget(alvo);
    renderer.render(malha, camera);
  }

  /** Manda a placa montar o programa sem parar a tela; dá pra fazer outra coisa enquanto isso. */
  function montarPrograma(renderer, alvo) {
    renderer.setRenderTarget(alvo);
    const pronto = renderer.compileAsync(malha, camera);
    renderer.setRenderTarget(null);
    return pronto;
  }

  return { uniformes, pintar, montarPrograma, dispose: () => material.dispose() };
}
