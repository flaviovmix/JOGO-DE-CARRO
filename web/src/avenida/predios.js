import { Mesh, ShapeUtils, Vector2 } from 'three';
import { criarMontagem } from './montagem.js';
import { criarMaterialDaFachada } from './fachada.js';

const QUILOMETROS_POR_GRUPO = 0.4;
const AFUNDA = 1.5; //            m: a parede entra no chão, que não é plano
const PLATIBANDA = 0.9; //        a parede passa um pouco do telhado
const CAIXA_DAGUA_A_PARTIR = 24; // m de altura
const BATIDA_NO_TRECHO = 460; //  m: no trecho detalhado dá pra andar pelas ruas de dentro
const BATIDA_ATE = 130; //        m do meio da avenida: mais longe que isso o carro não chega

/** Todos os prédios da avenida, juntos por trecho: cada grupo é um pedido só à placa de vídeo. */
export function criarPredios({ avenida, predios }, corte, regiao, { grao, sombraLarga, clima }) {
  const material = criarMaterialDaFachada(grao, sombraLarga, clima.janelas);
  const dosMarcos = new Set(avenida.marcos.map(({ texto }) => texto));
  const grupos = new Map();
  predios.forEach((predio, i) => {
    const chave = Math.floor(predio.k / QUILOMETROS_POR_GRUPO);
    grupos.set(chave, [...(grupos.get(chave) ?? []), { ...predio, numero: i }]);
  });
  const paredes = [];

  /** Uma malha por trecho; chamar aos poucos, que são dezenas. */
  function* montarTodos() {
    for (const [chave, doTrecho] of grupos) yield montarGrupo(chave, doTrecho);
  }

  function montarGrupo(chave, doTrecho) {
    const { x, z } = corte.regua.amostrar((chave + 0.5) * QUILOMETROS_POR_GRUPO * 1000);
    const origem = { x, y: 0, z };
    const montagem = criarMontagem({ position: 3, normal: 3, parede: 4, jeito: 4 });
    doTrecho.forEach((predio) => erguerPredio(montagem, predio, origem));
    const malha = new Mesh(montagem.terminar(), material);
    malha.position.set(x, 0, z);
    malha.castShadow = false;
    malha.receiveShadow = true;
    malha.name = 'predios';
    malha.userData.km = (chave + 0.5) * QUILOMETROS_POR_GRUPO;
    return malha;
  }

  function erguerPredio(montagem, predio, origem) {
    const cantos = lerCantos(predio.c);
    const chao = acharChao(cantos);
    const altura = predio.a / 10;
    const base = (predio.b ?? 0) / 10;
    const jeito = [predio.j, sortear(predio.numero), altura, dosMarcos.has(predio.n) ? 1 : 0];
    if (avenida.jeitos[predio.j] === 'concreto' && base > 0) { erguerSuspenso(montagem, cantos, { chao, base, altura }, jeito, origem); return; }
    const pe = base > 0 ? chao + base : chao - AFUNDA;
    const topo = chao + altura;
    const beira = topo + (avenida.jeitos[predio.j] === 'cobertura' ? 0 : PLATIBANDA);
    erguerParedes(montagem, cantos, { chao, pe, beira, topo }, jeito, origem);
    porTampa(montagem, cantos, topo, jeito, origem, 1);
    if (base > 0) porTampa(montagem, cantos, pe, jeito, origem, -1);
    if (altura > CAIXA_DAGUA_A_PARTIR && avenida.jeitos[predio.j] === 'torre') porCaixaDagua(montagem, cantos, topo, jeito, origem);
    if (base < 2) guardarParedes(cantos);
  }

  /** O pé do prédio fica no ponto mais baixo do chão em volta: nenhum canto fica no ar. */
  function acharChao(cantos) {
    const meio = acharMeio(cantos);
    const { s, d, distancia } = corte.regua.localizar(meio.x, meio.y);
    const alturas = [meio, ...cantos].map(({ x, y }) => (distancia < 320 ? corte.lerAlturaDeFora(x, y, s, d) : regiao.lerAltura(x, y)));
    return Math.max(NIVEL_SECO, alturas.reduce((soma, valor) => soma + valor, 0) / alturas.length);
  }

  function guardarParedes(cantos) {
    const meio = acharMeio(cantos);
    const { s, distancia } = corte.regua.localizar(meio.x, meio.y);
    if (distancia > (corte.medirTrecho(s) > 0 ? BATIDA_NO_TRECHO : BATIDA_ATE + 60)) return;
    cantos.forEach((a, i) => {
      const b = cantos[(i + 1) % cantos.length];
      paredes.push({ ax: a.x, az: a.y, bx: b.x, bz: b.y });
    });
  }

  return { montarTodos, quantosGrupos: grupos.size, paredes, material };
}

