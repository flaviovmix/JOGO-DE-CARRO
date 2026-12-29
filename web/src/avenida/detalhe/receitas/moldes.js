import { TINTAS as T } from '../tintas.js';

/**
 * Os moldes de fachada que se repetem pela avenida. Uma receita diz a altura, as tintas e o jeito de cada parte (quem lê é o
 * fachadas.js). Letreiro: { texto, y (m), alto (m), largo (m), fundo, letra }; sem fundo, são letras soltas na parede.
 */

export const letras = (texto, y, alto, largo, letra = '#2b2d30') => ({ texto, y, alto, largo, letra });
export const placa = (texto, y, alto, largo, fundo, letra = '#ffffff') => ({ texto, y, alto, largo, fundo, letra });

/** Loja de rua de dois andares: vitrine embaixo, faixa colorida, janela em cima. */
export function loja({ parede = T.branco, faixa = T.chumbo, texto = '', fundo = '#33373b', letra = '#ffffff', altura = 8.4, ...resto }) {
  return {
    altura, parede, terreo: { altura: 3.4, coluna: parede, modulo: 5.5, soNaFrente: true }, faixaColorida: { y: 3.7, alto: 1.3, tinta: faixa },
    andares: altura > 7 ? { tipo: 'faixa', de: 4.9, cada: 3.3, vidro: T.vidroEscuro, alto: 1.4 } : null, letreiros: texto ? [placa(texto, 4.35, 1.05, Math.min(16, 2 + texto.length * 0.62), fundo, letra)] : [], ...resto,
  };
}

/** Concessionária: caixa de vidro com testeira escura. */
export function concessionaria({ testeira = T.chumbo, texto = '', letra = '#ffffff', fundo = '#26292c', altura = 7.5, ...resto }) {
  return {
    altura, parede: T.gelo, terreo: { altura: 5.0, coluna: T.metalEscuro, modulo: 4.2, larguraDaColuna: 0.25, salto: 0.18 }, faixaColorida: { y: 5.2, alto: altura - 5.0, tinta: testeira, emTodas: true },
    letreiros: texto ? [placa(texto, 5.2 + (altura - 5) / 2, 1.2, Math.min(15, 2 + texto.length * 0.7), fundo, letra)] : [], ...resto,
  };
}

/** Prédio de escritório clássico da Barra: base de pedra, vãos altos de vidro verde e cornija. */
export function classico(andares, resto = {}) {
  const altura = 5.2 + andares * 3.7 + 1.2;
  return {
    altura, parede: T.creme, terreo: { altura: 4.2, vidro: T.vidroVerde, coluna: T.pedraClara, modulo: 5.4, larguraDaColuna: 1.1, salto: 0.5 },
    andares: { tipo: 'classico', de: 5.2, cada: 3.7, ate: altura - 1 }, cornija: { alto: 0.9, sai: 0.8, tinta: T.pedraClara }, marquise: { y: 4.5, alto: 0.5, sai: 0.7, tinta: T.pedraClara, emTodas: true }, ...resto,
  };
}

/** Centro comercial de dois andares com a saia de telha, do jeito dos anos 80. */
export function centroDeTelha(resto = {}) {
  return {
    altura: 8.6, parede: T.branco, terreo: { altura: 3.1, coluna: T.branco, modulo: 5.2 }, andares: { tipo: 'faixa', de: 4.4, cada: 4, vidro: T.vidroEscuro, alto: 1.7 },
    saias: [{ y: 3.6, sobe: 1.0, sai: 1.8 }, { y: 7.8, sobe: 1.0, sai: 1.4 }], platibanda: 0.4, ...resto,
  };
}

export const bloco = (numero) => ({
  altura: 17.6, parede: T.bege, terreo: { altura: 7.2, vidro: T.vidroEscuro, coluna: T.pedraClara, modulo: 6.4, larguraDaColuna: 1.0, salto: 0.7 },
  andares: { tipo: 'faixa', de: 8.0, cada: 3.1, vidro: T.vidroVerde, alto: 1.8, peitoril: T.bege, margem: 0.6 }, marquise: { y: 7.3, alto: 0.6, sai: 0.9, tinta: T.creme, emTodas: true },
  cobertura: { recuo: 3.2, altura: 3.4, vidro: T.vidroVerde, tinta: T.creme }, letreiros: [letras(`BLOCO ${numero}`, 6.4, 0.9, 5)],
});
