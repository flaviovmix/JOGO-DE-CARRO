import { BoxGeometry, CylinderGeometry, Mesh, MeshStandardMaterial } from 'three';
import { criarCaixa } from '../carro/formas.js';
import { juntar } from '../carro/roda.js';
import { vestirTodosDeSol } from '../ceu/material-com-sol.js';
import { acharPontosDeOnibus } from './coisas-do-mapa.js';
import { criarMontagem } from './montagem.js';
import { criarPlacas } from './placas.js';
import { criarSorteio, repetir } from './repetir.js';

const ENTRE_POSTES = 38;
const ENTRE_POSTES_DE_FIO = 34;
const FIO = 0.022;
const FIADA = [[-0.85, 8.9], [-0.25, 8.95], [0.75, 8.9], [0.1, 7.1], [0.16, 6.75]]; //  [lado, altura] de cada fio
const TREM_DE_FIO = [[12500, 15600], [16900, 19400], [21900, 23300]]; //                  m do percurso com rede de luz do lado direito

/** Postes de luz, rede elétrica, semáforos, placas e pontos de ônibus de cada pedaço. */
export function criarMobiliario({ avenida, coisas }, corte, { sombraLarga, clima }, temAgulha) {
  const materiais = {
    poste: new MeshStandardMaterial({ color: 0x8c949b, roughness: 0.55, metalness: 0.35 }),
    concreto: new MeshStandardMaterial({ color: 0x8b8375, roughness: 0.95 }),
    fio: new MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.8 }),
    preto: new MeshStandardMaterial({ color: 0x101112, roughness: 0.6 }),
    lampada: new MeshStandardMaterial({ color: 0xdfe3e6, roughness: 0.3, emissive: 0xffd9a0 }),
    sinal: new MeshStandardMaterial({ color: 0x06240f, emissive: 0x18ff62, emissiveIntensity: 1.6 }),
    abrigo: new MeshStandardMaterial({ color: 0x3a4046, roughness: 0.4, metalness: 0.5 }),
  };
  vestirTodosDeSol(materiais, sombraLarga);
  clima.seguir(({ lampadas }) => { materiais.lampada.emissiveIntensity = lampadas * 26; });
  const pecas = {
    poste: [[criarPosteDeLuz(), materiais.poste], [criarLampadas(), materiais.lampada]],
    posteDeFio: [[criarPosteDeFio(), materiais.concreto]],
    semaforo: [[criarSemaforo(), materiais.preto], [criarLuzDoSemaforo(), materiais.sinal]],
    abrigo: [[criarAbrigo(), materiais.abrigo]],
  };
  const placas = criarPlacas(avenida, corte, materiais.poste, clima);
  const pontosDeOnibus = acharPontosDeOnibus({ coisas }, corte);

  function lerTira(nome) {
    return corte.tiras.find((tira) => tira.nome === nome);
  }

  /** Um lugar na avenida, já na altura do que está embaixo e em relação à origem do pedaço. */
  function pousar(s, d, origem, giro = 0) {
    const { x, y, z, rumo } = corte.regua.posicionar(s, d);
    const naTira = corte.acharTira(s, d);
    const altura = naTira ? y + naTira.altura : corte.lerAlturaDeFora(x, z, s, d);
    return { x: x - origem.x, y: altura - origem.y, z: z - origem.z, giro: -rumo + giro };
  }

  function montar({ de, ate, origem, numero }) {
    const [comeco, fim] = [de * avenida.passo, ate * avenida.passo];
    const isNoTunel = corte.tunel[Math.floor((de + ate) / 2)] === 1;
    const sorteio = criarSorteio(numero + 501);
    return [
      ...(isNoTunel ? [] : repetir(pecas.poste, porPostes(comeco, fim, origem), { fazSombra: true })),
      ...montarRedeEletrica(comeco, fim, origem),
      ...repetir(pecas.semaforo, porSemaforos(de, ate, origem), { fazSombra: true }),
      ...repetir(pecas.abrigo, porAbrigos(comeco, fim, origem), { fazSombra: true }),
      ...placas.montar({ de, ate, origem, sorteio }),
    ];
  }

  /** No canteiro à direita da pista, com braço pros dois lados; onde ele é estreito demais, na calçada. */
  function porPostes(comeco, fim, origem) {
    const lugares = [];
    const canteiros = [lerTira('meio-5'), lerTira('meio-3')];
    for (let s = Math.ceil(comeco / ENTRE_POSTES) * ENTRE_POSTES; s < fim; s += ENTRE_POSTES) {
      const noCanteiro = canteiros.map((tira) => corte.medirTira(tira, s)).filter(({ esquerda, direita, isCortada }) => direita - esquerda > 0.9 && !isCortada);
      const calcada = corte.medirTira(lerTira('calcada-direita'), s);
      const naCalcada = !noCanteiro.length && calcada.direita - calcada.esquerda > 1.5 ? [{ ...calcada, direita: calcada.esquerda + 1.2 }] : [];
      [...noCanteiro, ...naCalcada].forEach(({ esquerda, direita }) => {
        const d = Math.max((esquerda + direita) / 2, esquerda + 0.6);
        if (!temAgulha(s, d)) lugares.push({ s, ...pousar(s, d, origem) });
      });
      if (corte.medirPlanicie(s) === 1) lugares.push(...porPostesDaLateral(s + ENTRE_POSTES / 2, origem));
    }
    return lugares;
  }

  /** Na planície a lateral tem os postes dela, na beira de dentro de cada calçada. */
  function porPostesDaLateral(s, origem) {
    return [['calcada-esquerda', 'lateral-sentido-recreio', -1], ['calcada-direita', 'lateral-sentido-barra', 1]].flatMap(([calcada, lateral, lado]) => {
      const [passeio, pista] = [calcada, lateral].map((nome) => corte.medirTira(lerTira(nome), s));
      if (pista.direita - pista.esquerda < 5 || passeio.isCortada) return [];
      return [{ s, ...pousar(s, lado < 0 ? passeio.direita - 0.7 : passeio.esquerda + 0.7, origem) }];
    });
  }

  function montarRedeEletrica(comeco, fim, origem) {
    const lugares = [];
    for (let s = Math.ceil(comeco / ENTRE_POSTES_DE_FIO) * ENTRE_POSTES_DE_FIO; s < fim + ENTRE_POSTES_DE_FIO; s += ENTRE_POSTES_DE_FIO) {
      if (!TREM_DE_FIO.some(([de, ate]) => s > de && s < ate) || corte.lerPonte(s) > 0.1) continue;
      const { direita } = corte.medirBeiras(s);
      lugares.push({ s, ...pousar(s, direita - 0.6, origem) });
    }
    if (lugares.length < 2) return [];
    const montagem = criarMontagem({ position: 3, normal: 3 });
    lugares.slice(1).forEach((lugar, i) => { if (lugar.s - lugares[i].s < ENTRE_POSTES_DE_FIO * 1.5) FIADA.forEach((fio) => esticarFio(montagem, lugares[i], lugar, fio)); });
    const fios = new Mesh(montagem.terminar(), materiais.fio);
    return [...repetir(pecas.posteDeFio, lugares.slice(0, -1), { fazSombra: true }), fios];
  }

  /** Dois por travessia da pista do jogo: um de cada lado, olhando pra quem vem. */
  function porSemaforos(de, ate, origem) {
    const pista = corte.tiras.findIndex(({ nome }) => nome === 'pista-do-jogo');
    return avenida.cruzamentos.filter((cruzamento) => cruzamento.tira === pista && cruzamento.de >= de && cruzamento.de < ate).flatMap((cruzamento) => {
      const s = (cruzamento.soPedestre ? cruzamento.de + 2 : cruzamento.ate + 3) * avenida.passo;
      const { esquerda, direita } = corte.medirTira(corte.tiras[pista], s);
      return [pousar(s, direita + 0.7, origem), { ...pousar(s, esquerda - 0.45, origem) }];
    });
  }

  function porAbrigos(comeco, fim, origem) {
    return pontosDeOnibus.filter(({ s }) => s >= comeco && s < fim).map(({ s, d, lado }) => pousar(s, d, origem, lado < 0 ? Math.PI : 0));
  }

  const NO_MUNDO = { x: 0, y: 0, z: 0 };

  /** Onde ficam os postes de um trecho, no mundo: é daí que sai a luz do chão e a do ar. */
  function listarPostes(comeco, fim) {
    const [de, ate] = [Math.max(0, comeco), Math.min(corte.regua.comprimento, fim)];
    return porPostes(de, ate, NO_MUNDO).filter(({ x, z, s }) => Number.isFinite(x + z) && !corte.tunel[Math.floor(s / avenida.passo)]);
  }

  return { montar, listarPostes, materiais };
}