const NIVEL_SECO = 0.8;

/** Decímetros em pares [x, z, x, z...], sempre no mesmo sentido de giro: a frente da parede olha pra fora. */
function lerCantos(pares) {
  const cantos = [];
  for (let i = 0; i < pares.length; i += 2) cantos.push(new Vector2(pares[i] / 10, pares[i + 1] / 10));
  return ShapeUtils.isClockWise(cantos) ? cantos.reverse() : cantos;
}

function acharMeio(cantos) {
  return cantos.reduce((soma, canto) => soma.add(canto), new Vector2()).divideScalar(cantos.length);
}

/** Um número fixo de 0 a 1 por prédio: a cor dele é sempre a mesma. */
function sortear(numero) {
  const bagunca = Math.sin(numero * 127.1 + 311.7) * 43758.5453;
  return bagunca - Math.floor(bagunca);
}

function erguerParedes(montagem, cantos, { chao, pe, beira, topo }, jeito, origem) {
  let andado = 0;
  cantos.forEach((a, i) => {
    const b = cantos[(i + 1) % cantos.length];
    const largura = a.distanceTo(b);
    if (largura < 0.05) return;
    const normal = [(b.y - a.y) / largura, 0, -(b.x - a.x) / largura];
    const canto = (p, y, ao) => [[p.x - origem.x, y, p.y - origem.z], [ao, y - chao, largura, topo - chao]];
    const [ab, bb, at, bt] = [canto(a, pe, 0), canto(b, pe, largura), canto(a, beira, 0), canto(b, beira, largura)];
    montagem.retangulo([bb[0], ab[0], bt[0], at[0]], normal, [bb, ab, bt, at].map(([, parede]) => [parede, jeito]));
    andado += largura;
  });
  return andado;
}

/** Telhado (ou o fundo de quem fica suspenso). Na parede, largura zero diz pro programa que aquilo é laje. */
function porTampa(montagem, cantos, y, jeito, origem, lado) {
  const primeiro = cantos.map(({ x, y: z }) => montagem.ponto([x - origem.x, y, z - origem.z], [0, lado, 0], [x, z, 0, 0], jeito))[0];
  ShapeUtils.triangulateShape(cantos, []).forEach(([a, b, c]) => {
    if (lado > 0) montagem.triangulo(primeiro + a, primeiro + c, primeiro + b);
    else montagem.triangulo(primeiro + a, primeiro + b, primeiro + c);
  });
}

/**
 * O prédio de concreto suspenso (a Cidade das Artes): duas lajes enormes que passam das paredes, uma embaixo e
 * outra no teto, com paredões recuados no meio e pilares até o chão.
 */
function erguerSuspenso(montagem, cantos, { chao, base, altura }, jeito, origem) {
  const meio = acharMeio(cantos);
  const encolher = (quanto) => cantos.map((canto) => canto.clone().lerp(meio, quanto));
  const teto = chao + altura;
  const porLaje = (y, grossura, contorno) => {
    erguerParedes(montagem, contorno, { chao: y - 40, pe: y, beira: y + grossura, topo: y + 40 }, jeito, origem);
    porTampa(montagem, contorno, y + grossura, jeito, origem, 1);
    porTampa(montagem, contorno, y, jeito, origem, -1);
  };
  porLaje(chao + base - 1.6, 1.6, cantos);
  porLaje(teto - 2.6, 2.6, encolher(-0.035));
  erguerParedes(montagem, encolher(0.16), { chao: chao + base, pe: chao + base, beira: teto - 2.6, topo: teto }, [jeito[0], jeito[1], altura, 2], origem);
  encolher(0.22).forEach((canto) => {
    const pilar = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => new Vector2(canto.x + x * 1.4, canto.y + z * 1.4));
    erguerParedes(montagem, ShapeUtils.isClockWise(pilar) ? pilar.reverse() : pilar, { chao: chao - 40, pe: chao - AFUNDA, beira: chao + base - 1.6, topo: chao + 40 }, jeito, origem);
  });
}

function porCaixaDagua(montagem, cantos, topo, jeito, origem) {
  const meio = acharMeio(cantos);
  const lado = Math.min(4.5, Math.sqrt(Math.abs(ShapeUtils.area(cantos))) * 0.2);
  const quadrado = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => new Vector2(meio.x + x * lado, meio.y + z * lado * 0.8));
  const cheio = [jeito[0], jeito[1], 0, 0];
  const cantosEmOrdem = ShapeUtils.isClockWise(quadrado) ? quadrado.reverse() : quadrado;
  erguerParedes(montagem, cantosEmOrdem, { chao: topo + 100, pe: topo, beira: topo + 4.6, topo: topo + 104 }, cheio, origem);
  porTampa(montagem, cantosEmOrdem, topo + 4.6, cheio, origem, 1);
}
