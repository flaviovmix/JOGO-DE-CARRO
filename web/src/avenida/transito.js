import { BoxGeometry, BufferAttribute, Color, CylinderGeometry, Group, InstancedMesh, MeshStandardMaterial, Object3D } from 'three';
import { criarCaixa, criarCasco } from '../carro/formas.js';
import { juntar } from '../carro/roda.js';
import { criarSorteio } from './repetir.js';

const ALCANCE = 850; //          m pra frente e pra trás do carro: quem sai por uma ponta entra pela outra
const CORES = [0xd9dbdc, 0xe9eaea, 0x8f9498, 0x1b1d20, 0x34383d, 0x6b1518, 0x1d3557, 0x9aa1a6, 0xc7c9c9, 0x7a5a2c];
const FILEIRAS = [
  { tira: 'central-sentido-recreio', sentido: -1, faixas: 3, velocidade: [15, 21] },
  { tira: 'lateral-sentido-recreio', sentido: -1, faixas: 2, velocidade: [9, 14] },
  { tira: 'lateral-sentido-barra', sentido: 1, faixas: 2, velocidade: [9, 14] },
];
const CORREDORES = [{ tira: 'brt-sentido-barra', sentido: 1 }, { tira: 'brt-sentido-recreio', sentido: -1 }];

/** Carros nas pistas vizinhas e ônibus do BRT no corredor. Não entram na pista do jogo e não batem em ninguém. */
export function criarTransito(corte, { carrosNoTransito }) {
  const grupo = new Group();
  const pecas = montarPecas();
  const sorteio = criarSorteio(77);
  const carros = Array.from({ length: carrosNoTransito }, (_, i) => nascer(FILEIRAS[i % FILEIRAS.length], sorteio));
  const onibus = Array.from({ length: 6 }, (_, i) => ({ ...CORREDORES[i % 2], s: sorteio() * ALCANCE * 2, faixa: 0, faixas: 1, rapidez: 14 + sorteio() * 3 }));
  const linhas = [...carros, ...onibus].map((veiculo) => ({ ...veiculo, tira: corte.tiras.find(({ nome }) => nome === veiculo.tira) }));
  const malhas = { carro: pecas.carro.map((par) => criarCopias(par, carros.length)), onibus: pecas.onibus.map((par) => criarCopias(par, onibus.length)) };
  const cor = new Color();
  carros.forEach((carro, i) => malhas.carro[0].setColorAt(i, cor.setHex(CORES[Math.floor(sorteio() * CORES.length)])));
  grupo.add(...malhas.carro, ...malhas.onibus);
  const boneco = new Object3D();

  function animar(sDoJogador, dt) {
    linhas.forEach((veiculo, i) => {
      veiculo.s += veiculo.sentido * veiculo.rapidez * dt;
      const daqui = veiculo.s - sDoJogador;
      veiculo.s = sDoJogador + ((((daqui + ALCANCE) % (ALCANCE * 2)) + ALCANCE * 2) % (ALCANCE * 2)) - ALCANCE;
      const isCarro = i < carros.length;
      pousar(veiculo);
      (isCarro ? malhas.carro : malhas.onibus).forEach((malha) => malha.setMatrixAt(isCarro ? i : i - carros.length, boneco.matrix));
    });
    [...malhas.carro, ...malhas.onibus].forEach((malha) => { malha.instanceMatrix.needsUpdate = true; });
  }

  /** Onde a pista vizinha não existe (ponte, túnel), o carro some debaixo do chão até ela voltar. */
  function pousar({ s, tira, sentido, faixa, faixas }) {
    const medidas = corte.medirTira(tira, s);
    const largura = medidas.direita - medidas.esquerda;
    const cabem = Math.max(1, Math.floor(largura / 3.1));
    const existe = largura > 2.8 && s > 0 && s < corte.regua.comprimento && !corte.tunel[Math.floor(s / corte.regua.passo)];
    const d = medidas.esquerda + (largura * ((faixa % Math.min(cabem, faixas)) + 0.5)) / Math.min(cabem, faixas);
    const { x, y, z, rumo } = corte.regua.posicionar(s, d);
    boneco.position.set(x, existe ? y + (medidas.altoNaEsquerda + medidas.altoNaDireita) / 2 : -200, z);
    boneco.rotation.y = -rumo + (sentido < 0 ? Math.PI : 0);
    boneco.updateMatrix();
  }

  return { grupo, animar, carro: pecas.carro };
}

function nascer({ tira, sentido, faixas, velocidade }, sorteio) {
  return { tira, sentido, faixas, faixa: Math.floor(sorteio() * faixas), s: sorteio() * ALCANCE * 2, rapidez: velocidade[0] + sorteio() * (velocidade[1] - velocidade[0]) };
}

function criarCopias([geometria, material], quantos) {
  const copias = new InstancedMesh(geometria, material, quantos);
  copias.frustumCulled = false;
  copias.castShadow = true;
  return copias;
}

