import { TINTAS as T } from '../tintas.js';

/**
 * A cor em que cada rede pinta a loja dela: é por ela que se reconhece a fachada de longe. Só a cor e o nome em letra nossa,
 * nenhum desenho de marca. [jeito do nome no mapa, tinta da faixa, fundo do letreiro, letra]
 */
const REDES = [
  [/mcdonald/i, T.vermelho, '#b8202a', '#f4c21f'], [/burger king/i, T.marrom, '#7a3a1c', '#f3e6cf'], [/bob'?s/i, T.vermelho, '#c0202a', '#ffffff'], [/subway/i, T.verde, '#1f7a3f', '#f4d020'], [/domino/i, T.azul, '#1d4f91', '#ffffff'], [/spoleto/i, T.verde, '#2c6b38', '#ffffff'],
  [/ita[uú]/i, T.laranja, '#dd6a1f', '#ffffff'], [/bradesco/i, T.vermelho, '#a3171f', '#ffffff'], [/santander/i, T.vermelho, '#c21a1f', '#ffffff'], [/banco do brasil/i, T.amarelo, '#e8c01c', '#1d3f73'], [/caixa econ/i, T.azul, '#1d5fa8', '#ffffff'], [/hsbc/i, T.branquinho, '#f3f2ee', '#c0202a'],
  [/ven[aâ]ncio/i, T.azulEscuro, '#1b3f86', '#ffffff'], [/pacheco/i, T.vermelho, '#c0202a', '#ffffff'], [/raia/i, T.verde, '#2f7d43', '#ffffff'], [/drogasil|drogasmil/i, T.vermelho, '#c8281e', '#ffffff'], [/pague menos/i, T.azul, '#1d4f91', '#ffffff'], [/drogaria|farm[aá]cia/i, T.vermelho, '#b8202a', '#ffffff'],
  [/mundial/i, T.amarelo, '#e8b01c', '#b8202a'], [/guanabara/i, T.azul, '#1d4f91', '#f4d020'], [/prezunic/i, T.verde, '#2b8a3e', '#ffffff'], [/p[aã]o de a[cç][uú]car/i, T.verde, '#1f7a3f', '#ffffff'], [/extra/i, T.vermelho, '#c21a1f', '#ffffff'], [/carrefour/i, T.azul, '#f3f2ee', '#1d4f91'], [/zona sul/i, T.verdeEscuro, '#264d36', '#ffffff'],
  [/horti/i, T.verdeEscuro, '#264d36', '#ffffff'], [/assa[ií]|atacad/i, T.laranja, '#e07a1c', '#ffffff'], [/leroy/i, T.verde, '#4f9a2c', '#ffffff'], [/casa ?& ?v[ií]deo/i, T.azul, '#1f4fa0', '#ffffff'], [/lojas americanas/i, T.vermelho, '#c21a1f', '#ffffff'], [/kalunga/i, T.azul, '#1d4f91', '#ffffff'],
  [/correios/i, T.amarelo, '#e8b01c', '#1d3f73'], [/petz|cobasi|pet\b/i, T.azul, '#2a63b0', '#ffffff'], [/toyota|honda|nissan|kia/i, T.gelo, '#eceae4', '#b8202a'], [/volks|ford|hyundai|bmw|chevrolet|fiat|peugeot|renault|citro/i, T.chumbo, '#26292c', '#ffffff'],
  [/cultura inglesa/i, T.vermelho, '#a3171f', '#ffffff'], [/ccaa/i, T.vermelho, '#c21a1f', '#ffffff'], [/cna|wizard|yes|brasas|ibeu/i, T.azul, '#1d4f91', '#ffffff'], [/kumon/i, T.verdeAgua, '#5aa8c4', '#ffffff'], [/smart ?fit/i, T.amarelo, '#f0c020', '#1b1d1f'],
];
const SEM_REDE = [['#b8202a', '#ffffff'], ['#1d4f91', '#ffffff'], ['#f3f2ee', '#26282a'], ['#1f7a3f', '#ffffff'], ['#26282a', '#f3f2ee'], ['#e8b01c', '#1b1d1f'], ['#f3f2ee', '#b8202a'], ['#5a2d6b', '#ffffff'], ['#dd6a1f', '#ffffff'], ['#f3f2ee', '#1d4f91']];
const LARGURA_DA_LETRA = 0.6; // m

/** O letreiro de uma loja do mapa: na cor da rede dela, ou numa cor que é sempre a mesma pro mesmo nome. */
export function fazerPlacaDeLoja(nome) {
  const rede = acharRede(nome);
  const [fundo, letra] = rede ? [rede.fundo, rede.letra] : SEM_REDE[numerar(nome) % SEM_REDE.length];
  return { texto: nome.toUpperCase(), alto: 1, largo: Math.max(4, Math.min(13, 2 + nome.length * LARGURA_DA_LETRA)), fundo, letra, pontos: 48 };
}

/** A rede de quem mora no prédio: pelo nome dele ou, se for de uma loja só, pelo dela. */
export function acharRede(nome = '') {
  const achada = REDES.find(([jeito]) => jeito.test(nome));
  return achada ? { faixa: achada[1], fundo: achada[2], letra: achada[3] } : null;
}

export function numerar(texto) {
  return [...texto].reduce((soma, letra) => (soma * 31 + letra.charCodeAt(0)) % 99991, 7);
}