/** Poste de 13 metros com dois braços: um pra cada pista. */
function criarPosteDeLuz() {
  return juntar([
    new CylinderGeometry(0.075, 0.16, 13, 10).translate(0, 6.5, 0),
    new CylinderGeometry(0.22, 0.24, 0.5, 10).translate(0, 0.25, 0),
    ...[-1, 1].flatMap((lado) => [
      new CylinderGeometry(0.045, 0.055, 1.9, 8).rotateZ(lado * -1.3).translate(lado * 0.92, 13.18, 0),
      criarCaixa(0.95, 0.11, 0.3, [lado * 2.15, 13.42, 0], { z: lado * 0.12 }),
    ]),
  ]);
}

function criarLampadas() {
  return juntar([-1, 1].map((lado) => criarCaixa(0.7, 0.03, 0.22, [lado * 2.17, 13.35, 0], { z: lado * 0.12 })));
}

function criarPosteDeFio() {
  return juntar([
    new BoxGeometry(0.2, 9.6, 0.26).translate(0, 4.8, 0),
    criarCaixa(2.1, 0.12, 0.1, [0, 8.75, 0]),
    criarCaixa(0.5, 0.75, 0.42, [0, 7.8, 0.35]),
    criarCaixa(0.7, 0.06, 0.06, [0.25, 6.95, 0]),
  ]);
}

