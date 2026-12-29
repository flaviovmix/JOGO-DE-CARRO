import { Vector2 } from 'three';
import { erguerPredio, repartir } from '../fachadas.js';
import { TINTAS as T } from '../tintas.js';

/** A igreja da Praça Euvaldo Lodi, km 23,27: painéis de tijolo entre costelas de concreto claro e o telhado redondo no meio. */
export const IGREJA_DA_BARRA = 'w164087206';
export const TETOS_DA_IGREJA = ['w472348345', 'w472348344'];
const [ALTURA, RAIO_DO_TELHADO, ALTO_DO_TELHADO, FATIAS] = [10.5, 14, 6.5, 20];

export function erguerIgrejaDaBarra({ obra, predio, contorno }) {
  const faces = erguerPredio(obra, contorno, predio.d, { altura: ALTURA, parede: T.tijolo, cornija: { alto: 1.1, sai: 0.7, tinta: T.gelo }, semMaquinas: true });
  faces.filter(({ largura }) => largura > 4).forEach((face) => {
    obra.naFace(face, [0.3, face.largura - 0.3], [ALTURA - 3.2, ALTURA - 1.2], 0.06, T.vidroEscuro);
    repartir(face.largura, 4.2).forEach(([u]) => obra.blocoNaFace(face, [u, u + 0.6], [0, ALTURA - 1.1], [0, 0.7], T.gelo));
  });
  const meio = contorno.reduce((soma, canto) => soma.add(canto), new Vector2()).divideScalar(contorno.length);
  porTelhadoRedondo(obra, meio);
}

function porTelhadoRedondo(obra, { x, y: z }) {
  const roda = (raio, k) => { const angulo = (k / FATIAS) * Math.PI * 2; return [x + Math.cos(angulo) * raio, z + Math.sin(angulo) * raio]; };
  const fileira = (raio, y) => Array.from({ length: FATIAS + 1 }, (_, k) => { const [px, pz] = roda(raio, FATIAS - k); return [px, y, pz]; });
  obra.casca([fileira(RAIO_DO_TELHADO, ALTURA), fileira(RAIO_DO_TELHADO, ALTURA + 1.4), fileira(1.2, ALTURA + ALTO_DO_TELHADO)], T.lajeClara, { isDosDoisLados: true });
  obra.caixa({ x, z, y: ALTURA + ALTO_DO_TELHADO, largura: 0.3, altura: 4.4, fundura: 0.3 }, T.branquinho);
  obra.caixa({ x, z, y: ALTURA + ALTO_DO_TELHADO + 2.7, largura: 2.2, altura: 0.3, fundura: 0.3 }, T.branquinho);
}
