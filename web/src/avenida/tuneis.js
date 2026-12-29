import { DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Shape, ShapeGeometry, TorusGeometry } from 'three';
import { criarCaixa } from '../carro/formas.js';
import { juntar } from '../carro/roda.js';
import { vestirDeSol } from '../ceu/material-com-sol.js';
import { CLAREAR_NO_TUNEL, LUZ_DO_TUNEL } from './luz-do-tunel.js';
import { criarMontagem } from './montagem.js';
import { repetir } from './repetir.js';

const RAIO = 7.6;
const PAREDE = 2.4; //            m: a parede sobe reta antes do arco
const TERRA_EM_CIMA = 1.6;
const ABA = 9; //                 m de paredão de cada lado do buraco
const PASSEIO = 0.28; //          m: o degrau entre a rua e a parede
const ALTO_DA_FACHADA = PAREDE + RAIO * 0.75 + 4;
const ARCOS_DEPOIS_DA_BOCA = 130; // m: os arcos de metal na saída da Grota Funda
const ENTRE_ARCOS = 6;

/** O tubo, a luz no teto, a fachada da boca, a terra por cima e os arcos de metal da saída da Grota Funda. */
export function criarTuneis({ avenida }, regiao, corte, { terreno, concreto, luzDoTunel, grao, sombraLarga }) {
  const materiais = {
    tubo: criarMaterialDoTubo(luzDoTunel, grao, sombraLarga),
    luz: new MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffdfa8, emissiveIntensity: 5 }),
    metal: new MeshStandardMaterial({ color: 0xc9ccc8, roughness: 0.5, metalness: 0.3 }),
    breu: new MeshBasicMaterial({ color: 0x020202, side: DoubleSide }),
    fachada: vestirDosDoisLados(concreto),
  };
  const arco = juntar([new TorusGeometry(8.6, 0.24, 8, 14, Math.PI * 0.62).translate(0, 0, 0), criarCaixa(0.9, 1.1, 0.7, [8.6, 0.3, 0])]);
  const muro = criarCaixa(0.4, 1.9, ENTRE_ARCOS + 0.05, [8.7, 0.2, 0]);
  const tampa = new ShapeGeometry(desenharBuraco());
  const pista = corte.tiras.find(({ nome }) => nome === 'pista-do-jogo');
  const outraMao = corte.tiras.find(({ nome }) => nome === 'central-sentido-recreio');

  function montar({ de, ate, origem }) {
    return avenida.tuneis.flatMap((tunel) => {
      const [comeco, fim] = [Math.max(de, tunel.de), Math.min(ate, tunel.ate)];
      return [...(comeco < fim ? cobrir(comeco, fim, origem) : []), ...porBoca(tunel, de, ate, origem), ...porBreu(tunel, de, ate, origem)];
    }).concat(porArcos(de, ate, origem));
  }

  function cobrir(comeco, fim, origem) {
    const tubo = criarMontagem({ position: 3, normal: 3, noTubo: 3 });
    const luz = criarMontagem({ position: 3, normal: 3 });
    const terra = criarMontagem({ position: 3, normal: 3 });
    let antes = null;
    for (let i = comeco; i <= fim; i += 1) {
      const perfil = desenharPerfilComPasseio(i);
      const agora = {
        tubo: perfil.map(([d, alto, nx, ny]) => pousar(tubo, i, d, alto, nx, ny, origem, [i * avenida.passo, d, alto])),
        luz: [-0.5, 0.5].map((d) => pousar(luz, i, d, PAREDE + RAIO * 0.72 - 0.12, 0, -1, origem)),
        terra: [-16, -7, 0, 7, 16].map((d) => porTerra(terra, i, d, origem)),
      };
      if (antes) {
        for (let k = 1; k < perfil.length; k += 1) tubo.quadro(antes.tubo[k - 1], antes.tubo[k], agora.tubo[k - 1], agora.tubo[k]);
        if (Math.floor(i / 4) % 3 !== 0) luz.quadro(antes.luz[1], antes.luz[0], agora.luz[1], agora.luz[0]);
        for (let k = 1; k < 5; k += 1) terra.quadro(antes.terra[k - 1], antes.terra[k], agora.terra[k - 1], agora.terra[k]);
      }
      antes = agora;
    }
    const morro = new Mesh(terra.terminar(), terreno);
    morro.geometry.computeVertexNormals();
    const parede = new Mesh(tubo.terminar(), materiais.tubo);
    parede.castShadow = true; // é o tubo que tira o sol de cima do carro
    return [parede, new Mesh(luz.terminar(), materiais.luz), morro];
  }

  /** O tubo mais o passeio de cada lado, que vai da parede até a beira do asfalto naquele ponto. */
  function desenharPerfilComPasseio(i) {
    const [esquerda, direita] = [pista.esquerda[i] / 100 + 0.02, pista.direita[i] / 100 - 0.02];
    const [, ...arcada] = desenharPerfil().slice(0, -1);
    return [
      [esquerda, -0.15, 1, 0], [esquerda, PASSEIO, 0, 1], [-RAIO, PASSEIO, 1, 0], ...arcada,
      [RAIO, PASSEIO, -1, 0], [direita, PASSEIO, 0, 1], [direita, -0.15, -1, 0],
    ];
  }

  function pousar(montagem, i, d, alto, nx, ny, origem, ...extras) {
    const { x, y, z, rumo } = corte.regua.pontos[i];
    const [cos, sen] = [Math.cos(rumo), Math.sin(rumo)];
    return montagem.ponto([x + cos * d - origem.x, y + alto - origem.y, z + sen * d - origem.z], [cos * nx, ny, sen * nx], ...extras);
  }

  /** O morro de verdade, mas nunca abaixo do teto do tubo. */
  function porTerra(montagem, i, d, origem) {
    const { x, y, z, rumo } = corte.regua.pontos[i];
    const [px, pz] = [x + Math.cos(rumo) * d, z + Math.sin(rumo) * d];
    const alto = Math.max(regiao.lerAltura(px, pz), y + PAREDE + RAIO * 0.75 + TERRA_EM_CIMA);
    return montagem.ponto([px - origem.x, alto - origem.y, pz - origem.z], [0, 1, 0]);
  }

  /** A fachada: um paredão de concreto com o buraco do túnel, na ponta que dá pra avenida. */
  function porBoca(tunel, de, ate, origem) {
    const boca = tunel.de === 0 ? tunel.ate : tunel.de;
    if (boca < de || boca >= ate) return [];
    const pra = tunel.de === 0 ? 1 : -1; // pra que lado do percurso fica a rua; o z da peça aponta pra trás, daí o sinal trocado
    const montagem = criarMontagem({ position: 3, normal: 3 });
    desenharPerfil().forEach(([d, h], k, perfil) => {
      if (k === 0) return;
      const [d0, h0] = perfil[k - 1];
      montagem.retangulo([[d0, h0, 0], [d, h, 0], [d0, ALTO_DA_FACHADA, 0], [d, ALTO_DA_FACHADA, 0]], [0, 0, -pra]);
    });
    const vizinho = acharOutroBuraco(boca + pra);
    const [esquerda, direita] = [Math.min(-RAIO, vizinho.d - RAIO * vizinho.tamanho) - ABA, RAIO + ABA];
    [[-RAIO, esquerda], [RAIO, direita]].forEach(([de0, ate0]) => montagem.retangulo([[de0, -0.5, 0], [ate0, -0.5, 0], [de0, ALTO_DA_FACHADA, 0], [ate0, ALTO_DA_FACHADA, 0]], [0, 0, -pra]));
    const viga = criarCaixa(direita - esquerda, 1.1, 1.2, [(esquerda + direita) / 2, ALTO_DA_FACHADA - 0.4, -pra * 0.4]);
    const outro = marcarDividida(new Mesh(tampa, materiais.breu));
    outro.position.set(vizinho.d, 0, -pra * 0.06);
    outro.scale.setScalar(vizinho.tamanho || 1);
    outro.visible = vizinho.tamanho > 0;
    return [porNoPonto(boca, origem, new Mesh(montagem.terminar(), materiais.fachada), new Mesh(viga, concreto), outro)];
  }

  /** O túnel da mão contrária: em que lado fica o meio dele e o tamanho perto do nosso (0 se ali não tem outra mão). */
  function acharOutroBuraco(i) {
    const [esquerda, direita] = [outraMao.esquerda[i] / 100, outraMao.direita[i] / 100];
    const largura = direita - esquerda;
    if (largura < 2.8) return { d: 0, tamanho: 0 };
    const tamanho = Math.min(1, (largura / 2 + 0.9) / RAIO);
    return { d: Math.min(-RAIO - 0.6 - RAIO * tamanho, (esquerda + direita) / 2), tamanho };
  }

  /** O fundo do túnel, onde o percurso acaba: preto, pra não se ver o mato do outro lado. */
  function porBreu(tunel, de, ate, origem) {
    const fundo = tunel.de === 0 ? 0 : Math.min(tunel.ate, avenida.pontos - 1);
    if (fundo < de || fundo > ate) return [];
    return [porNoPonto(fundo, origem, marcarDividida(new Mesh(tampa, materiais.breu)))];
  }

  function porNoPonto(i, origem, ...pecas) {
    const { x, y, z, rumo } = corte.regua.pontos[i];
    const grupo = new Group();
    grupo.position.set(x - origem.x, y - origem.y, z - origem.z);
    grupo.rotation.y = -rumo;
    grupo.add(...pecas);
    return grupo;
  }

  function porArcos(de, ate, origem) {
    const saida = avenida.tuneis[0].ate;
    const lugares = [];
    for (let i = saida + 4; i < saida + ARCOS_DEPOIS_DA_BOCA / avenida.passo; i += ENTRE_ARCOS / avenida.passo) {
      if (i < de || i >= ate) continue;
      const { x, y, z, rumo } = corte.regua.pontos[i];
      lugares.push({ x: x - origem.x, y: y - origem.y, z: z - origem.z, giro: -rumo });
    }
    return [...repetir([[arco, materiais.metal]], lugares, { fazSombra: true }), ...repetir([[muro, concreto]], lugares)];
  }

  return { montar, materiais };
}

