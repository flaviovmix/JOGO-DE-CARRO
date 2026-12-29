import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, ExtrudeGeometry, LatheGeometry, Quaternion, Shape, Vector2, Vector3 } from 'three';

const LADOS_DA_SECAO = 28;
const FATIAS_ENTRE_DUAS = 5;

/**
 * Corpo liso feito de fatias, como casco de barco. Cada fatia é
 * { z, x, y, largura, altura, quina }: quina 2 é oval, 4 ou mais é quase caixa.
 */
export function criarCasco(fatias, { lados = LADOS_DA_SECAO, entre = FATIAS_ENTRE_DUAS } = {}) {
  const lisas = refinarFatias(fatias, entre);
  const posicoes = [];
  const uvs = [];
  const indices = [];
  lisas.forEach((fatia, i) => {
    for (let k = 0; k <= lados; k += 1) {
      const angulo = (k / lados) * Math.PI * 2;
      posicoes.push(fatia.x + fatia.largura * arredondar(Math.cos(angulo), fatia.quina), fatia.y + fatia.altura * arredondar(Math.sin(angulo), fatia.quina), fatia.z);
      uvs.push(k / lados, i / (lisas.length - 1));
    }
  });
  const porFatia = lados + 1;
  for (let i = 0; i < lisas.length - 1; i += 1) {
    for (let k = 0; k < lados; k += 1) {
      const a = i * porFatia + k;
      indices.push(a, a + 1, a + porFatia, a + 1, a + porFatia + 1, a + porFatia);
    }
  }
  fecharPonta(posicoes, uvs, indices, lisas[0], 0, true, lados);
  fecharPonta(posicoes, uvs, indices, lisas.at(-1), (lisas.length - 1) * porFatia, false, lados);
  return montarGeometria(posicoes, uvs, indices);
}

function arredondar(valor, quina) {
  return Math.sign(valor) * Math.abs(valor) ** (2 / quina);
}

function fecharPonta(posicoes, uvs, indices, fatia, inicio, isComeco, lados) {
  const centro = posicoes.length / 3;
  posicoes.push(fatia.x, fatia.y, fatia.z);
  uvs.push(0.5, isComeco ? 0 : 1);
  for (let k = 0; k < lados; k += 1) {
    const [a, b] = [inicio + k, inicio + k + 1];
    indices.push(...(isComeco ? [centro, b, a] : [centro, a, b]));
  }
}

/** Entre duas fatias desenhadas, cria as do meio com curva suave. */
function refinarFatias(fatias, vezes) {
  const lisas = [];
  for (let i = 0; i < fatias.length - 1; i += 1) {
    const quatro = [fatias[Math.max(0, i - 1)], fatias[i], fatias[i + 1], fatias[Math.min(fatias.length - 1, i + 2)]].map(completarFatia);
    for (let k = 0; k < vezes; k += 1) lisas.push(misturarFatias(quatro, k / vezes));
  }
  return [...lisas, completarFatia(fatias.at(-1))];
}

function completarFatia(fatia) {
  return { x: 0, quina: 2.6, ...fatia };
}

function misturarFatias([p0, p1, p2, p3], t) {
  const misturar = (campo) => {
    const [a, b, c, d] = [p0[campo], p1[campo], p2[campo], p3[campo]];
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
  };
  return Object.fromEntries(['z', 'x', 'y', 'largura', 'altura', 'quina'].map((campo) => [campo, misturar(campo)]));
}

function montarGeometria(posicoes, uvs, indices) {
  const geometria = new BufferGeometry();
  geometria.setAttribute('position', new BufferAttribute(new Float32Array(posicoes), 3));
  geometria.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geometria.setIndex(indices);
  geometria.computeVertexNormals();
  return geometria;
}

/** Aerofólio deitado na largura do carro: perfil de asa arqueado, com a ponta de trás fina. */
export function criarAsa({ largura, corda, espessura = 0.12, arco = 0.12, inclinacao = 0, y, z }) {
  const perfil = new Shape();
  const passos = 12;
  const cima = [];
  const baixo = [];
  for (let i = 0; i <= passos; i += 1) {
    const t = i / passos;
    const meio = -arco * corda * 4 * t * (1 - t);
    const grossura = espessura * corda * (1.48 * Math.sqrt(t) - 0.63 * t - 1.76 * t * t + 1.42 * t ** 3 - 0.51 * t ** 4 + 0.02);
    cima.push([t * corda, meio + grossura]);
    baixo.unshift([t * corda, meio - grossura]);
  }
  [...cima, ...baixo].forEach(([px, py], i) => (i ? perfil.lineTo(px, py) : perfil.moveTo(px, py)));
  const asa = new ExtrudeGeometry(perfil, { depth: largura, bevelEnabled: false, steps: 1 });
  // O perfil nasce no plano xy; aqui a corda passa a correr pra trás do carro (+z).
  asa.translate(0, 0, -largura / 2).rotateY(-Math.PI / 2).rotateX(-inclinacao).translate(0, y, z);
  return emIndice(asa);
}

/** Vareta de um ponto a outro: braço de suspensão, halo, suporte. */
export function criarVareta(de, ate, raio, lados = 8) {
  const comeco = new Vector3(...de);
  const direcao = new Vector3(...ate).sub(comeco);
  const vareta = new CylinderGeometry(raio, raio, direcao.length(), lados);
  vareta.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), direcao.clone().normalize()));
  const meio = comeco.addScaledVector(direcao, 0.5);
  return vareta.translate(meio.x, meio.y, meio.z);
}

export function criarCaixa(largura, altura, fundo, [x, y, z], giro = {}) {
  return new BoxGeometry(largura, altura, fundo).rotateX(giro.x ?? 0).rotateY(giro.y ?? 0).rotateZ(giro.z ?? 0).translate(x, y, z);
}

/** Peça torneada (pneu, aro, disco): o perfil gira em volta do eixo da roda (x). */
export function criarTorneado(perfil, partes = 48) {
  return new LatheGeometry(perfil.map(([raio, x]) => new Vector2(raio, x)), partes).rotateZ(-Math.PI / 2);
}

/** Mistura de peças pede todas com índice e só com posição, normal e uv. */
export function emIndice(geometria) {
  if (geometria.index) return geometria;
  const total = geometria.attributes.position.count;
  geometria.setIndex(Array.from({ length: total }, (_, i) => i));
  return geometria;
}