/** Fio com barriga: seis pedaços entre um poste e outro. */
function esticarFio(montagem, a, b, [lado, altura]) {
  const ponta = ({ x, y, z, giro }) => [x + Math.cos(giro) * lado, y + altura, z - Math.sin(giro) * lado];
  const [p0, p1] = [ponta(a), ponta(b)];
  const partes = 6;
  let anterior = null;
  for (let i = 0; i <= partes; i += 1) {
    const f = i / partes;
    const [x, y, z] = [0, 1, 2].map((eixo) => p0[eixo] + (p1[eixo] - p0[eixo]) * f);
    const cai = 0.55 * 4 * f * (1 - f);
    const beiras = [montagem.ponto([x, y - cai - FIO, z], [0, 0, 1]), montagem.ponto([x, y - cai + FIO, z], [0, 0, 1])];
    if (anterior) { montagem.quadro(anterior[0], anterior[1], beiras[0], beiras[1]); montagem.quadro(anterior[1], anterior[0], beiras[1], beiras[0]); }
    anterior = beiras;
  }
}

function criarSemaforo() {
  return juntar([
    new CylinderGeometry(0.06, 0.08, 5.6, 8).translate(0, 2.8, 0),
    criarCaixa(0.62, 1.35, 0.06, [0, 5.1, 0.1]),
    criarCaixa(0.34, 1.05, 0.24, [0, 5.1, 0.2]),
    criarCaixa(0.32, 0.72, 0.2, [0, 2.7, 0.16]),
  ]);
}

function criarLuzDoSemaforo() {
  return juntar([4.8, 2.52].map((altura) => new CylinderGeometry(0.105, 0.105, 0.04, 14).rotateX(Math.PI / 2).translate(0, altura, altura > 3 ? 0.33 : 0.27)));
}

function criarAbrigo() {
  return juntar([
    criarCaixa(4.2, 0.1, 1.7, [0, 2.55, 0.1]),
    ...[-1.9, 0, 1.9].map((x) => criarCaixa(0.09, 2.5, 0.09, [x, 1.25, 0.75])),
    criarCaixa(3.8, 1.5, 0.04, [0, 1.35, 0.78]),
    criarCaixa(3.2, 0.07, 0.4, [0, 0.5, 0.5]),
  ]).rotateY(Math.PI / 2);
}
