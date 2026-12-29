import { BoxGeometry, BufferAttribute, Color, CylinderGeometry, Group, InstancedMesh, MeshBasicMaterial, MeshStandardMaterial, Object3D } from 'three';
import { criarCaixa } from '../carro/formas.js';
import { juntar } from '../carro/roda.js';
import { vestirDeSol } from '../ceu/material-com-sol.js';
import { criarFrotaAndando } from './frota-andando.js';
import { criarSorteio } from './repetir.js';

const ALCANCE = 850; //          m pra frente e pra trás do carro: quem sai por uma ponta entra pela outra
const FILEIRAS = [
  { tira: 'central-sentido-recreio', sentido: -1, faixas: 3, velocidade: [15, 21] },
  { tira: 'lateral-sentido-recreio', sentido: -1, faixas: 2, velocidade: [9, 14] },
  { tira: 'lateral-sentido-barra', sentido: 1, faixas: 2, velocidade: [9, 14] },
];
const FAROL = [1, 0.97, 0.9];
const LANTERNA = [0.75, 0.03, 0.03];
const CORREDORES = [{ tira: 'brt-sentido-barra', sentido: 1 }, { tira: 'brt-sentido-recreio', sentido: -1 }];

/** Carros nas pistas vizinhas e ônibus do BRT no corredor. Não entram na pista do jogo e não batem em ninguém. */
export function criarTransito(corte, { sombraLarga, clima }, { carrosNoTransito }, frota) {
  const grupo = new Group();
  const pecas = montarPecas(sombraLarga, clima);
  const sorteio = criarSorteio(77);
  const carros = Array.from({ length: carrosNoTransito }, (_, i) => nascer(FILEIRAS[i % FILEIRAS.length], sorteio));
  const onibus = Array.from({ length: 6 }, (_, i) => ({ ...CORREDORES[i % 2], s: sorteio() * ALCANCE * 2, faixa: 0, faixas: 1, rapidez: 14 + sorteio() * 3 }));
  const linhas = [...carros, ...onibus].map((veiculo) => ({ ...veiculo, tira: corte.tiras.find(({ nome }) => nome === veiculo.tira) }));
  const andando = criarFrotaAndando(frota, carros.length, sorteio);
  const osOnibus = pecas.map((par) => criarCopias(par, onibus.length));
  grupo.add(andando.grupo, ...osOnibus);
  const boneco = new Object3D();

  function animar(sDoJogador, dt) {
    linhas.forEach((veiculo, i) => {
      veiculo.s += veiculo.sentido * veiculo.rapidez * dt;
      const daqui = veiculo.s - sDoJogador;
      veiculo.s = sDoJogador + ((((daqui + ALCANCE) % (ALCANCE * 2)) + ALCANCE * 2) % (ALCANCE * 2)) - ALCANCE;
      pousar(veiculo);
      if (i < carros.length) andando.pousar(i, boneco.matrix);
      else osOnibus.forEach((malha) => malha.setMatrixAt(i - carros.length, boneco.matrix));
    });
    andando.atualizar();
    osOnibus.forEach((malha) => { malha.instanceMatrix.needsUpdate = true; });
  }

  /** Onde a pista vizinha não existe (ponte, túnel), o carro some debaixo do chão até ela voltar. */
  function pousar(veiculo) {
    const { s, tira, sentido, faixa, faixas } = veiculo;
    const medidas = corte.medirTira(tira, s);
    const largura = medidas.direita - medidas.esquerda;
    const cabem = Math.max(1, Math.floor(largura / 3.1));
    const existe = largura > 2.8 && s > 0 && s < corte.regua.comprimento && !corte.tunel[Math.floor(s / corte.regua.passo)];
    const d = medidas.esquerda + (largura * ((faixa % Math.min(cabem, faixas)) + 0.5)) / Math.min(cabem, faixas);
    const { x, y, z, rumo } = corte.regua.posicionar(s, d);
    boneco.position.set(x, existe ? y + (medidas.altoNaEsquerda + medidas.altoNaDireita) / 2 : -200, z);
    boneco.rotation.y = -rumo + (sentido < 0 ? Math.PI : 0);
    boneco.updateMatrix();
    veiculo.onde = existe ? { chave: veiculo, x, y: boneco.position.y, z, rumo: rumo + (sentido < 0 ? Math.PI : 0), velocidade: veiculo.rapidez } : null;
  }

  /** Os mais perto do jogador, pro borrifo da rua molhada: a tabela já está na posição deste quadro. */
  function listarPertos(sDoJogador, alcance) {
    return linhas.filter(({ s, onde }) => onde && Math.abs(s - sDoJogador) < alcance).map(({ onde }) => onde);
  }

  return { grupo, animar, aplicar: andando.aplicar, listarPertos };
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

/** O ônibus articulado do BRT, de poucas faces: é visto de longe e andando. De noite, farol e lanterna acesos. */
function montarPecas(sombraLarga, clima) {
  const vestir = (material) => vestirDeSol(material, sombraLarga, { nome: 'comum' });
  const pneu = vestir(new MeshStandardMaterial({ color: 0x0c0d0e, roughness: 0.9 }));
  const vidro = vestir(new MeshStandardMaterial({ color: 0x0d1417, roughness: 0.1, metalness: 0.2 }));
  const luzes = new MeshBasicMaterial({ vertexColors: true, color: new Color().setScalar(clima.farol > 0 ? 7 : 0.75) });
  return [
    [juntar([criarCaixa(2.5, 2.35, 9.2, [0, 1.75, -4.9]), criarCaixa(2.5, 2.35, 6.8, [0, 1.75, 4.6])]), vestir(new MeshStandardMaterial({ color: 0xe3a008, roughness: 0.4 }))],
    [juntar([criarCaixa(2.52, 0.95, 9.0, [0, 2.2, -4.9]), criarCaixa(2.52, 0.95, 6.4, [0, 2.2, 4.6]), criarCaixa(2.3, 1.35, 0.08, [0, 2.0, -9.5]), criarCaixa(2.1, 1.0, 0.08, [0, 2.15, 8.0])]), vidro],
    [juntar([criarCaixa(2.4, 2.3, 1.7, [0, 1.75, 0.45]), criarCaixa(2.52, 0.5, 9.1, [0, 0.62, -4.9]), criarCaixa(2.52, 0.5, 6.7, [0, 0.62, 4.6]), criarCaixa(1.9, 0.25, 12, [0, 3.03, -1]), criarCaixa(2.4, 0.42, 0.1, [0, 0.72, -9.5]), criarCaixa(2.4, 0.5, 0.1, [0, 0.75, 8.0])]), vestir(new MeshStandardMaterial({ color: 0x7c8287, roughness: 0.7 }))],
    [juntar([-1.1, 1.1].flatMap((x) => [-7.4, -1.4, 5.8].map((z) => new CylinderGeometry(0.5, 0.5, 0.28, 16).rotateZ(Math.PI / 2).translate(x, 0.5, z)))), pneu],
    [criarLuzesDoOnibus(), luzes],
  ];
}

/** Farol, lanterna e o painel de destino em cima do para-brisa. */
function criarLuzesDoOnibus() {
  return juntarComCor([
    ...[-0.92, 0.92].flatMap((x) => [
      pintarPeca(new BoxGeometry(0.36, 0.2, 0.06).translate(x, 0.95, -9.54), FAROL),
      pintarPeca(new BoxGeometry(0.2, 0.55, 0.06).translate(x * 1.18, 1.4, 8.04), LANTERNA),
    ]),
    pintarPeca(new BoxGeometry(1.7, 0.24, 0.06).translate(0, 2.8, -9.53), [1, 0.55, 0.08]),
  ]);
}

function pintarPeca(geometria, [r, g, b]) {
  const comCor = geometria.toNonIndexed();
  comCor.setAttribute('color', new BufferAttribute(new Float32Array(Array.from({ length: comCor.attributes.position.count }, () => [r, g, b]).flat()), 3));
  return comCor;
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
