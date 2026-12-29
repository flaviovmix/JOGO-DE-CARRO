import { criarSorteio } from '../repetir.js';
import { apontar } from './chao-do-detalhe.js';
import { cobrirDeTelha, erguerPredio } from './fachadas.js';
import { fazerRetangulo, medirFace } from './obra.js';
import { TINTAS as T } from './tintas.js';

const PREDIO = 1; // o último número da casa no mapa: 0 é casa, 1 é prédio baixo
const ANDAR = 3;
const RECUO = 3.6; // m do muro da rua até a parede
const ALTO_DO_MURO = 2.1;
const PAREDES = [T.branquinho, T.creme, T.branco, T.pessegoClaro, T.bege, T.gelo, T.areia];
const TELHAS = [T.telha, T.telha, T.telhaEscura];
const PORTOES = [T.marrom, T.metalEscuro, T.metalVerde, T.metalBranco];

/** Uma casa ou um prédio baixo das ruas de dentro, com o muro e o portão na calçada. `casa` vem do casas_do_detalhe.py. */
export function erguerCasa(obra, [x, z, olha, frente, fundo, andares, tipo]) {
  const sorteio = criarSorteio(Math.abs(x * 7 + z * 13) + 1);
  const sortear = (lista) => lista[Math.floor(sorteio() * lista.length)];
  const medidas = { x: x / 10, z: z / 10, frente: frente / 10, fundo: fundo / 10, rumo: (olha * Math.PI) / 180, altura: andares * ANDAR + 0.3 };
  const cantos = fazerRetangulo(medidas.x, medidas.z, medidas.frente, medidas.fundo, medidas.rumo);
  if (tipo === PREDIO) erguerPredio(obra, cantos, 0, { altura: medidas.altura + 0.6, parede: sortear(PAREDES), andares: { tipo: 'varandas', de: ANDAR, cada: ANDAR, laje: T.branquinho, guarda: sortear([T.vidroVerde, T.branco]), sai: 0.9 }, terreo: { altura: 2.5, modulo: 4, vidro: T.vidroEscuro }, semMaquinas: true });
  else erguerSobrado(obra, cantos, medidas, sortear);
  murar(obra, medidas, sortear);
}

/** Dois andares e telhado de quatro águas, com a garagem mais baixa na frente. */
function erguerSobrado(obra, cantos, { x, z, frente, fundo, rumo, altura }, sortear) {
  const parede = sortear(PAREDES);
  const telha = sortear(TELHAS);
  obra.prisma(cantos, 0, altura, parede, { tampo: null });
  cobrirDeTelha(obra, cantos, altura, 0.42, { beiral: 0.7, tinta: telha });
  const daFrente = medirFace(cantos[3], cantos[2]);
  const deTras = medirFace(cantos[1], cantos[0]);
  [daFrente, deTras].forEach((face) => {
    [0.25, 0.75].forEach((onde) => obra.naFace(face, [face.largura * onde - 0.9, face.largura * onde + 0.9], [ANDAR + 0.9, ANDAR + 2.2], 0.05, T.vidroEscuro));
    obra.naFace(face, [face.largura * 0.62, face.largura * 0.62 + 2.4], [0.1, 2.3], 0.05, T.vidroEscuro);
  });
  const praFrente = apontar((rumo * 180) / Math.PI);
  const aoLado = apontar((rumo * 180) / Math.PI + 90);
  const garagem = { x: x + praFrente.x * (fundo / 2 + 1.4) - aoLado.x * frente * 0.24, z: z + praFrente.y * (fundo / 2 + 1.4) - aoLado.y * frente * 0.24 };
  obra.caixa({ ...garagem, largura: frente * 0.46, altura: 2.7, fundura: 2.8, rumo }, parede, { tampo: telha });
}

/** O muro da rua, com o portão no meio. */
function murar(obra, { x, z, frente, fundo, rumo }, sortear) {
  const praFrente = apontar((rumo * 180) / Math.PI);
  const [mx, mz] = [x + praFrente.x * (fundo / 2 + RECUO), z + praFrente.y * (fundo / 2 + RECUO)];
  obra.caixa({ x: mx, z: mz, largura: frente + 2.4, altura: ALTO_DO_MURO, fundura: 0.2, rumo }, sortear(PAREDES));
  const lado = apontar((rumo * 180) / Math.PI + 90);
  obra.caixa({ x: mx - lado.x * frente * 0.24, z: mz - lado.y * frente * 0.24, largura: 3.4, altura: ALTO_DO_MURO + 0.15, fundura: 0.3, rumo }, sortear(PORTOES));
}
