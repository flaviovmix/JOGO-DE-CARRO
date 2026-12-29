import { TINTAS as T } from '../tintas.js';
import { acharRede, numerar } from './cores-das-lojas.js';
import { RECEITAS_DO_AMERICAS } from './do-americas.js';
import { RECEITAS_DO_BARRASHOPPING } from './do-barrashopping.js';
import { RECEITAS_DO_RESTO } from './do-resto.js';
import { centroDeTelha, concessionaria, loja } from './moldes.js';

/**
 * Como é cada prédio da frente da avenida, pelo número dele no mapa. A forma vem do contorno do OpenStreetMap; a altura, as
 * cores e o jeito da fachada foram olhados na rua. Nome escrito em letra nossa, nenhum logotipo.
 */
const RECEITAS = { ...RECEITAS_DO_RESTO, ...RECEITAS_DO_AMERICAS, ...RECEITAS_DO_BARRASHOPPING };
export const LETREIROS_DAS_RECEITAS = Object.values(RECEITAS).flatMap(({ letreiros = [] }) => letreiros);

const PAREDES = [T.branco, T.creme, T.gelo, T.bege, T.branquinho, T.cinzaClaro, T.pessegoClaro];
const FAIXAS = [T.azul, T.chumbo, T.verdeEscuro, T.terracota, T.azulEscuro, T.cinza, T.vermelho, T.laranja];
const VIDROS = [T.vidroAzul, T.vidroEscuro, T.vidroVerde];
const [ALTURA_DE_UM_ANDAR, SOBRA] = [3.4, 1];
const MAIOR_BANCA = 40; // m²

/** Quem não tem receita própria ganha uma pelo que o mapa diz dele: o tipo de loja, a rede, os andares e o tamanho. */
export function acharReceita(predio, area) {
  if (RECEITAS[predio.i]) return RECEITAS[predio.i];
  const numero = numerar(predio.i);
  const jeito = { numero, area, parede: escolher(PAREDES, numero), faixa: acharRede(predio.n ?? predio.l?.[0])?.faixa ?? escolher(FAIXAS, numero >> 2), altura: acharAltura(predio, area, numero) };
  return { ...escolherMolde(predio, jeito), letreiros: undefined };
}

function escolher(lista, numero) {
  return lista[numero % lista.length];
}

function acharAltura({ v: andares }, area, numero) {
  if (Number(andares) > 0) return Number(andares) * ALTURA_DE_UM_ANDAR + SOBRA;
  if (area < 160) return 4.2;
  return area < 900 ? 7.6 + (numero % 3) * 0.9 : 9.8 + (numero % 4) * 0.9;
}

function escolherMolde({ s: ramo, t: tipo }, jeito) {
  const { numero, area, parede, faixa, altura } = jeito;
  if (area < MAIOR_BANCA) return banca(jeito);
  if (['car', 'car_repair', 'motorcycle', 'boat'].includes(ramo)) return concessionaria({ testeira: faixa, altura: Math.max(6.4, Math.min(9, altura)) });
  if (['supermarket', 'wholesale', 'doityourself', 'hardware'].includes(ramo) && area > 700) return mercado(jeito);
  if (altura > 13 || tipo === 'hospital' || tipo === 'office') return deEscritorio(jeito);
  if (area > 900) return numero % 3 ? deEscritorio(jeito) : galpao(jeito);
  if (area > 260 && numero % 5 === 0) return centroDeTelha({ altura: Math.min(altura, 9.4), parede });
  if (area > 260 && numero % 5 === 1) return deVidro(jeito);
  return loja({ parede, faixa, altura });
}

/** Banca de jornal, chaveiro, quiosque: caixinha de metal com a aba. */
function banca({ numero }) {
  return { altura: 2.9, parede: escolher([T.metalVerde, T.metalBranco, T.azulEscuro], numero), terreo: { altura: 1.9, modulo: 2.4, larguraDaColuna: 0.5, soNaFrente: true }, marquise: { y: 2.35, alto: 0.14, sai: 1.1, tinta: T.metalBranco }, semMaquinas: true, platibanda: 0.25 };
}

/** Caixa grande e lisa, com a faixa da cor da rede e a marquise na porta. */
function mercado({ faixa, altura }) {
  return { altura: Math.max(9, altura), parede: T.branquinho, terreo: { altura: 4.2, coluna: T.gelo, modulo: 7, soNaFrente: true }, faixaColorida: { y: 6.2, alto: 2.6, tinta: faixa, emTodas: true }, marquise: { y: 4.6, alto: 0.6, sai: 3.6, tinta: T.metalBranco } };
}

function galpao({ parede, faixa, altura }) {
  return { altura, parede, terreo: { altura: 3.8, coluna: parede, modulo: 6.5, soNaFrente: true }, faixaColorida: { y: 4.1, alto: 1.4, tinta: faixa }, andares: { tipo: 'janelas', de: 5.6, cada: 4, modulo: 6.5, larga: 3.2, alto: 1.5, soNaFrente: true } };
}

function deEscritorio({ numero, parede, altura }) {
  const vidro = escolher(VIDROS, numero);
  const andares = numero % 2 ? { tipo: 'faixa', de: 4.4, cada: 3.5, vidro, alto: 1.7, peitoril: parede } : { tipo: 'janelas', de: 4.4, cada: 3.5, vidro, moldura: T.branco, modulo: 4.2, larga: 2.4 };
  return { altura, parede, terreo: { altura: 3.6, coluna: parede, modulo: 6 }, andares, cornija: numero % 4 < 2 ? { alto: 0.5, sai: 0.4, tinta: T.branquinho } : undefined };
}

function deVidro({ numero, parede, altura }) {
  return { altura: Math.max(8.4, altura), parede, terreo: { altura: 3.6, coluna: parede, modulo: 5 }, andares: { tipo: 'pele', de: 4.3, cada: 3.5, vidro: escolher(VIDROS, numero), margem: 0.9, soNaFrente: true } };
}
