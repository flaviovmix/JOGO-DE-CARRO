import { AMERICAS, erguerAmericas, JUNTO_DO_AMERICAS, LETREIROS_DO_AMERICAS } from './americas-shopping.js';
import { erguerAlvorada, LETREIROS_DA_ALVORADA } from './alvorada.js';
import { erguerParteDoShopping, LETREIROS_DO_SHOPPING, porFrenteDoShopping } from './barrashopping.js';
import { erguerCidadeDasArtes, LETREIROS_DA_CIDADE_DAS_ARTES } from './cidade-das-artes.js';
import { LETREIROS_DOS_DETALHES, SOLTOS } from './detalhes.js';
import { erguerNewYork, LETREIROS_DO_NEW_YORK } from './new-york.js';
import { erguerPosto, LETREIROS_DOS_POSTOS } from './postos.js';
import { LETREIROS_DO_RECREIO, SOLTOS_DO_RECREIO } from './soltos-do-recreio.js';
import { erguerParteDoVillage, LETREIROS_DO_VILLAGE } from './village-mall.js';

/** Os lugares feitos peça por peça, juntos: o que cada um escreve, o que fica solto na rua e quem ergue qual prédio. */
export const LETREIROS_DOS_MARCOS = [
  ...LETREIROS_DO_AMERICAS, ...LETREIROS_DO_RECREIO, ...LETREIROS_DO_SHOPPING, ...LETREIROS_DO_NEW_YORK, ...LETREIROS_DO_VILLAGE, ...LETREIROS_DA_CIDADE_DAS_ARTES, ...LETREIROS_DA_ALVORADA, ...LETREIROS_DOS_POSTOS, ...LETREIROS_DOS_DETALHES,
];

/** O que é erguido inteiro num lugar só, no metro dele do percurso. */
export const TUDO_QUE_E_SOLTO = [
  { s: 16750, erguer: (obra, prancheta, noMundo) => erguerAlvorada(obra, prancheta, noMundo) },
  { s: 17640, erguer: (obra, prancheta, noMundo) => porFrenteDoShopping(obra, prancheta, noMundo) },
  ...SOLTOS_DO_RECREIO, ...SOLTOS,
];

const INTEIROS = {
  [AMERICAS]: ({ obra, prancheta, noMundo }) => erguerAmericas(obra, prancheta, noMundo),
  'w33194808': ({ obra, prancheta, contorno, corte, noMundo }) => erguerNewYork(obra, prancheta, contorno, corte, noMundo),
  'w165087587': ({ obra, prancheta, contorno }) => erguerCidadeDasArtes(obra, prancheta, contorno),
};
/** Tetos que o mapa desenha à parte e que já entram junto com o marco deles: os do New York e os da Alvorada. */
const JUNTO_DE_OUTRO = ['w1036389447', 'r19572116-0', 'w479553651', 'w1427529140', 'w543989320', ...JUNTO_DO_AMERICAS];

/** Ergue o prédio se ele for um dos feitos peça por peça; devolve false pros outros. */
export function erguerMarco(peca) {
  const { obra, prancheta, predio, contorno, noMundo, corte } = peca;
  if (JUNTO_DE_OUTRO.includes(predio.i)) return true;
  if (INTEIROS[predio.i]) { INTEIROS[predio.i](peca); return true; }
  return erguerParteDoShopping(obra, prancheta, predio, contorno) || erguerParteDoVillage(obra, prancheta, predio, contorno) || erguerPosto(obra, prancheta, predio, contorno, noMundo, corte);
}
