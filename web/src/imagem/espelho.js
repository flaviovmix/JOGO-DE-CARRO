import { HalfFloatType, LinearMipmapLinearFilter, Matrix4, PerspectiveCamera, Vector3, WebGLRenderTarget } from 'three';

/** A camada de quem aparece no reflexo. A luz também precisa estar nela, senão o three monta programa novo. */
export const NO_REFLEXO = 1;
const VIRA_DE_PONTA_CABECA = new Matrix4().makeScale(1, -1, 1);
const DE_TELA_PRA_TEXTURA = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

/** Põe a peça (e tudo dentro dela) entre as que aparecem na rua molhada. */
export function mostrarNoReflexo(peca) {
  peca.traverse((parte) => parte.layers.enable(NO_REFLEXO));
  return peca;
}

/**
 * Reflexo planar numa rua com ladeira: a cena é desenhada de novo do outro lado do plano que encosta no chão logo à
 * frente da câmera, com a inclinação dele. `plano`: { ponto, normal }.
 */
export function criarEspelho(uniformes, escala) {
  const alvo = new WebGLRenderTarget(4, 4, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter });
  const deBaixo = new PerspectiveCamera();
  deBaixo.matrixAutoUpdate = false;
  deBaixo.layers.set(NO_REFLEXO);
  uniformes.uReflexo.value = alvo.texture;
  const rebate = new Matrix4();
  const ponto = new Vector3();

  function ajustar(largura, altura) {
    alvo.setSize(Math.max(2, Math.round(largura * escala)), Math.max(2, Math.round(altura * escala)));
    uniformes.uReflexoPixel.value.set(1 / alvo.width, 1 / alvo.height);
  }

  function encostarNoChao(plano) {
    const { x, y, z } = plano.normal;
    const d = -ponto.copy(plano.ponto).dot(plano.normal);
    uniformes.uPlanoDoReflexo.value.set(x, y, z, d);
    rebate.set(1 - 2 * x * x, -2 * x * y, -2 * x * z, -2 * x * d, -2 * x * y, 1 - 2 * y * y, -2 * y * z, -2 * y * d, -2 * x * z, -2 * y * z, 1 - 2 * z * z, -2 * z * d, 0, 0, 0, 1);
  }

  function desenhar(renderer, cena, camera, plano) {
    encostarNoChao(plano);
    deBaixo.matrix.copy(rebate).multiply(camera.matrixWorld).multiply(VIRA_DE_PONTA_CABECA);
    deBaixo.projectionMatrix.copy(camera.projectionMatrix);
    deBaixo.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    deBaixo.updateMatrixWorld(true);
    uniformes.uReflexoMatriz.value.copy(DE_TELA_PRA_TEXTURA).multiply(deBaixo.projectionMatrix).multiply(deBaixo.matrixWorldInverse);
    renderer.setRenderTarget(alvo);
    renderer.render(cena, deBaixo);
  }

  return { ajustar, desenhar };
}
