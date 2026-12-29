import { BoxGeometry, BufferAttribute, CylinderGeometry, Group, InstancedMesh, MeshBasicMaterial, MeshStandardMaterial, Object3D } from 'three';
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
const BALANCO = 0.22; //         parte da distância entre dois carros que cada um avança e atrasa sem alcançar o vizinho
const UMA_VOLTA_DO_BALANCO = [22, 40]; // s
const FAROL = [1, 0.97, 0.9];
const LANTERNA = [0.75, 0.03, 0.03];
const CORREDORES = [{ tira: 'brt-sentido-barra', sentido: 1, faixas: 1, velocidade: [14, 17] }, { tira: 'brt-sentido-recreio', sentido: -1, faixas: 1, velocidade: [14, 17] }];

/** Carros nas pistas vizinhas e ônibus do BRT no corredor. Não entram na pista do jogo e não batem em ninguém. */
export function criarTransito(corte, { sombraLarga, clima }, { carrosNoTransito }, frota) {
  const grupo = new Group();
  const pecas = montarPecas(sombraLarga, clima);
  const sorteio = criarSorteio(77);
  const carros = enfileirar(FILEIRAS, carrosNoTransito, sorteio);
  const onibus = enfileirar(CORREDORES, 6, sorteio);
  const linhas = [...carros, ...onibus].map((veiculo) => ({ ...veiculo, tira: corte.tiras.find(({ nome }) => nome === veiculo.tira) }));
  const andando = criarFrotaAndando(frota, carros.length, sorteio);
  const osOnibus = pecas.map((par) => criarCopias(par, onibus.length));
  grupo.add(andando.grupo, ...osOnibus);
  const boneco = new Object3D();
  let tempo = 0;

  function animar(sDoJogador, dt) {
    tempo += dt;
    linhas.forEach((veiculo, i) => {
      veiculo.naFila += veiculo.sentido * veiculo.rapidez * dt;
      const daqui = veiculo.naFila - sDoJogador;
      veiculo.naFila = sDoJogador + ((((daqui + ALCANCE) % (ALCANCE * 2)) + ALCANCE * 2) % (ALCANCE * 2)) - ALCANCE;
      veiculo.s = veiculo.naFila + veiculo.balanco * Math.sin(tempo * veiculo.compasso + veiculo.fase);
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

/**
 * Reparte os veículos pelas pistas, em fila: todos de uma pista na mesma velocidade e a uma distância certa, cada um avançando
 * e atrasando um pouco. Assim nenhum atravessa o outro, nem onde duas faixas viram uma.
 */
function enfileirar(pistas, quantos, sorteio) {
  const rapidezes = pistas.map(({ velocidade: [menor, maior] }) => menor + sorteio() * (maior - menor));
  const porPista = Math.ceil(quantos / pistas.length);
  const vao = (ALCANCE * 2) / porPista;
  return Array.from({ length: quantos }, (_, i) => {
    const { tira, sentido, faixas } = pistas[i % pistas.length];
    const [naPista, volta] = [Math.floor(i / pistas.length), UMA_VOLTA_DO_BALANCO[0] + sorteio() * (UMA_VOLTA_DO_BALANCO[1] - UMA_VOLTA_DO_BALANCO[0])];
    return {
      tira, sentido, faixas, faixa: Math.floor(sorteio() * faixas), naFila: naPista * vao, s: 0, rapidez: rapidezes[i % pistas.length],
      balanco: vao * BALANCO, compasso: (Math.PI * 2) / volta, fase: sorteio() * Math.PI * 2,
    };
  });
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
  const luzes = new MeshBasicMaterial({ vertexColors: true });
  clima.seguir(({ farol }) => luzes.color.setScalar(farol > 0 ? 7 : 0.75));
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
