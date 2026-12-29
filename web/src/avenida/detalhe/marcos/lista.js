import { AMERICAS, erguerAmericas, JUNTO_DO_AMERICAS, LETREIROS_DO_AMERICAS } from './americas-shopping.js';
import { erguerAlvorada, LETREIROS_DA_ALVORADA } from './alvorada.js';
import { erguerParteDoShopping, LETREIROS_DO_SHOPPING, porFrenteDoShopping } from './barrashopping.js';
import { erguerMillennium, erguerMundial, erguerRibalta, erguerRioDesign, LETREIROS_DO_MEIO } from './centros-do-meio.js';
import { erguerCidadeDasArtes, LETREIROS_DA_CIDADE_DAS_ARTES } from './cidade-das-artes.js';
import { erguerGuanabara, erguerParteDoCitta, GUANABARA, LETREIROS_DO_CITTA_E_GUANABARA } from './citta-e-guanabara.js';
import { LETREIROS_DOS_DETALHES, SOLTOS } from './detalhes.js';
import { LETREIROS_DO_FIM, SOLTOS_DO_FIM } from './fim-da-avenida.js';
import { erguerIgrejaDaBarra, IGREJA_DA_BARRA, TETOS_DA_IGREJA } from './igreja-da-barra.js';
import { erguerNewYork, LETREIROS_DO_NEW_YORK } from './new-york.js';
import { erguerPosto, LETREIROS_DOS_POSTOS } from './postos.js';
import { erguerHotelDoRecreio, erguerRecreioShopping, LETREIROS_DO_RECREIO_SHOPPING } from './recreio-shopping.js';
import { LETREIROS_SOLTOS, SOLTOS_DA_AVENIDA } from './soltos-da-avenida.js';
import { erguerTemplo } from './templo.js';
import { erguerParteDoVillage, LETREIROS_DO_VILLAGE } from './village-mall.js';

/** Os lugares feitos peça por peça, juntos: o que cada um escreve, o que fica solto na rua e quem ergue qual prédio. */
export const LETREIROS_DOS_MARCOS = [
  ...LETREIROS_DO_RECREIO_SHOPPING, ...LETREIROS_DO_AMERICAS, ...LETREIROS_DO_MEIO, ...LETREIROS_DO_CITTA_E_GUANABARA, ...LETREIROS_SOLTOS, ...LETREIROS_DO_FIM, ...LETREIROS_DO_SHOPPING, ...LETREIROS_DO_NEW_YORK, ...LETREIROS_DO_VILLAGE, ...LETREIROS_DA_CIDADE_DAS_ARTES, ...LETREIROS_DA_ALVORADA, ...LETREIROS_DOS_POSTOS, ...LETREIROS_DOS_DETALHES,
];

/** O que é erguido inteiro num lugar só, no metro dele do percurso. */
export const TUDO_QUE_E_SOLTO = [
  { s: 16750, erguer: (obra, prancheta, noMundo) => erguerAlvorada(obra, prancheta, noMundo) },
  { s: 17640, erguer: (obra, prancheta, noMundo) => porFrenteDoShopping(obra, prancheta, noMundo) },
  ...SOLTOS_DA_AVENIDA, ...SOLTOS_DO_FIM, ...SOLTOS,
];

const INTEIROS = {
  [AMERICAS]: ({ obra, prancheta, noMundo }) => erguerAmericas(obra, prancheta, noMundo),
  'w33194808': ({ obra, prancheta, contorno, corte, noMundo }) => erguerNewYork(obra, prancheta, contorno, corte, noMundo),
  'w165087587': ({ obra, prancheta, contorno }) => erguerCidadeDasArtes(obra, prancheta, contorno),
  'w31366079': erguerRecreioShopping, 'w450624595': erguerHotelDoRecreio, 'w260832039': erguerMundial, 'w427560788': erguerRibalta, 'w1286266663': erguerTemplo, 'w265128754': erguerRioDesign, 'r5559562-0': erguerMillennium,
  [IGREJA_DA_BARRA]: erguerIgrejaDaBarra, [GUANABARA]: erguerGuanabara, ...Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((i) => [`r113806-${i}`, erguerParteDoCitta])),
};
/** Tetos que o mapa desenha à parte e que já entram junto com o marco deles: os do New York, os da Alvorada e a cobertura do Città. */
const JUNTO_DE_OUTRO = ['r13799559-0', 'w1036389447', 'r19572116-0', 'w479553651', 'w1427529140', 'w543989320', ...JUNTO_DO_AMERICAS, ...TETOS_DA_IGREJA];

/** Ergue o prédio se ele for um dos feitos peça por peça; devolve false pros outros. */
export function erguerMarco(peca) {
  const { obra, prancheta, predio, contorno, noMundo, corte } = peca;
  if (JUNTO_DE_OUTRO.includes(predio.i)) return true;
  if (INTEIROS[predio.i]) { INTEIROS[predio.i](peca); return true; }
  return erguerParteDoShopping(obra, prancheta, predio, contorno) || erguerParteDoVillage(obra, prancheta, predio, contorno) || erguerPosto(obra, prancheta, predio, contorno, noMundo, corte);
}