/** Carro comum e ônibus articulado, de poucas faces: são vistos de longe e andando. */
function montarPecas() {
  const pneu = new MeshStandardMaterial({ color: 0x0c0d0e, roughness: 0.9 });
  const vidro = new MeshStandardMaterial({ color: 0x0d1417, roughness: 0.1, metalness: 0.2 });
  const luzes = new MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: 0x552211, emissiveIntensity: 0.4 });
  return {
    carro: [
      [criarLatariaComum(), new MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.15 })],
      [criarVidrosComuns(), vidro],
      [juntar([-0.72, 0.72].flatMap((x) => [-1.3, 1.25].map((z) => new CylinderGeometry(0.31, 0.31, 0.2, 14).rotateZ(Math.PI / 2).translate(x, 0.31, z)))), pneu],
      [criarLuzesComuns(), luzes],
    ],
    onibus: [
      [juntar([criarCaixa(2.5, 2.35, 9.2, [0, 1.75, -4.9]), criarCaixa(2.5, 2.35, 6.8, [0, 1.75, 4.6])]), new MeshStandardMaterial({ color: 0xe3a008, roughness: 0.4 })],
      [juntar([criarCaixa(2.52, 0.95, 9.0, [0, 2.2, -4.9]), criarCaixa(2.52, 0.95, 6.4, [0, 2.2, 4.6]), criarCaixa(2.3, 1.3, 0.06, [0, 2.05, -9.52])]), vidro],
      [juntar([criarCaixa(2.4, 2.3, 1.7, [0, 1.75, 0.45]), criarCaixa(2.52, 0.5, 9.1, [0, 0.62, -4.9]), criarCaixa(2.52, 0.5, 6.7, [0, 0.62, 4.6]), criarCaixa(1.9, 0.25, 12, [0, 3.03, -1])]), new MeshStandardMaterial({ color: 0x7c8287, roughness: 0.7 })],
      [juntar([-1.1, 1.1].flatMap((x) => [-7.4, -1.4, 5.8].map((z) => new CylinderGeometry(0.5, 0.5, 0.28, 16).rotateZ(Math.PI / 2).translate(x, 0.5, z)))), pneu],
    ],
  };
}

function criarLatariaComum() {
  return juntar([
    criarCasco([
      { z: -2.06, y: 0.5, largura: 0.72, altura: 0.24, quina: 5 }, { z: -1.94, y: 0.54, largura: 0.83, altura: 0.31, quina: 6 }, { z: -0.9, y: 0.58, largura: 0.86, altura: 0.32, quina: 6 },
      { z: 0.9, y: 0.6, largura: 0.86, altura: 0.34, quina: 6 }, { z: 1.92, y: 0.62, largura: 0.84, altura: 0.36, quina: 6 }, { z: 2.04, y: 0.6, largura: 0.76, altura: 0.3, quina: 5 },
    ]),
    criarCasco([
      { z: -0.95, y: 0.95, largura: 0.66, altura: 0.06, quina: 5 }, { z: -0.25, y: 1.12, largura: 0.62, altura: 0.32, quina: 5 },
      { z: 0.9, y: 1.12, largura: 0.62, altura: 0.34, quina: 5 }, { z: 1.7, y: 1.0, largura: 0.64, altura: 0.16, quina: 5 },
    ]),
  ]);
}

function criarVidrosComuns() {
  return criarCasco([
    { z: -0.99, y: 0.96, largura: 0.63, altura: 0.05, quina: 5 }, { z: -0.3, y: 1.1, largura: 0.655, altura: 0.25, quina: 6 },
    { z: 0.9, y: 1.1, largura: 0.655, altura: 0.26, quina: 6 }, { z: 1.76, y: 0.99, largura: 0.6, altura: 0.12, quina: 5 },
  ]);
}

function criarLuzesComuns() {
  const pintar = (geometria, [r, g, b]) => {
    const comCor = geometria.toNonIndexed();
    comCor.setAttribute('color', new BufferAttribute(new Float32Array(Array.from({ length: comCor.attributes.position.count }, () => [r, g, b]).flat()), 3));
    return comCor;
  };
  const pecas = [-0.6, 0.6].flatMap((x) => [
    pintar(new BoxGeometry(0.3, 0.12, 0.06).translate(x, 0.62, -1.99), [1, 0.97, 0.9]),
    pintar(new BoxGeometry(0.26, 0.16, 0.06).translate(x, 0.72, 1.99), [0.75, 0.03, 0.03]),
  ]);
  return juntarComCor(pecas);
}

function juntarComCor(pecas) {
  const [primeira] = pecas;
  const junta = primeira.clone();
  ['position', 'normal', 'uv', 'color'].forEach((nome) => {
    const listas = pecas.map((peca) => peca.attributes[nome].array);
    const total = new Float32Array(listas.reduce((soma, lista) => soma + lista.length, 0));
    listas.reduce((onde, lista) => { total.set(lista, onde); return onde + lista.length; }, 0);
    junta.setAttribute(nome, new BufferAttribute(total, primeira.attributes[nome].itemSize));
  });
  return junta;
}
