import { Mesh } from 'three';
import { criarCaixa } from '../carro/formas.js';
import { repetir } from './repetir.js';

const FUNDO = -400; //          m: bem embaixo da terra, onde nenhuma câmera olha
const DESENHA_ATE = 6; //       vezes: a placa só acaba de preparar um material quando desenha com ele

/**
 * Uma pecinha escondida por material, desenhada nos primeiros quadros e só neles. O que aparece no fim da avenida (o túnel, o
 * teto do metrô, o último posto) a placa prepararia na hora, e o jogo dava um tranco. `emCopias` são os materiais que o jogo
 * usa em muitas cópias de uma peça só, cada uma com a cor dela: pra placa é outro programa.
 */
export function esconderAmostras(materiais, emCopias = []) {
  const cisco = criarCaixa(0.01, 0.01, 0.01, [0, FUNDO, 0]);
  const sozinhas = materiais.map((material) => new Mesh(cisco, material));
  const copias = emCopias.flatMap((material) => [{ cor: 0xffffff }, {}].flatMap((jeito) => repetir([[cisco, material]], [{ x: 0, y: 0, z: 0, ...jeito }])));
  return [...sozinhas, ...copias].map((amostra) => {
    let vezes = 0;
    amostra.frustumCulled = false;
    amostra.onAfterRender = () => { vezes += 1; if (vezes >= DESENHA_ATE) amostra.visible = false; };
    return amostra;
  });
}
