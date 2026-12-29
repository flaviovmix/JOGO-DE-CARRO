import { BufferGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { mergeGeometries } from '../../vendor/BufferGeometryUtils.js';
import { criarCaixa, criarTorneado, emIndice } from './formas.js';
import { EIXO_DA_FRENTE, EIXO_DE_TRAS, RODA } from './medidas.js';

const RAIOS_DO_ARO = 5;

/** As quatro rodas: o suporte vira com o volante e sobe com a mola; a roda gira dentro dele. */
export function criarRodas() {
  const pecas = criarPecas();
  const materiais = {
    pneu: new MeshStandardMaterial({ color: 0x0d0e10, roughness: 0.9 }),
    aro: new MeshStandardMaterial({ color: 0x8d9299, roughness: 0.24, metalness: 1 }),
    fundo: new MeshStandardMaterial({ color: 0x060607, roughness: 0.8 }),
    disco: new MeshStandardMaterial({ color: 0x6a6664, roughness: 0.42, metalness: 0.9, emissive: 0xff3a08, emissiveIntensity: 0 }),
    pinca: new MeshStandardMaterial({ color: 0xe0b000, roughness: 0.4 }),
  };
  const lugares = [[-1, EIXO_DA_FRENTE], [1, EIXO_DA_FRENTE], [-1, EIXO_DE_TRAS], [1, EIXO_DE_TRAS]];
  const rodas = lugares.map(([lado, z]) => montarRoda(pecas, materiais, lado, z));
  return { rodas, disco: materiais.disco };
}

function montarRoda(pecas, materiais, lado, z) {
  const suporte = new Group();
  suporte.position.set(lado * RODA.x, RODA.raio, z);
  // A calota nasce olhando pra direita (+x); a da esquerda dá meia volta.
  const virada = new Group();
  virada.rotation.y = lado < 0 ? Math.PI : 0;
  const giro = new Group();
  giro.add(...['pneu', 'aro', 'fundo'].map((nome) => criarPeca(pecas[nome], materiais[nome])));
  virada.add(giro, criarPeca(pecas.disco, materiais.disco), criarPeca(pecas.pinca, materiais.pinca));
  suporte.add(virada);
  return { suporte, giro, lado, isDaFrente: z < 0 };
}

function criarPeca(geometria, material) {
  const peca = new Mesh(geometria, material);
  peca.castShadow = true;
  peca.receiveShadow = true;
  return peca;
}

function criarPecas() {
  const { raio, largura } = RODA;
  const meia = largura / 2;
  const doAro = raio * 0.72;
  return {
    pneu: criarTorneado([
      [doAro, -meia * 0.95], [raio * 0.86, -meia * 1.04], [raio * 0.955, -meia * 0.98], [raio * 0.99, -meia * 0.84], [raio, -meia * 0.6],
      [raio, -meia * 0.32], [raio - 0.008, -meia * 0.3], [raio - 0.008, -meia * 0.24], [raio, -meia * 0.22],
      [raio, meia * 0.22], [raio - 0.008, meia * 0.24], [raio - 0.008, meia * 0.3], [raio, meia * 0.32],
      [raio, meia * 0.6], [raio * 0.99, meia * 0.84], [raio * 0.955, meia * 0.98], [raio * 0.86, meia * 1.04], [doAro, meia * 0.95],
    ], 48),
    aro: juntar([criarBordaDoAro(doAro, meia), ...criarRaios(doAro, meia), criarCubo(meia)]),
    fundo: criarTorneado([[0.02, meia * 0.05], [doAro * 0.98, meia * 0.02], [doAro * 0.98, -meia * 0.9], [0.02, -meia * 0.9]], 32),
    disco: criarTorneado([[0.06, meia * 0.12], [raio * 0.52, meia * 0.12], [raio * 0.52, meia * 0.28], [0.06, meia * 0.28]], 40),
    pinca: criarCaixa(0.075, 0.15, 0.085, [meia * 0.26, 0.035, raio * 0.47]),
  };
}

function criarBordaDoAro(doAro, meia) {
  return criarTorneado([[doAro * 0.98, meia * 0.05], [doAro * 0.93, meia * 0.62], [doAro * 0.96, meia * 0.94], [doAro * 1.02, meia * 0.99], [doAro * 1.03, meia * 0.9]], 48);
}

/** Cinco raios duplos, abrindo do miolo pra borda. */
function criarRaios(doAro, meia) {
  return Array.from({ length: RAIOS_DO_ARO * 2 }, (_, i) => {
    const angulo = (Math.floor(i / 2) / RAIOS_DO_ARO) * Math.PI * 2;
    const abre = i % 2 ? 0.17 : -0.17;
    return criarCaixa(0.03, doAro * 0.92, 0.034, [0, doAro * 0.5, 0], { z: -0.1 }).rotateX(abre).rotateX(angulo).translate(meia * 0.66, 0, 0);
  });
}

function criarCubo(meia) {
  return criarTorneado([[0.001, meia * 0.86], [0.045, meia * 0.84], [0.062, meia * 0.7], [0.066, meia * 0.2]], 20);
}

/** A junção pede todas as peças com índice e só com lugar, normal e uv. */
export function juntar(pecas) {
  return mergeGeometries(pecas.map((peca) => {
    const comIndice = emIndice(peca);
    const limpa = new BufferGeometry();
    ['position', 'normal', 'uv'].forEach((nome) => limpa.setAttribute(nome, comIndice.attributes[nome]));
    limpa.setIndex(comIndice.index);
    return limpa;
  }));
}
