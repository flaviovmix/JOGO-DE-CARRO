import { Mesh, ShapeUtils, Vector2 } from 'three';
import { emMetros } from '../coisas-do-mapa.js';
import { criarMontagem } from '../montagem.js';
import { CHAO, criarPinturaDoChao } from './pintura-do-chao.js';

const ACIMA_DO_TERRENO = 0.02;
/** A de depois é pintada por cima da de antes. */
const ORDEM_DAS_VIAS = ['calcada', 'ciclovia', 'corredor', 'servico', 'rua', 'brt', 'avenida'];
const CALCADA_DA_RUA = 1.7; // m de cada lado das ruas de bairro, como no chao_do_detalhe.py
const COM_EMENDA = ['corredor', 'servico', 'rua', 'avenida'];
const FATIAS_DA_EMENDA = 10;
export const LARGURA_DA_VAGA = 2.5;

/** Tudo o que é rente ao chão em volta da avenida: pátio, gramado, praça, lago, rua, corredor, vaga e faixa de pedestre. */
export function criarChaoDoDetalhe({ partes }, nivel, grao, sombraLarga) {
  const material = criarPinturaDoChao(grao, sombraLarga);

  function montar({ numero, origem }) {
    const { areas = [], vias = [], vagas = [] } = partes.pegarPedaco(numero) ?? {};
    const montagem = criarMontagem({ position: 3, normal: 3, chao: 4, jeito: 2 });
    const pincel = criarPincel(montagem, origem, nivel + ACIMA_DO_TERRENO - origem.y);
    const desenhadas = vias.map((via) => ({ ...via, largura: via.l / 10, pontos: emMetros(via.p) }));
    areas.forEach((area, i) => encherArea(pincel, montagem, area, i));
    desenhadas.filter(({ t }) => t === 'rua').forEach((via) => estenderVia(pincel, montagem, { ...via, t: 'calcada', largura: via.largura + CALCADA_DA_RUA * 2 }));
    desenhadas.filter(({ t }) => COM_EMENDA.includes(t)).forEach((via) => arredondarPontas(pincel, montagem, via));
    ORDEM_DAS_VIAS.forEach((tipo) => desenhadas.filter(({ t }) => t === tipo).forEach((via) => estenderVia(pincel, montagem, via)));
    vagas.forEach((fileira) => riscarVagas(pincel, montagem, fileira));
    desenhadas.filter(({ t }) => t === 'zebra').forEach((via) => estenderVia(pincel, montagem, via));
    if (montagem.isVazia()) return [];
    const malha = new Mesh(montagem.terminar(), material);
    malha.receiveShadow = true;
    malha.renderOrder = 1; // depois do terreno, que é quem escreve a profundidade
    malha.name = 'chao-do-detalhe';
    return [malha];
  }

  return { montar, material };
}

function criarPincel(montagem, origem, y) {
  return (x, z, chao, jeito = [0, 0]) => montagem.ponto([x - origem.x, y, z - origem.z], [0, 1, 0], chao, jeito);
}

function encherArea(pincel, montagem, { t, p }, numero) {
  const pontos = emMetros(p);
  const cantos = ShapeUtils.isClockWise(pontos) ? pontos.reverse() : pontos;
  const jeito = [((numero * 7 + p.length * 3) % 10) / 10, 0];
  const primeiro = cantos.map(({ x, y: z }) => pincel(x, z, [0, 0, 0, CHAO[t]], jeito))[0];
  ShapeUtils.triangulateShape(cantos, []).forEach(([a, b, c]) => montagem.triangulo(primeiro + a, primeiro + c, primeiro + b));
}

/** Uma roda de asfalto em cada ponta: a rua que acaba no meio de outra não deixa canto de fora. */
function arredondarPontas(pincel, montagem, { pontos, largura }) {
  [pontos[0], pontos.at(-1)].forEach((ponta) => {
    const meio = pincel(ponta.x, ponta.y, [0, 0, 0, CHAO.emenda]);
    const beira = Array.from({ length: FATIAS_DA_EMENDA }, (_, i) => {
      const angulo = (i / FATIAS_DA_EMENDA) * Math.PI * 2;
      return pincel(ponta.x + (Math.cos(angulo) * largura) / 2, ponta.y + (Math.sin(angulo) * largura) / 2, [0, 0, 0, CHAO.emenda]);
    });
    beira.forEach((ponto, i) => montagem.triangulo(meio, beira[(i + 1) % beira.length], ponto));
  });
}

function estenderVia(pincel, montagem, { t, largura, pontos, f: faixas, m: isMaoUnica }) {
  let anterior = null;
  let andado = 0;
  pontos.forEach((ponto, i) => {
    if (i > 0) andado += ponto.distanceTo(pontos[i - 1]);
    const praLado = acharLado(pontos, i).multiplyScalar(largura / 2);
    const beiras = [-1, 1].map((lado) => pincel(ponto.x + praLado.x * lado, ponto.y + praLado.y * lado, [lado < 0 ? 0 : largura, largura, andado, CHAO[t]], [faixas, isMaoUnica]));
    if (anterior) montagem.quadro(anterior[0], anterior[1], beiras[0], beiras[1]);
    anterior = beiras;
  });
}

/** Pra direita de quem anda, já esticado na quina pra via não afinar. */
export function acharLado(pontos, i) {
  const [antes, aqui, depois] = [pontos[Math.max(0, i - 1)], pontos[i], pontos[Math.min(pontos.length - 1, i + 1)]];
  const chega = (i > 0 ? aqui.clone().sub(antes) : depois.clone().sub(aqui)).normalize();
  const sai = (i < pontos.length - 1 ? depois.clone().sub(aqui) : aqui.clone().sub(antes)).normalize();
  const meio = chega.clone().add(sai).normalize();
  const estica = Math.min(1.6, 1 / Math.max(0.4, meio.dot(chega)));
  return new Vector2(-meio.y, meio.x).multiplyScalar(estica);
}

function riscarVagas(pincel, montagem, fileira) {
  const { centro, frente, aoLongo, quantas, fundura } = lerFileira(fileira);
  const comprimento = quantas * LARGURA_DA_VAGA;
  const cantos = [[0, 0], [0, fundura], [comprimento, 0], [comprimento, fundura]].map(([u, v]) => {
    const lugar = centro.clone().addScaledVector(aoLongo, u - LARGURA_DA_VAGA / 2).addScaledVector(frente, v - fundura / 2);
    return pincel(lugar.x, lugar.y, [u, comprimento, v, CHAO.vaga], [fundura, 0]);
  });
  // O lado em que a fileira gira muda de uma pra outra: a face tem que olhar sempre pra cima.
  const isDireita = aoLongo.x * frente.y - aoLongo.y * frente.x > 0;
  if (isDireita) montagem.quadro(cantos[0], cantos[1], cantos[2], cantos[3]);
  else montagem.quadro(cantos[1], cantos[0], cantos[3], cantos[2]);
}

/** Uma fileira vem em lista curta: x e z da primeira vaga, rumo da frente, rumo da fileira, quantas e fundura. */
export function lerFileira([x, z, rumoDaFrente, rumoDaFileira, quantas, fundura]) {
  return { centro: new Vector2(x / 10, z / 10), frente: apontar(rumoDaFrente), aoLongo: apontar(rumoDaFileira), quantas, fundura: fundura / 10, rumo: (rumoDaFrente * Math.PI) / 180 };
}

export function apontar(graus) {
  const angulo = (graus * Math.PI) / 180;
  return new Vector2(Math.sin(angulo), -Math.cos(angulo));
}