function marcarDividida(malha) {
  malha.userData.isGeometriaDividida = true;
  return malha;
}

/** O mesmo concreto da mureta, visto pelos dois lados: a fachada é uma chapa sem grossura. */
function vestirDosDoisLados(concreto) {
  return Object.assign(concreto.clone(), { side: DoubleSide, onBeforeCompile: concreto.onBeforeCompile, customProgramCacheKey: () => 'fachada-do-tunel' });
}

/** O corte do tubo, da parede esquerda até a direita: [lado, altura, normal]. */
function desenharPerfil() {
  const arco = Array.from({ length: 13 }, (_, i) => {
    const angulo = Math.PI - (i / 12) * Math.PI;
    return [Math.cos(angulo) * RAIO, PAREDE + Math.sin(angulo) * RAIO * 0.72, -Math.cos(angulo), -Math.sin(angulo)];
  });
  return [[-RAIO, -0.1, 1, 0], ...arco, [RAIO, -0.1, -1, 0]];
}

function desenharBuraco() {
  const buraco = new Shape();
  desenharPerfil().forEach(([d, alto], i) => (i ? buraco.lineTo(d, alto) : buraco.moveTo(d, alto)));
  return buraco;
}

function criarMaterialDoTubo(luzDoTunel, grao, sombraLarga) {
  return vestirDeSol(new MeshStandardMaterial({ color: 0x8f8a80, roughness: 0.8, side: DoubleSide }), sombraLarga, {
    nome: 'tubo-do-tunel',
    uniformes: { ...luzDoTunel.uniformes, uRelevo: { value: grao } },
    declaraNoVertice: 'attribute vec3 noTubo;\nvarying vec3 vNoTubo;', vertice: [['#include <begin_vertex>', '#include <begin_vertex>\nvNoTubo = noTubo;']],
    declaraNoFragmento: `varying vec3 vNoTubo;\nuniform sampler2D uRelevo;\n${LUZ_DO_TUNEL}`,
    fragmento: [['#include <map_fragment>', COR_DO_TUBO], ['#include <opaque_fragment>', CLAREAR_NO_TUNEL]],
  });
}

const COR_DO_TUBO = /* glsl */`
float metros = vNoTubo.x;
float ladoNoTunel = vNoTubo.y;
float alturaNoTunel = vNoTubo.z;
float mancha = texture2D(uRelevo, vec2(metros * 0.011, alturaNoTunel * 0.05)).a;
float escorrido = texture2D(uRelevo, vec2(metros * 0.09, alturaNoTunel * 0.012)).a;
diffuseColor.rgb *= (0.55 + 0.5 * mancha) * (0.65 + 0.5 * escorrido);
// A faixa clara de tinta até onde a mão alcança, e a emenda do concreto a cada seis metros.
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.49, 0.44) * (0.6 + 0.6 * escorrido), (1.0 - smoothstep(2.0, 2.08, alturaNoTunel)) * 0.8);
diffuseColor.rgb *= 1.0 - 0.45 * (1.0 - smoothstep(0.02, 0.07, abs(fract(metros / 6.0) - 0.5) * 6.0));
`;
