import { erguerPredio, repartir } from '../fachadas.js';
import { criarTinta, fazerRetangulo, iluminar } from '../obra.js';
import { TINTAS } from '../tintas.js';

/** O templo do km 13,25: granito claro, janelas estreitas em pé e a torre em degraus com a agulha verde. Alturas estimadas. */
const T = { ...TINTAS, granito: iluminar(criarTinta('#cdcac1', { padrao: 'pastilha', aspereza: 0.55 }), 0.5), dourado: criarTinta('#c9a13a', { aspereza: 0.25, metal: 0.8, acende: 0.4 }), agulha: iluminar(TINTAS.bronzeVerde, 0.5) };
const ALTURA = 12.4;
/** A torre, de baixo pra cima: [de, até, largura]. */
const DEGRAUS = [[0, 14, 7.2], [14, 16.6, 5.8], [16.6, 18.8, 4.4], [18.8, 19.6, 3.4]];
const [FIM_DA_AGULHA, ALTO_DA_ESTATUA] = [28, 2.2];

export function erguerTemplo({ obra, predio, contorno, noMundo }) {
  const faces = erguerPredio(obra, contorno, predio.d, { altura: ALTURA, parede: T.granito, tampo: T.lajeClara, cornija: { alto: 0.8, sai: 0.35, tinta: T.granito }, semMaquinas: true });
  faces.filter(({ largura }) => largura > 6).forEach((face) => {
    repartir(face.largura - 1.6, 4.2).forEach(([u0, u1]) => {
      obra.blocoNaFace(face, [u0 + 0.8, u0 + 1.5], [0, ALTURA - 0.8], [0, 0.4], T.granito);
      const meio = (u0 + u1) / 2 + 1.2;
      obra.naFace(face, [meio - 0.5, meio + 0.5], [1.4, ALTURA - 2], 0.05, T.vidroVerde);
    });
  });
  erguerTorre(obra, noMundo(13270, 47));
  cercarDeJardim(obra, noMundo);
}

function erguerTorre(obra, { x, y: z }) {
  DEGRAUS.forEach(([de, ate, largura]) => {
    obra.prisma(fazerRetangulo(x, z, largura, largura, 0), de, ate, T.granito);
    if (de > 0) [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([dx, dz]) => obra.caixa({ x: x + dx * largura * 0.47, z: z + dz * largura * 0.47, y: de + 0.5, largura: dx ? 0.4 : largura * 0.4, altura: ate - de - 0.8, fundura: dz ? 0.4 : largura * 0.4 }, T.vidroVerde));
  });
  obra.cilindro({ x, z, y: DEGRAUS.at(-1)[1], altura: FIM_DA_AGULHA - DEGRAUS.at(-1)[1], raio: 1.4, raioEmCima: 0.12, lados: 8 }, T.agulha);
  obra.cilindro({ x, z, y: FIM_DA_AGULHA, altura: ALTO_DA_ESTATUA, raio: 0.34, raioEmCima: 0.2, lados: 8 }, T.dourado);
  obra.barra([x, FIM_DA_AGULHA + ALTO_DA_ESTATUA * 0.8, z], [x - 1.2, FIM_DA_AGULHA + ALTO_DA_ESTATUA, z], 0.12, T.dourado);
}

/** A cerca viva em dois degraus que acompanha a calçada. */
function cercarDeJardim(obra, noMundo) {
  for (let s = 13206; s < 13310; s += 6) {
    [[26.4, 1.0], [28.2, 1.5]].forEach(([d, altura]) => { const { x, y: z } = noMundo(s, d); obra.caixa({ x, z, largura: 5.8, altura, fundura: 1.3 }, T.cercaViva); });
  }
}
