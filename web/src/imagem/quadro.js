import { DepthTexture, HalfFloatType, LinearFilter, Matrix4, UnsignedIntType, Vector3, WebGLRenderTarget } from 'three';
import { criarBrilho } from './brilho.js';
import { criarCortina } from './cortina.js';
import { criarDesfoque } from './desfoque.js';
import { criarEspelho } from './espelho.js';
import { criarLuzNoAr } from './luz-no-ar.js';
import { criarRevelacao } from './revelacao.js';

const LONGE_DO_SOL = 2000;
const OLHO_ACOSTUMA = 1.7; //        por segundo: no túnel a câmera abre, e na saída o dia estoura por um instante

/**
 * Um quadro inteiro, nesta ordem: o reflexo da rua molhada, a cena em HDR, a luz no ar, o borrão de movimento, o brilho
 * que vaza e a passagem pra cor de tela. `numeros` são os que os materiais leem; `lampadas`, as mais perto da câmera.
 */
export function criarQuadro(renderer, cena, camera, { clima, amostras, escalaDoReflexo, reflexoACada = 1, numeros, lampadas = [] }) {
  const alvos = criarAlvos(amostras);
  const desfoque = criarDesfoque();
  const brilho = criarBrilho();
  const revelacao = criarRevelacao(clima);
  const cortina = criarCortina();
  const espelho = criarEspelho(numeros, escalaDoReflexo);
  const luzNoAr = lampadas.length ? criarLuzNoAr(lampadas, numeros, clima) : null;
  const matrizes = { telaPraMundo: new Matrix4(), mundoPraTela: new Matrix4(), quadroAnterior: new Matrix4() };
  const sol = new Vector3();
  let tamanho = { largura: 4, altura: 4 };
  let ligados = { reflexo: true, luz: true, desfoque: true, brilho: true, lente: true };
  let olho = 0;
  let ultimoPasso = { dt: 0, quadroAnterior: new Matrix4() }; // com o jogo parado, o borrão é o do último quadro andando
  let temSombraPronta = false;
  let quadros = 0;

  function ajustar(largura, altura) {
    tamanho = { largura, altura };
    alvos.cena.setSize(largura, altura);
    [alvos.noAr, alvos.borrada].forEach((alvo) => alvo.setSize(largura >> 1, altura >> 1));
    espelho.ajustar(largura, altura);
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

  /** Monta os programas de todos os materiais ao mesmo tempo, em vez de um por um no primeiro quadro. */
  async function montarProgramas() {
    renderer.setRenderTarget(alvos.cena); // o programa muda conforme pra onde se desenha
    const prontos = renderer.compileAsync(cena, camera);
    renderer.setRenderTarget(null);
    await prontos;
  }

  function aplicar(novos) {
    ligados = novos;
  }

  /** Só com rua molhada, e nunca dentro do túnel, que é seco. */
  function refletir({ plano, escuro }) {
    const isLigado = Boolean(clima.molhado > 0 && ligados.reflexo && plano && escuro < 0.98);
    numeros.uTemReflexo.value = isLigado ? 1 : 0;
    quadros += 1;
    // No celular o espelho é refeito um quadro sim, outro não: ele é borrado, e o atraso não se vê.
    if (!isLigado || (quadros > 2 && quadros % reflexoACada !== 0)) return;
    // No primeiro quadro a sombra ainda não existe, e o programa não aceita ler dela vazia.
    renderer.shadowMap.needsUpdate = !temSombraPronta;
    temSombraPronta = true;
    espelho.desenhar(renderer, cena, camera, plano);
  }

  function acostumarOOlho(escuro, dt) {
    olho = dt > 0 ? olho + (escuro - olho) * Math.min(1, dt * OLHO_ACOSTUMA) : escuro;
    return clima.exposicao * (1 + olho * (clima.lampadas > 0 ? 0.2 : 0.9));
  }

  function lembrarOPasso(dt) {
    if (dt > 0) ultimoPasso = { dt, quadroAnterior: ultimoPasso.quadroAnterior.copy(matrizes.quadroAnterior) };
    return ultimoPasso;
  }

  /** `momento`: { tempo, dt, vento, mundoPraCarro, escuro, plano }. */
  function desenhar(momento) {
    const { escuro = 0 } = momento;
    const passo = lembrarOPasso(momento.dt);
    atualizarMatrizes();
    refletir({ plano: momento.plano, escuro });
    renderer.shadowMap.needsUpdate = clima.temSombraDePerto || !temSombraPronta;
    temSombraPronta = true;
    renderer.setRenderTarget(alvos.cena);
    renderer.render(cena, camera);
    const imagem = alvos.cena.texture;
    const forcaNoAr = Math.max(clima.luzNoAr, escuro * 0.2);
    const forcaDoSol = clima.solNoAr * Math.max(0, 1 - escuro * 2);
    const temNoAr = Boolean(ligados.luz && luzNoAr && (forcaNoAr > 0.01 || forcaDoSol > 0));
    if (temNoAr) {
      luzNoAr.pintar(renderer, { profundidade: alvos.cena.depthTexture, telaPraMundo: matrizes.telaPraMundo, camera, tempo: momento.tempo, forca: forcaNoAr, forcaDoSol, chao: numeros.uFacho.value.z, alvo: alvos.noAr });
    }
    if (ligados.desfoque) {
      desfoque.pintar(renderer, { cena: imagem, profundidade: alvos.cena.depthTexture, ...matrizes, ...passo, mundoPraCarro: momento.mundoPraCarro, alvo: alvos.borrada });
    }
    const luzQueVaza = brilho.pintar(renderer, imagem, tamanho.largura, tamanho.altura);
    revelacao.pintar(renderer, {
      uCena: imagem, uBrilho: luzQueVaza, uBorrada: alvos.borrada.texture, uTemBorrada: ligados.desfoque ? 1 : 0, uNoAr: alvos.noAr.texture, uTemNoAr: temNoAr ? 1 : 0, uProfundidade: alvos.cena.depthTexture, uSolNaTela: acharSol(),
      uProporcao: tamanho.largura / tamanho.altura, uTempo: momento.tempo, uVento: momento.vento,
      uExposicao: acostumarOOlho(escuro, momento.dt), uTemBrilho: ligados.brilho ? 1 : 0, uTemRaios: ligados.luz ? 1 - escuro : 0, uTemLente: ligados.lente ? clima.gotaNaLente * Math.max(0, 1 - escuro * 1.5) : 0,
    }, null);
    cortina.pintar(renderer, tamanho);
    matrizes.quadroAnterior.copy(matrizes.mundoPraTela);
  }

  return { ajustar, desenhar, aplicar, montarProgramas, cortina };
}

function criarAlvos(amostras) {
  const emHdr = { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter };
  const cena = new WebGLRenderTarget(4, 4, { ...emHdr, depthBuffer: true, samples: amostras });
  cena.depthTexture = new DepthTexture(4, 4, UnsignedIntType);
  return { cena, noAr: new WebGLRenderTarget(4, 4, emHdr), borrada: new WebGLRenderTarget(4, 4, emHdr) };
}
