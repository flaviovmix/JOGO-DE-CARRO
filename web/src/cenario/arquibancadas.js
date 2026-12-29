import { BoxGeometry, BufferAttribute, CanvasTexture, Color, DoubleSide, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, Object3D, PlaneGeometry, SRGBColorSpace } from 'three';
import { mergeGeometries } from '../../vendor/BufferGeometryUtils.js';
import { emIndice } from '../carro/formas.js';

const FILEIRAS = 12;
const COMPRIMENTO = 62;
const DEGRAU = { fundo: 0.9, altura: 0.46 };
const FUNDO = FILEIRAS * DEGRAU.fundo;
const ALTURA_DO_TETO = 0.9 + FILEIRAS * DEGRAU.altura + 4;
const ROUPAS = [0xffc400, 0x007a3a, 0xf4f4f0, 0xc4121f, 0x1450c8, 0xe8641b, 0x14b8c4, 0x2b2d33, 0xd81b73];
const PELES = [0x8d5a3b, 0xc98f68, 0xe5b894, 0x5c3a26];

/** As arquibancadas da pista, nos lugares que a descrição dela manda, com gente que pula sozinha. */
export function criarArquibancadas({ tracado, relevo, pista }, { torcedores }) {
  const grupo = new Group();
  const tempo = { value: 0 };
  const estrutura = criarEstrutura();
  const concreto = new MeshLambertMaterial({ color: 0x9b958c });
  const teto = new MeshLambertMaterial({ color: 0x0b7a3b, side: DoubleSide });
  const faixa = new MeshLambertMaterial({ map: desenharFaixa(), side: DoubleSide });
  const pessoa = criarPessoa();
  const tecido = criarMaterialDaTorcida(tempo);
  const sombras = [];
  const obstaculos = pista.arquibancadas.map(({ s, d }) => {
    const { x, z, rumo } = tracado.posicionar(s, d);
    const arquibancada = new Group();
    arquibancada.position.set(x, relevo.lerGrade(x, z), z);
    // O fundo dela (+z) aponta pra longe da pista.
    arquibancada.rotation.y = -rumo + (Math.sign(d) * Math.PI) / 2;
    const pecas = [new Mesh(estrutura.degraus, concreto), new Mesh(estrutura.teto, teto)];
    const letreiro = new Mesh(new PlaneGeometry(COMPRIMENTO, 1.1), faixa);
    letreiro.position.set(0, ALTURA_DO_TETO - 0.1, -1.55);
    letreiro.rotation.y = Math.PI;
    arquibancada.add(...pecas, letreiro);
    grupo.add(arquibancada);
    arquibancada.updateMatrixWorld(true);
    grupo.add(criarTorcida(pessoa, tecido, arquibancada, Math.round(torcedores / pista.arquibancadas.length)));
    sombras.push(...pecas);
    return { x, z, giro: arquibancada.rotation.y, meiaLargura: COMPRIMENTO / 2 + 0.5, deFrente: -0.6, deFundo: FUNDO + 0.5 };
  });
  return { grupo, sombras, obstaculos, animar: (agora) => { tempo.value = agora; } };
}

function criarEstrutura() {
  const degraus = Array.from({ length: FILEIRAS }, (_, i) => {
    const altura = 0.9 + (i + 1) * DEGRAU.altura;
    return new BoxGeometry(COMPRIMENTO, altura, DEGRAU.fundo).translate(0, altura / 2, i * DEGRAU.fundo);
  });
  const costas = new BoxGeometry(COMPRIMENTO, ALTURA_DO_TETO, 0.3).translate(0, ALTURA_DO_TETO / 2, FUNDO + 0.1);
  const pilares = [-0.49, -0.25, 0, 0.25, 0.49].flatMap((onde) => [
    new BoxGeometry(0.34, ALTURA_DO_TETO, 0.34).translate(onde * COMPRIMENTO, ALTURA_DO_TETO / 2, FUNDO * 0.5),
  ]);
  const mureta = new BoxGeometry(COMPRIMENTO, 1.0, 0.18).translate(0, 0.9, -0.6);
  const teto = new BoxGeometry(COMPRIMENTO + 2, 0.24, FUNDO + 3).rotateX(-0.07).translate(0, ALTURA_DO_TETO + 0.35, FUNDO / 2 - 0.2);
  return { degraus: mergeGeometries([...degraus, costas, mureta, ...pilares]), teto };
}

