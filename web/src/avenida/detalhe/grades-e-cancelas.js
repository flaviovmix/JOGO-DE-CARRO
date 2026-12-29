import { Vector2 } from 'three';
import { emMetros } from '../coisas-do-mapa.js';
import { repetir } from '../repetir.js';
import { criarObra, medirFace } from './obra.js';
import { TINTAS as T } from './tintas.js';

const PAINEL = 2.6; //          m: o mesmo passo do exporta_o_detalhe.py
const NO_ZERO = { x: 0, y: 0, z: 0 };
const ABERTA = 0.35; //         parte das cancelas que está levantada

/** Cada jeito de grade: altura, tinta, se é de barras ou chapa cheia, e o murinho embaixo. */
const JEITOS = {
  verde: { alto: 2.3, tinta: T.metalVerde, barras: 13, muro: 0.25 }, escura: { alto: 2.1, tinta: T.metalEscuro, barras: 11, muro: 0.3 }, branca: { alto: 1.9, tinta: T.metalBranco, barras: 9, muro: 0.35 },
  cinza: { alto: 2.4, tinta: T.metalClaro, barras: 12, muro: 0.7 }, mata: { alto: 2.5, tinta: T.metalEscuro, barras: 12, muro: 0.9 }, tapume: { alto: 2.6, tinta: T.chapaVerde, barras: 0, muro: 0 },
  muro: { alto: 2.3, tinta: T.branco, barras: 0, muro: 0, grosso: true }, cerca: { alto: 1.6, tinta: T.cercaViva, barras: 0, muro: 0, grosso: true },
};

/** As grades da frente dos lugares e as cancelas dos estacionamentos, cada peça feita uma vez e repetida. */
export function criarGradesECancelas({ partes }, nivel, material) {
  const paineis = Object.fromEntries(Object.entries(JEITOS).map(([nome, jeito]) => [nome, [[fazerPainel(jeito), material]]]));
  const cancelas = { fechada: [[fazerCancela(false), material]], aberta: [[fazerCancela(true), material]] };

  function montar({ numero, origem }) {
    const { grades = [], cancelas: daqui = [] } = partes.pegarPedaco(numero) ?? {};
    const y = nivel - origem.y;
    const pousar = (x, z, rumo) => ({ x: x - origem.x, y, z: z - origem.z, giro: -rumo });
    const porJeito = Map.groupBy(grades.flatMap(({ t, p }) => repartirEmPaineis(emMetros(p)).map((painel) => ({ ...painel, t }))), ({ t }) => t);
    const lugares = daqui.map(([x, z, graus, largura], i) => ({ ...encostarNaRua(x / 10, z / 10, (graus * Math.PI) / 180, largura / 10), isAberta: ((i * 37 + numero * 11) % 100) / 100 < ABERTA }));
    return [
      ...[...porJeito].flatMap(([t, lista]) => repetir(paineis[t], lista.map(({ x, z, rumo }) => pousar(x, z, rumo)), { fazSombra: true })),
      ...['fechada', 'aberta'].flatMap((nome) => repetir(cancelas[nome], lugares.filter(({ isAberta }) => isAberta === (nome === 'aberta')).map(({ x, z, rumo }) => pousar(x, z, rumo)), { fazSombra: true })),
    ];
  }

  return { montar };
}

/** A linha vem com um ponto por painel, ou só com as quinas (o muro do condomínio): aí os painéis se repartem na reta. */
function repartirEmPaineis(pontos) {
  return pontos.slice(1).flatMap((b, i) => {
    const a = pontos[i];
    const quantos = Math.max(1, Math.round(a.distanceTo(b) / PAINEL));
    const rumo = Math.atan2(b.y - a.y, b.x - a.x);
    return Array.from({ length: quantos }, (_, k) => ({ x: a.x + ((b.x - a.x) * k) / quantos, z: a.y + ((b.y - a.y) * k) / quantos, rumo }));
  });
}

/** O poste da cancela fica na beira direita de quem entra, com o braço atravessado na pista. */
function encostarNaRua(x, z, rumo, largura) {
  const d = largura / 2 + 0.35;
  return { x: x + Math.cos(rumo) * d, z: z + Math.sin(rumo) * d, rumo };
}

/** O painel corre do zero pra +x. */
function fazerPainel({ alto, tinta, barras, muro, grosso }) {
  const obra = criarObra(NO_ZERO, 0);
  if (grosso) {
    obra.caixa({ x: PAINEL / 2, z: 0, largura: PAINEL + 0.06, altura: alto, fundura: 0.22 }, tinta);
    return obra.montagem.terminar();
  }
  if (muro > 0) obra.caixa({ x: PAINEL / 2, z: 0, largura: PAINEL, altura: muro, fundura: 0.18 }, T.cinzaClaro);
  obra.caixa({ x: 0, z: 0, largura: 0.09, altura: alto + 0.08, fundura: 0.09 }, tinta);
  const face = medirFace(new Vector2(0, 0), new Vector2(PAINEL, 0));
  if (!barras) { obra.naFace(face, [0, PAINEL], [0.05, alto], 0.02, tinta); return obra.montagem.terminar(); }
  [muro + 0.18, alto - 0.14].forEach((y) => obra.caixa({ x: PAINEL / 2, z: 0, y, largura: PAINEL, altura: 0.05, fundura: 0.04 }, tinta));
  for (let i = 1; i <= barras; i += 1) {
    const u = (PAINEL * i) / (barras + 1);
    obra.naFace(face, [u - 0.014, u + 0.014], [muro, alto], 0, tinta);
  }
  return obra.montagem.terminar();
}

/** De frente pra -z: a coluna no zero, o braço listrado pra esquerda e o totem do bilhete antes dela. */
function fazerCancela(isAberta) {
  const obra = criarObra(NO_ZERO, 0);
  obra.caixa({ x: 0, z: 0, largura: 0.34, altura: 1.05, fundura: 0.3 }, T.amarelo);
  obra.caixa({ x: 0, z: 0, y: 1.05, largura: 0.2, altura: 0.12, fundura: 0.2 }, isAberta ? T.luz : T.farolVermelho);
  const braco = 3.4;
  const [cos, sen] = isAberta ? [0.17, 0.985] : [1, 0];
  for (let i = 0; i < 7; i += 1) {
    const [de, ate] = [i, i + 1].map((k) => 0.1 + (braco * k) / 7);
    obra.barra([-de * cos, 0.92 + de * sen, 0.18], [-ate * cos, 0.92 + ate * sen, 0.18], 0.09, i % 2 ? T.vermelho : T.branquinho);
  }
  obra.caixa({ x: 0.1, z: 3.2, largura: 0.42, altura: 1.35, fundura: 0.4 }, T.chumbo);
  obra.caixa({ x: 0.1, z: 3.2, y: 1.35, largura: 0.5, altura: 0.1, fundura: 0.55 }, T.verdeAgua);
  obra.caixa({ x: -0.12, z: 3.2, y: 0.95, largura: 0.05, altura: 0.22, fundura: 0.26 }, T.luz);
  obra.caixa({ x: 0.1, z: 1.6, largura: 0.5, altura: 0.16, fundura: 5.2 }, T.cinzaClaro);
  return obra.montagem.terminar();
}
