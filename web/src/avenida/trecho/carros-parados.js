import { CanvasTexture, MeshBasicMaterial, PlaneGeometry } from 'three';
import { criarCaixa } from '../../carro/formas.js';
import { juntar } from '../../carro/roda.js';
import { criarSorteio, repetir } from '../repetir.js';
import { LARGURA_DA_VAGA, lerFileira } from './chao-do-trecho.js';

/** No Rio quase todo carro é branco, prata, cinza ou preto; o vermelho e o azul são um em dez. */
const CORES = [0xf0f1f1, 0xf0f1f1, 0xe2e4e5, 0xc9cdd0, 0xc9cdd0, 0xb4b9bd, 0x8f9498, 0x8f9498, 0x5c6165, 0x24262a, 0x24262a, 0x34383d, 0xe8e9e9, 0x7a1519, 0x1d3f6b];
const DE_RE = 0.35; //            parte que estaciona de ré
const LADO_DA_CASA = 60; //       m: os carros se juntam em casas deste tamanho, e cada casa escolhe a versão dela
const CHEIO_ATE = 95; //          m: mais longe que isso o carro parado vira a versão de poucas faces
const SOMBRA_ATE = 260; //         m: dali pra longe a sombra embaixo do carro já não se vê
const SOME_EM = { alta: 900, media: 600, leve: 380 };

/** Os carros parados nas vagas do trecho. De perto é o carro do trânsito; de longe, um de trinta faces. */
export function criarCarrosParados({ trecho }, nivel, pecasDoCarro, { ocupacao = 0.72, nome = 'alta' }) {
  const deLonge = [[criarCarroSimples(), pecasDoCarro[0][1]], [criarVidroSimples(), pecasDoCarro[1][1]]];
  const debaixo = [[new PlaneGeometry(2.5, 5).rotateX(-Math.PI / 2).translate(0, 0.03, 0), criarMaterialDaSombra()]];
  const casasVivas = new Set();

  function montar({ numero, origem }) {
    const sorteio = criarSorteio(numero + 4001);
    const porCasa = new Map();
    (trecho.pedacos[numero]?.vagas ?? []).forEach((fileira) => estacionar(lerFileira(fileira), sorteio).forEach((carro) => {
      const chave = `${Math.floor(carro.x / LADO_DA_CASA)},${Math.floor(carro.z / LADO_DA_CASA)}`;
      porCasa.set(chave, [...(porCasa.get(chave) ?? []), carro]);
    }));
    return [...porCasa.values()].flatMap((carros) => montarCasa(carros, origem));
  }

  function montarCasa(carros, origem) {
    const meio = { x: media(carros.map(({ x }) => x)), z: media(carros.map(({ z }) => z)) };
    const lugares = carros.map((carro) => ({ ...carro, x: carro.x - origem.x, y: nivel - origem.y, z: carro.z - origem.z }));
    const casa = { ...meio, perto: repetir(pecasDoCarro.slice(0, 3), lugares, { fazSombra: true }), longe: repetir(deLonge, lugares), sombra: repetir(debaixo, lugares) };
    casa.sombra.forEach((malha) => { malha.renderOrder = 2; });
    casa.perto.forEach((malha) => { malha.visible = false; });
    casasVivas.add(casa);
    return [...casa.perto, ...casa.longe, ...casa.sombra];
  }

  function estacionar({ centro, frente, aoLongo, quantas, rumo }, sorteio) {
    const cheia = ocupacao * (0.7 + sorteio() * 0.5);
    return Array.from({ length: quantas }, (_, i) => i).filter(() => sorteio() < cheia).map((i) => {
      const lugar = centro.clone().addScaledVector(aoLongo, i * LARGURA_DA_VAGA + (sorteio() - 0.5) * 0.25).addScaledVector(frente, (sorteio() - 0.5) * 0.35);
      const vira = sorteio() < DE_RE ? Math.PI : 0;
      return { x: lugar.x, z: lugar.y, giro: -rumo + vira + (sorteio() - 0.5) * 0.05, tamanho: 0.96 + sorteio() * 0.1, alto: 0.96 + sorteio() * 0.2, cor: CORES[Math.floor(sorteio() * CORES.length)] };
    });
  }

  /** A cada quadro, cada casa de carros mostra a versão da distância em que está. */
  function acompanhar({ x, z }) {
    casasVivas.forEach((casa) => {
      if (!casa.longe[0].parent) return;
      if (!casa.longe[0].parent.parent) { casasVivas.delete(casa); return; }
      const longe = Math.hypot(casa.x - x, casa.z - z);
      casa.perto.forEach((malha) => { malha.visible = longe < CHEIO_ATE; });
      casa.longe.forEach((malha) => { malha.visible = longe >= CHEIO_ATE && longe < SOME_EM[nome]; });
      casa.sombra.forEach((malha) => { malha.visible = longe < SOMBRA_ATE; });
    });
  }

  return { montar, acompanhar };
}

/** O escuro macio embaixo do carro: é ele que encosta o carro no chão. */
function criarMaterialDaSombra() {
  const tela = document.createElement('canvas');
  [tela.width, tela.height] = [64, 128];
  const pincel = tela.getContext('2d');
  pincel.filter = 'blur(7px)';
  pincel.fillStyle = '#000000';
  pincel.fillRect(13, 16, 38, 96);
  return new MeshBasicMaterial({ map: new CanvasTexture(tela), transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 });
}

function media(valores) {
  return valores.reduce((soma, valor) => soma + valor, 0) / valores.length;
}

function criarCarroSimples() {
  return juntar([criarCaixa(1.7, 0.56, 4.0, [0, 0.62, 0]), criarCaixa(1.34, 0.1, 1.7, [0, 1.42, 0.42])]);
}

function criarVidroSimples() {
  return juntar([criarCaixa(1.42, 0.48, 2.5, [0, 1.13, 0.42]), criarCaixa(1.5, 0.3, 3.0, [0, 0.27, 0])]);
}