function desenharFaixa() {
  const tela = document.createElement('canvas');
  tela.width = 2048;
  tela.height = 36;
  const pincel = tela.getContext('2d');
  pincel.fillStyle = '#0a3d22';
  pincel.fillRect(0, 0, tela.width, tela.height);
  pincel.font = '900 30px Nunito, sans-serif';
  pincel.textBaseline = 'middle';
  pincel.textAlign = 'center';
  for (let i = 0; i < 9; i += 1) {
    pincel.fillStyle = i % 2 ? '#f4f4ee' : '#ffc400';
    pincel.fillText('AFX', 114 + i * 228, 19);
  }
  const textura = new CanvasTexture(tela);
  textura.colorSpace = SRGBColorSpace;
  textura.anisotropy = 8;
  return textura;
}

/** Pessoa de poucas faces: pernas, tronco e cabeça. A cor da roupa vem de cada cópia. */
function criarPessoa() {
  const tronco = new BoxGeometry(0.4, 0.56, 0.24).translate(0, 0.5, 0);
  const pernas = new BoxGeometry(0.34, 0.24, 0.3).translate(0, 0.12, -0.05);
  const cabeca = new IcosahedronGeometry(0.13, 1).translate(0, 0.94, 0);
  const pessoa = mergeGeometries([tronco, pernas, cabeca].map(emIndice));
  const isCabeca = new Float32Array(pessoa.attributes.position.count);
  isCabeca.fill(1, tronco.attributes.position.count + pernas.attributes.position.count);
  pessoa.setAttribute('cabeca', new BufferAttribute(isCabeca, 1));
  return pessoa;
}

function criarMaterialDaTorcida(tempo) {
  const material = new MeshLambertMaterial({ color: 0xffffff });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTempo = tempo;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTempo;\nattribute float cabeca;\nattribute vec4 jeito;\nvarying vec4 vPele;')
      .replace('#include <begin_vertex>', PULO_DA_TORCIDA);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vPele;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vPele.rgb, step(0.5, vPele.a));');
  };
  return material;
}

// `jeito` traz a pele (rgb) e a fase do pulo (a): cada um comemora no próprio tempo.
const PULO_DA_TORCIDA = /* glsl */`
#include <begin_vertex>
vPele = vec4(jeito.rgb, cabeca);
float animo = max(0.0, sin(uTempo * (5.0 + jeito.a * 3.0) + jeito.a * 40.0));
transformed.y += animo * 0.16 * step(0.35, fract(jeito.a * 7.0));
transformed.x += sin(uTempo * 1.6 + jeito.a * 30.0) * 0.05;
`;

function criarTorcida(pessoa, material, arquibancada, quantos) {
  const geometria = pessoa.clone();
  const jeitos = new Float32Array(quantos * 4);
  const torcida = new InstancedMesh(geometria, material, quantos);
  const boneco = new Object3D();
  const matriz = new Matrix4();
  const cor = new Color();
  for (let i = 0; i < quantos; i += 1) {
    const fileira = Math.floor(Math.random() * FILEIRAS);
    boneco.position.set((Math.random() - 0.5) * (COMPRIMENTO - 1), 0.9 + (fileira + 1) * DEGRAU.altura, fileira * DEGRAU.fundo + (Math.random() - 0.5) * 0.2);
    boneco.scale.setScalar(0.92 + Math.random() * 0.24);
    boneco.updateMatrix();
    torcida.setMatrixAt(i, matriz.multiplyMatrices(arquibancada.matrixWorld, boneco.matrix));
    torcida.setColorAt(i, cor.setHex(sortearItem(ROUPAS)).multiplyScalar(0.6 + Math.random() * 0.4));
    cor.setHex(sortearItem(PELES)).toArray(jeitos, i * 4);
    jeitos[i * 4 + 3] = Math.random();
  }
  geometria.setAttribute('jeito', new InstancedBufferAttribute(jeitos, 4));
  torcida.computeBoundingSphere();
  return torcida;
}

function sortearItem(lista) {
  return lista[Math.floor(Math.random() * lista.length)];
}
