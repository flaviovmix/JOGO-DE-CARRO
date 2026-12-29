import { BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, MeshLambertMaterial, Object3D, SRGBColorSpace, Vector3 } from 'three';
import { mergeGeometries } from '../../vendor/BufferGeometryUtils.js';
import { subirSuave } from '../pista/relevo.js';

const SETOR = 240;
const MAIS_PERTO = 27; //        m do meio da pista
const LONGE_DA_AREA = 16;
const SEM_BATIDA_DEPOIS_DE = 70;
const VERDE = { matiz: 82, sobra: 30, cheio: 30, claro: 15 };
const FLOR_DE_IPE = { matiz: 44, sobra: 8, cheio: 86, claro: 40 };

/** Mata nos morros, árvores soltas no campo e uns ipês amarelos perto da pista. */
export function criarArvores({ tracado, relevo, pista, medirDistanciaAteAArea }, { arvores: quantas }) {
  const grupo = new Group();
  const lugares = sortearLugares({ tracado, relevo, pista, medirDistanciaAteAArea }, quantas);
  const casca = new MeshLambertMaterial({ color: 0x35281d });
  const especies = {
    copa: { copa: criarCopa(sortearNaBola, 64, 5.4), tronco: criarTronco(0.16, 0.34, 4.6), folhas: criarFolhas(VERDE) },
    ipe: { copa: criarCopa(sortearNaBola, 58, 5.4), tronco: criarTronco(0.12, 0.26, 4.8), folhas: criarFolhas(FLOR_DE_IPE) },
    pinheiro: { copa: criarCopa(sortearNoCone, 56, 4.6), tronco: criarTronco(0.12, 0.3, 4.4), folhas: criarFolhas({ ...VERDE, matiz: 98, claro: 11 }) },
  };
  Object.entries(especies).forEach(([especie, { copa, tronco, folhas }]) => {
    agruparPorSetor(lugares.filter((lugar) => lugar.especie === especie)).forEach((doSetor) => {
      grupo.add(plantar(copa, folhas, doSetor, 0.34), plantar(tronco, casca, doSetor));
    });
  });
  const obstaculos = lugares.filter(({ longe }) => longe < SEM_BATIDA_DEPOIS_DE).map(({ x, z, tamanho, longe }) => ({ x, z, longe, raio: 0.35 * tamanho }));
  return { grupo, obstaculos };
}

/** As fileiras que a pista pede, perto do asfalto: a sombra delas cai atravessada na frente do carro. */
function plantarAlamedas({ tracado, relevo, pista: { alamedas } }) {
  return alamedas.flatMap(({ de, ate, d, entre }) => Array.from({ length: Math.floor((ate - de) / entre) + 1 }, (_, i) => {
    const { x, z } = tracado.posicionar(de + i * entre + (Math.random() - 0.5) * 3, d + (Math.random() - 0.5) * 2);
    return { x, z, y: relevo.lerGrade(x, z), longe: Math.abs(d), tamanho: 1 + Math.random() * 0.45, giro: Math.random() * Math.PI * 2, especie: i % 5 === 2 ? 'ipe' : 'copa' };
  }));
}

function sortearLugares({ tracado, relevo, pista, medirDistanciaAteAArea }, quantas) {
  const { grade } = relevo;
  const [largura, fundo] = [(grade.colunas - 1) * grade.passo, (grade.linhas - 1) * grade.passo];
  const lugares = plantarAlamedas({ tracado, relevo, pista });
  for (let tentativa = 0; tentativa < quantas * 14 && lugares.length < quantas; tentativa += 1) {
    const [x, z] = [grade.x0 + Math.random() * largura, grade.z0 + Math.random() * fundo];
    const { distancia } = tracado.localizar(x, z);
    if (distancia < MAIS_PERTO || distancia > 380 || medirDistanciaAteAArea(pista.area, x, z) < LONGE_DA_AREA) continue;
    if (isNaArquibancada(tracado, pista, x, z) || Math.random() > medirChance(distancia, x, z)) continue;
    lugares.push({ x, z, y: relevo.lerGrade(x, z), longe: distancia, tamanho: 0.75 + Math.random() * 0.75, giro: Math.random() * Math.PI * 2, especie: sortearEspecie(distancia) });
  }
  return lugares;
}

/** No morro a mata fecha; no campo as árvores nascem em moitas, com clareira entre elas. */
function medirChance(distancia, x, z) {
  const moita = Math.sin(x * 0.021 + 1.3) + Math.sin(z * 0.026 - 0.7) + Math.sin((x + z) * 0.013) + Math.sin((x - z) * 0.037 + 2) * 0.6;
  const noCampo = moita > 1.1 ? 0.95 : 0.1;
  return noCampo + (0.85 - noCampo) * subirSuave(120, 220, distancia);
}

function sortearEspecie(distancia) {
  const sorte = Math.random();
  if (distancia < 110 && sorte < 0.16) return 'ipe';
  return sorte < 0.72 ? 'copa' : 'pinheiro';
}

function isNaArquibancada(tracado, { arquibancadas }, x, z) {
  return arquibancadas.some(({ s, d }) => {
    const lugar = tracado.posicionar(s, d * 1.5);
    return Math.hypot(lugar.x - x, lugar.z - z) < 46;
  });
}

/** Planta por setor: o que está atrás da câmera nem é desenhado. */
function agruparPorSetor(lugares) {
  const setores = new Map();
  lugares.forEach((lugar) => {
    const setor = `${Math.floor(lugar.x / SETOR)},${Math.floor(lugar.z / SETOR)}`;
    setores.set(setor, [...(setores.get(setor) ?? []), lugar]);
  });
  return setores;
}

