import { CanvasTexture, MeshBasicMaterial, PlaneGeometry } from 'three';
import { CORES_DE_CARRO } from '../frota-andando.js';
import { criarSorteio, repetir } from '../repetir.js';
import { LARGURA_DA_VAGA, lerFileira } from './chao-do-detalhe.js';

/** Táxi só no ponto dele. */
const AMARELO_DO_TAXI = 0xe0a21a;
const CORES = CORES_DE_CARRO.filter((cor) => cor !== AMARELO_DO_TAXI);
const DE_RE = 0.35; //            parte que estaciona de ré
const LADO_DA_CASA = 60; //       m: os carros se juntam em casas deste tamanho, e cada casa escolhe a versão dela
const CHEIO_ATE = 70; //          m: mais longe que isso o carro parado vira a versão de poucas faces
const SOMBRA_ATE = 260; //         m: dali pra longe a sombra embaixo do carro já não se vê
const SOME_EM = { alta: 900, media: 600, leve: 380 };

/** Os carros parados nas vagas, dos três modelos da frota. De longe cada um usa a versão de poucas faces. */
export function criarCarrosParados({ partes }, nivel, { modelos, material }, { ocupacao = 0.72, nome = 'alta' }) {
  const debaixo = [[new PlaneGeometry(2.5, 5).rotateX(-Math.PI / 2).translate(0, 0.03, 0), criarMaterialDaSombra()]];
  const casasVivas = new Set();

  function montar({ numero, origem }) {
    const sorteio = criarSorteio(numero + 4001);
    const { vagas = [], taxis = [] } = partes.pegarPedaco(numero) ?? {};
    const porCasa = new Map();
    [...vagas.flatMap((fileira) => estacionar(lerFileira(fileira), sorteio)), ...taxis.map(porTaxi)].forEach((carro) => {
      const chave = `${Math.floor(carro.x / LADO_DA_CASA)},${Math.floor(carro.z / LADO_DA_CASA)}`;
      porCasa.set(chave, [...(porCasa.get(chave) ?? []), carro]);
    });
    return [...porCasa.values()].flatMap((carros) => montarCasa(carros, origem));
  }

  function montarCasa(carros, origem) {
    const meio = { x: media(carros.map(({ x }) => x)), z: media(carros.map(({ z }) => z)) };
    const lugares = carros.map((carro) => ({ ...carro, x: carro.x - origem.x, y: nivel - origem.y, z: carro.z - origem.z }));
    const casa = { ...meio, perto: porModelo('perto', lugares, { fazSombra: true }), longe: porModelo('longe', lugares), sombra: repetir(debaixo, lugares) };
    casa.sombra.forEach((malha) => { malha.renderOrder = 2; });
    casa.perto.forEach((malha) => { malha.visible = false; });
    casasVivas.add(casa);
    return [...casa.perto, ...casa.longe, ...casa.sombra];
  }

  function porModelo(versao, lugares, opcoes) {
    return modelos.flatMap((modelo, m) => repetir([[modelo[versao], material]], lugares.filter((lugar) => lugar.modelo === m), opcoes));
  }

  function estacionar({ centro, frente, aoLongo, quantas, rumo }, sorteio) {
    const cheia = ocupacao * (0.7 + sorteio() * 0.5);
    return Array.from({ length: quantas }, (_, i) => i).filter(() => sorteio() < cheia).map((i) => {
      const lugar = centro.clone().addScaledVector(aoLongo, i * LARGURA_DA_VAGA + (sorteio() - 0.5) * 0.25).addScaledVector(frente, (sorteio() - 0.5) * 0.35);
      const vira = sorteio() < DE_RE ? Math.PI : 0;
      return { x: lugar.x, z: lugar.y, giro: -rumo + vira + (sorteio() - 0.5) * 0.05, modelo: Math.floor(sorteio() * modelos.length), tamanho: 0.97 + sorteio() * 0.05, cor: CORES[Math.floor(sorteio() * CORES.length)] };
    });
  }

  function porTaxi([x, z, graus], i) {
    return { x: x / 10, z: z / 10, giro: (-graus * Math.PI) / 180, modelo: i % 2, tamanho: 1, cor: AMARELO_DO_TAXI };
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
