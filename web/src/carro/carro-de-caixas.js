import { CylinderGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { criarCaixa } from './formas.js';
import { EIXO_DA_FRENTE, EIXO_DE_TRAS, RODA } from './medidas.js';
import { juntar } from './roda.js';

/** O carro antes da malha detalhada: três caixas e quatro cilindros. Só aparece com esse efeito desligado. */
export function criarCarroDeCaixas(cor) {
  const grupo = new Group();
  const pecas = [
    [juntar([criarCaixa(1.72, 0.62, 4.0, [0, 0.62, 0]), criarCaixa(1.4, 0.44, 2.2, [0, 1.13, 0.35])]), cor],
    [juntar([-1, 1].flatMap((lado) => [EIXO_DA_FRENTE, EIXO_DE_TRAS].map((z) => new CylinderGeometry(RODA.raio, RODA.raio, RODA.largura, 10).rotateZ(Math.PI / 2).translate(lado * RODA.x, RODA.raio, z)))), 0x101113],
  ];
  grupo.add(...pecas.map(([geometria, tom]) => new Mesh(geometria, new MeshStandardMaterial({ color: tom, roughness: 0.6 }))));
  grupo.children.forEach((peca) => { peca.castShadow = true; });
  grupo.visible = false;
  return grupo;
}
