import { DepthTexture, HalfFloatType, LinearFilter, Matrix4, UnsignedIntType, Vector3, WebGLRenderTarget } from 'three';
import { criarBrilho } from './brilho.js';
import { criarDesfoque } from './desfoque.js';
import { criarRevelacao } from './revelacao.js';

const LONGE_DO_SOL = 2000;

/** Um quadro inteiro: a cena em HDR, o borrão de movimento, o brilho que vaza e a passagem pra cor de tela. */
export function criarQuadro(renderer, cena, camera, { clima, amostras, temDesfoque }) {
  const alvos = criarAlvos(amostras);
  const desfoque = criarDesfoque();
  const brilho = criarBrilho();
  const revelacao = criarRevelacao(clima.exposicao);
  const matrizes = { telaPraMundo: new Matrix4(), mundoPraTela: new Matrix4(), quadroAnterior: new Matrix4() };
  const sol = new Vector3();
  let tamanho = { largura: 4, altura: 4 };

  function ajustar(largura, altura) {
    tamanho = { largura, altura };
    [alvos.cena, alvos.borrada].forEach((alvo) => alvo.setSize(largura, altura));
    brilho.ajustar(largura, altura);
  }

  function atualizarMatrizes() {
    camera.updateMatrixWorld();
    matrizes.mundoPraTela.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    matrizes.telaPraMundo.copy(matrizes.mundoPraTela).invert();
  }

  /** Onde o sol cai na tela, de 0 a 1; z é 1 quando ele está na frente da câmera. */
  function acharSol() {
    sol.copy(clima.direcaoDoSol).multiplyScalar(LONGE_DO_SOL).add(camera.position).applyMatrix4(camera.matrixWorldInverse);
    const isNaFrente = sol.z < 0;
    sol.applyMatrix4(camera.projectionMatrix);
    return sol.set(sol.x * 0.5 + 0.5, sol.y * 0.5 + 0.5, isNaFrente ? 1 : 0);
  }

  /** `momento`: { tempo, dt, vento, mundoPraCarro }. */
  function desenhar(momento) {
    atualizarMatrizes();
    renderer.shadowMap.needsUpdate = true;
    renderer.setRenderTarget(alvos.cena);
    renderer.render(cena, camera);
    let imagem = alvos.cena.texture;
    if (temDesfoque) {
      desfoque.pintar(renderer, { cena: imagem, profundidade: alvos.cena.depthTexture, ...matrizes, mundoPraCarro: momento.mundoPraCarro, dt: momento.dt, alvo: alvos.borrada });
      imagem = alvos.borrada.texture;
    }
    const luzQueVaza = brilho.pintar(renderer, imagem, tamanho.largura, tamanho.altura);
    revelacao.pintar(renderer, {
      uCena: imagem, uBrilho: luzQueVaza, uProfundidade: alvos.cena.depthTexture, uSolNaTela: acharSol(),
      uProporcao: tamanho.largura / tamanho.altura, uTempo: momento.tempo, uVento: momento.vento,
    }, null);
    matrizes.quadroAnterior.copy(matrizes.mundoPraTela);
  }

  return { ajustar, desenhar };
}

function criarAlvos(amostras) {
  const emHdr = { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter };
  const cena = new WebGLRenderTarget(4, 4, { ...emHdr, depthBuffer: true, samples: amostras });
  cena.depthTexture = new DepthTexture(4, 4, UnsignedIntType);
  return { cena, borrada: new WebGLRenderTarget(4, 4, emHdr) };
}
