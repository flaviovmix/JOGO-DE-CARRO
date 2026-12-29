import { Vector2 } from 'three';

const PONTOS_POR_PEDACO = 120;

/** Decímetros em fila [x, z, x, z...] viram pontos em metros (no Vector2, o y é o z do mundo). */
export function emMetros(decimetros) {
  return Array.from({ length: decimetros.length / 2 }, (_, i) => new Vector2(decimetros[i * 2] / 10, decimetros[i * 2 + 1] / 10));
}

/** Cada coisa vai pro pedaço da avenida (240 m) em que cai o meio dela. */
export function repartirPorPedaco(lista, regua) {
  const porPedaco = new Map();
  lista.forEach((coisa) => {
    const meio = coisa.pontos[coisa.pontos.length >> 1];
    const numero = Math.floor(regua.localizar(meio.x, meio.y).indice / PONTOS_POR_PEDACO);
    porPedaco.set(numero, [...(porPedaco.get(numero) ?? []), coisa]);
  });
  return porPedaco;
}

/** O rumo do lado mais comprido de um contorno: é por ele que a coisa se alinha. */
export function acharRumoMaisComprido(cantos) {
  let [maior, rumo] = [0, 0];
  cantos.forEach((a, i) => {
    const b = cantos[(i + 1) % cantos.length];
    const tamanho = a.distanceTo(b);
    if (tamanho > maior) [maior, rumo] = [tamanho, Math.atan2(b.y - a.y, b.x - a.x)];
  });
  return rumo;
}

export function acharMeio(cantos) {
  return cantos.reduce((soma, canto) => soma.add(canto), new Vector2()).divideScalar(cantos.length);
}
