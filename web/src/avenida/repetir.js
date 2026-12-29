import { Color, InstancedMesh, Object3D } from 'three';

const boneco = new Object3D();
const cor = new Color();

/**
 * A mesma peça em muitos lugares, num pedido só à placa de vídeo. `pecas` são pares [geometria, material];
 * cada lugar é { x, y, z, giro, tamanho, alto, cor } em relação à origem do pedaço. A cor só tinge a primeira peça.
 */
export function repetir(pecas, lugares, { fazSombra = false } = {}) {
  if (!lugares.length) return [];
  return pecas.map(([geometria, material], qual) => {
    const copias = new InstancedMesh(geometria, material, lugares.length);
    lugares.forEach((lugar, i) => {
      boneco.position.set(lugar.x, lugar.y, lugar.z);
      boneco.rotation.set(0, lugar.giro ?? 0, 0);
      boneco.scale.setScalar(lugar.tamanho ?? 1);
      if (lugar.alto) boneco.scale.y *= lugar.alto;
      boneco.updateMatrix();
      copias.setMatrixAt(i, boneco.matrix);
      if (lugar.cor !== undefined && qual === 0) copias.setColorAt(i, cor.set(lugar.cor));
    });
    copias.computeBoundingSphere();
    copias.receiveShadow = true;
    copias.castShadow = fazSombra;
    copias.userData.isGeometriaDividida = true;
    return copias;
  });
}

/** Sorteio que dá sempre o mesmo resultado pro mesmo pedaço: a árvore que sumiu atrás volta no mesmo lugar. */
export function criarSorteio(semente) {
  let estado = (semente * 2654435761) % 4294967296;
  return () => {
    estado = (estado + 0x6d2b79f5) % 4294967296;
    let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