function plantar(geometria, material, lugares, variacaoDeCor = 0) {
  const plantio = new InstancedMesh(geometria, material, lugares.length);
  const muda = new Object3D();
  const cor = new Color();
  lugares.forEach(({ x, y, z, tamanho, giro }, i) => {
    muda.position.set(x, y - 0.1, z);
    muda.rotation.y = giro;
    muda.scale.set(tamanho, tamanho * (0.88 + (giro % 1) * 0.34), tamanho);
    muda.updateMatrix();
    plantio.setMatrixAt(i, muda.matrix);
    if (variacaoDeCor) plantio.setColorAt(i, cor.setRGB(1 - variacaoDeCor * (giro % 1), 1 - variacaoDeCor * ((giro * 3) % 1) * 0.7, 1 - variacaoDeCor * ((giro * 7) % 1)));
  });
  plantio.computeBoundingSphere();
  return plantio;
}

function criarTronco(emCima, embaixo, altura) {
  return new CylinderGeometry(emCima, embaixo, altura, 7).translate(0, altura / 2, 0);
}

/**
 * A copa são cartões com desenho de folha, espalhados numa bola ou num cone.
 * A normal de cada cartão aponta pra fora da copa: a luz bate como se fosse um volume só.
 */
function criarCopa(sortear, cartoes, alturaDoMiolo) {
  const miolo = new Vector3(0, alturaDoMiolo, 0);
  return mergeGeometries(Array.from({ length: cartoes }, (_, i) => {
    const { centro, tamanho } = sortear(i / cartoes);
    return criarCartao(centro, tamanho, miolo);
  }));
}

function sortearNaBola() {
  const direcao = new Vector3(Math.random() - 0.5, Math.random() - 0.42, Math.random() - 0.5).normalize();
  const longe = 0.55 + 0.45 * Math.random();
  return { centro: new Vector3(direcao.x * 2.9 * longe, 5.6 + direcao.y * 2.4 * longe, direcao.z * 2.9 * longe), tamanho: 1.9 + Math.random() * 0.9 };
}

function sortearNoCone(altura) {
  const angulo = altura * 90 + Math.random();
  const raio = 2.3 * (1 - altura) ** 0.85;
  return { centro: new Vector3(Math.cos(angulo) * raio * 0.75, 1.7 + altura * 8.2, Math.sin(angulo) * raio * 0.75), tamanho: 0.8 + 1.7 * (1 - altura) };
}

function criarCartao(centro, tamanho, miolo) {
  const lado = new Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.7, Math.random() - 0.5).normalize();
  const cima = new Vector3().crossVectors(lado, new Vector3(Math.random() - 0.5, 0.1, Math.random() - 0.5)).normalize();
  const cantos = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => centro.clone().addScaledVector(lado, (a * tamanho) / 2).addScaledVector(cima, (b * tamanho) / 2));
  const cartao = new BufferGeometry();
  const normais = cantos.flatMap((canto) => canto.clone().sub(miolo).normalize().toArray());
  const sombra = cantos.flatMap((canto) => {
    const claro = Math.min(1, 0.3 + 0.24 * canto.distanceTo(miolo) + 0.06 * (canto.y - miolo.y));
    return [claro, claro, claro];
  });
  cartao.setAttribute('position', new BufferAttribute(new Float32Array(cantos.flatMap((canto) => canto.toArray())), 3));
  cartao.setAttribute('normal', new BufferAttribute(new Float32Array(normais), 3));
  cartao.setAttribute('color', new BufferAttribute(new Float32Array(sombra), 3));
  cartao.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  // As duas faces do cartão existem de verdade: assim a normal não vira do avesso.
  cartao.setIndex([0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]);
  return cartao;
}

/** Folha contra o sol acende: a luz atravessa. É o que dá a cor viva do fim de tarde. */
function criarFolhas(cores) {
  const material = new MeshLambertMaterial({ map: desenharFolhas(cores), alphaTest: 0.4, vertexColors: true, alphaToCoverage: true });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', /* glsl */`#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      float contraOSol = pow(max(dot(normalize(vViewPosition), -directionalLights[0].direction), 0.0), 3.0);
      reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * (0.1 + 0.5 * contraOSol) * vColor.r;
      #endif`);
  };
  return material;
}

function desenharFolhas({ matiz, sobra, cheio, claro }) {
  const tela = document.createElement('canvas');
  tela.width = 256;
  tela.height = 256;
  const pincel = tela.getContext('2d');
  for (let i = 0; i < 420; i += 1) {
    const angulo = Math.random() * Math.PI * 2;
    const raio = Math.sqrt(Math.random()) * 112;
    pincel.save();
    pincel.translate(128 + Math.cos(angulo) * raio, 128 + Math.sin(angulo) * raio);
    pincel.rotate(Math.random() * Math.PI * 2);
    pincel.fillStyle = `hsl(${matiz + Math.random() * sobra} ${cheio + Math.random() * 14}% ${claro + Math.random() * 16}%)`;
    pincel.beginPath();
    pincel.ellipse(0, 0, 11 + Math.random() * 6, 4 + Math.random() * 3, 0, 0, Math.PI * 2);
    pincel.fill();
    pincel.restore();
  }
  const textura = new CanvasTexture(tela);
  textura.colorSpace = SRGBColorSpace;
  textura.anisotropy = 4;
  return textura;
}
