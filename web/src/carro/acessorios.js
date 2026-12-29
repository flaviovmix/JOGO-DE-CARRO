import { BoxGeometry, CanvasTexture, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { criarAsa, criarCaixa, criarCasco, criarTorneado, criarVareta } from './formas.js';
import { EIXO_DA_FRENTE, EIXO_DE_TRAS, ESCAPAMENTO, RAIO_DO_PARALAMA, RODA } from './medidas.js';
import { juntar } from './roda.js';

const LADOS = [-1, 1];

/** O que sai da lataria: asa, retrovisor, saia, escapamento, placa e o fundo preto que fecha o carro por baixo. */
export function criarAcessorios(materialDaPintura) {
  const grupo = new Group();
  const preto = new MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.55, side: DoubleSide });
  const escuro = new MeshBasicMaterial({ color: 0x030303, side: DoubleSide });
  const cromo = new MeshStandardMaterial({ color: 0xb9bdc4, roughness: 0.18, metalness: 1, side: DoubleSide });
  grupo.add(
    criarPeca(juntar([criarAsaDoTeto(), ...LADOS.map(criarCapaDoRetrovisor)]), materialDaPintura),
    criarPeca(juntar([...criarLaminaDaFrente(), ...criarSaias(), ...LADOS.map(criarHasteDoRetrovisor), ...criarDifusor(), criarAntena()]), preto),
    criarPeca(juntar([criarFundo(), ...criarCaixasDeRoda()]), escuro),
    criarPeca(juntar(LADOS.map(criarPonteira)), cromo),
    criarPlaca(),
  );
  return grupo;
}

function criarPeca(geometria, material) {
  const peca = new Mesh(geometria, material);
  peca.castShadow = true;
  peca.receiveShadow = true;
  return peca;
}

function criarAsaDoTeto() {
  return criarAsa({ largura: 1.12, corda: 0.3, espessura: 0.1, arco: 0.03, inclinacao: 0.02, y: 1.352, z: 1.4 });
}

function criarCapaDoRetrovisor(lado) {
  return criarCasco([
    { z: -0.56, x: lado * 0.955, y: 0.985, largura: 0.03, altura: 0.03 },
    { z: -0.5, x: lado * 0.96, y: 0.985, largura: 0.085, altura: 0.058, quina: 3 },
    { z: -0.42, x: lado * 0.965, y: 0.985, largura: 0.1, altura: 0.068, quina: 3.6 },
    { z: -0.39, x: lado * 0.965, y: 0.985, largura: 0.092, altura: 0.06, quina: 3.6 },
  ]);
}

function criarHasteDoRetrovisor(lado) {
  return criarVareta([lado * 0.83, 0.92, -0.5], [lado * 0.93, 0.965, -0.47], 0.016);
}

function criarLaminaDaFrente() {
  return [
    criarCaixa(1.5, 0.022, 0.34, [0, 0.17, -1.86]),
    ...LADOS.map((lado) => criarCaixa(0.2, 0.022, 0.28, [lado * 0.78, 0.17, -1.74], { y: lado * -0.5 })),
  ];
}

function criarSaias() {
  return LADOS.map((lado) => criarCaixa(0.09, 0.07, 1.86, [lado * 0.875, 0.165, -0.03]));
}

function criarDifusor() {
  return [-0.3, -0.15, 0, 0.15, 0.3].map((x) => criarCaixa(0.014, 0.13, 0.34, [x, 0.22, 1.9], { x: -0.25 }));
}

function criarAntena() {
  return criarCasco([
    { z: 1.02, y: 1.4, largura: 0.012, altura: 0.012 },
    { z: 1.12, y: 1.425, largura: 0.018, altura: 0.035 },
    { z: 1.2, y: 1.415, largura: 0.01, altura: 0.03 },
  ]);
}

/** Uma caixa preta por dentro: sem ela dava pra ver o chão através da roda. */
function criarFundo() {
  return new BoxGeometry(1.24, 0.5, 3.8).translate(0, 0.42, -0.04);
}

function criarCaixasDeRoda() {
  return [EIXO_DA_FRENTE, EIXO_DE_TRAS].flatMap((eixo) => LADOS.map((lado) => {
    const caixa = new CylinderGeometry(RAIO_DO_PARALAMA, RAIO_DO_PARALAMA, 0.3, 24, 1, true, 0, Math.PI);
    return caixa.rotateZ(Math.PI / 2).translate(lado * 0.76, RODA.raio, eixo);
  }));
}

function criarPonteira(lado) {
  return criarTorneado([[0.044, -0.1], [0.052, 0.07], [0.047, 0.078], [0.04, 0.06], [0.038, -0.1]], 24)
    .rotateY(-Math.PI / 2).translate(lado * ESCAPAMENTO.x, ESCAPAMENTO.y, ESCAPAMENTO.z - 0.02);
}

function criarPlaca() {
  const tela = document.createElement('canvas');
  tela.width = 320;
  tela.height = 104;
  const pincel = tela.getContext('2d');
  pincel.fillStyle = '#e9ebe6';
  pincel.fillRect(0, 0, 320, 104);
  pincel.fillStyle = '#123a8c';
  pincel.fillRect(0, 0, 320, 20);
  pincel.fillStyle = '#14161a';
  pincel.font = '900 62px Nunito, sans-serif';
  pincel.textAlign = 'center';
  pincel.textBaseline = 'middle';
  pincel.fillText('AFX 2026', 160, 65);
  const desenho = new CanvasTexture(tela);
  desenho.colorSpace = SRGBColorSpace;
  desenho.anisotropy = 4;
  const placa = new Mesh(new PlaneGeometry(0.4, 0.13), new MeshStandardMaterial({ map: desenho, roughness: 0.5, emissive: 0xffffff, emissiveMap: desenho, emissiveIntensity: 0.07 })); // a luzinha da placa
  placa.position.set(0, 0.605, 2.026);
  return placa;
}
