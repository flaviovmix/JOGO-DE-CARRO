import { TINTAS as T } from '../tintas.js';
import { centroDeTelha, concessionaria, letras, loja, placa } from './moldes.js';

/** Torre de vidro escuro com as lajes marcadas e uma tira branca em pé (Barra Bonita, km 4,1). */
const torreDeVidro = (nome) => ({
  altura: 42, parede: T.gelo, terreo: { altura: 4.6, vidro: T.vitrine, coluna: T.branquinho, modulo: 7 }, andares: { tipo: 'pele', de: 5.4, cada: 3.05, vidro: T.vidroAzul, laje: T.chumbo, margem: 2.4 }, listras: { tinta: T.branquinho, quantas: 1, parte: 0.09, de: 5, ate: 43 },
  letreiros: nome ? [placa(nome, 4.9, 0.9, 12, '#26292c')] : [],
});

/** Do começo do Recreio ao km 5,8. */
const RECREIO = {
  'w476976589': concessionaria({ testeira: T.gelo, texto: 'KIA', altura: 9, fundo: '#eceae4', letra: '#a3171f' }),
  'w316317811': concessionaria({ testeira: T.chumbo, texto: 'CHEVROLET', altura: 9 }),
  'w263439745': { altura: 14.4, parede: T.cinzaClaro, terreo: { altura: 3.6, vidro: T.vidroVerde, coluna: T.gelo, modulo: 5 }, andares: { tipo: 'faixa', de: 4, cada: 3.4, vidro: T.vidroVerde, alto: 1.9, peitoril: T.gelo }, letreiros: [letras('EVERGLADES', 13.4, 1.0, 9)] },
  'r5611080-0': { altura: 29, parede: T.gelo, terreo: { altura: 4.4, vidro: T.vidroEscuro, coluna: T.cinza, modulo: 7 }, andares: { tipo: 'pele', de: 5, cada: 3.35, vidro: T.vidroClaro, margem: 0.6 }, listras: { tinta: T.cinzaClaro, quantas: 3, parte: 0.12, de: 4.4, ate: 29.6 }, letreiros: [letras('ONE OFFICES', 27.6, 1.2, 9)] },
  'w450790504': torreDeVidro('BARRA BONITA'), 'w450790505': torreDeVidro(''),
  'w390816251': { altura: 10, parede: T.branquinho, terreo: { altura: 4.2, coluna: T.gelo, modulo: 7, soNaFrente: true }, faixaColorida: { y: 6.4, alto: 3, tinta: T.vermelho, emTodas: true }, marquise: { y: 4.6, alto: 0.6, sai: 3.4, tinta: T.metalBranco }, letreiros: [placa('SUPERMERCADO VIANENSE', 7.9, 1.6, 15, '#b8202a')] },
  'w1418427733': { altura: 13.5, parede: T.branquinho, terreo: { altura: 4.8, vidro: T.vitrine, coluna: T.gelo, modulo: 9, larguraDaColuna: 1.2, soNaFrente: true }, faixaColorida: { y: 9.6, alto: 3.2, tinta: T.azul, emTodas: true }, marquise: { y: 5.2, alto: 0.7, sai: 4, tinta: T.metalBranco }, letreiros: [letras('GUANABARA', 11.2, 2.4, 19, '#f4d020'), placa('SUPERMERCADOS', 7.4, 1.2, 12, '#ecebe6', '#c8281e')] },
};

/** Do km 7,7 ao 15,1. */
const MEIO = {
  'w1361303566': { altura: 11, parede: T.chapaBranca, terreo: { altura: 4.4, coluna: T.gelo, modulo: 8, soNaFrente: true }, faixaColorida: { y: 7, alto: 3.4, tinta: T.laranja, emTodas: true }, letreiros: [placa('MEGA BOX', 8.7, 2.2, 12, '#dd6a1f')] },
  'r5638336-0': { altura: 15, parede: T.cinzaClaro, terreo: { altura: 3.8, vidro: T.vitrine, coluna: T.gelo, modulo: 6 }, andares: { tipo: 'faixa', de: 5, cada: 3.4, vidro: T.vidroVerde, alto: 2, margem: 0.5 }, letreiros: [letras('13.685', 4.5, 0.8, 4)] },
  'w427919901': { altura: 13.5, parede: T.pessegoClaro, terreo: { altura: 3.8, coluna: T.creme, modulo: 6 }, andares: { tipo: 'janelas', de: 4.6, cada: 4, moldura: T.branco }, letreiros: [placa('BARRA WORLD', 11.8, 1.6, 12, '#1d4f91')] },
  'w237271012': { altura: 10.4, parede: T.cinza, terreo: { altura: 4.2, coluna: T.cinzaClaro, modulo: 7, soNaFrente: true }, faixaColorida: { y: 4.4, alto: 1.4, tinta: T.verde }, letreiros: [placa('PREZUNIC', 7.8, 2, 12, '#2b8a3e')] },
  'w426923809': { altura: 27, parede: T.creme, terreo: { altura: 4, vidro: T.vidroEscuro, coluna: T.branquinho, modulo: 6 }, andares: { tipo: 'janelas', de: 4.6, cada: 3.1, vidro: T.vidroEscuro, modulo: 3.6, larga: 1.8, alto: 1.5 }, letreiros: [letras('HOTEL ENCORE', 25.4, 1.4, 11, '#5a2d6b')] },
  'w1286266664': { altura: 9.4, parede: T.creme, terreo: { altura: 3.4, vidro: T.vidroEscuro, coluna: T.creme, modulo: 6 }, telhado: 'telha', inclina: 0.4 },
  'w438803993': centroDeTelha({ altura: 8.8, parede: T.tijolo }), 'w438803994': centroDeTelha({ altura: 9.4, parede: T.tijolo }), 'w631920151': { altura: 9.6, parede: T.tijolo, terreo: { altura: 3.6, coluna: T.marrom, modulo: 6 }, saias: [{ y: 4, sobe: 1.6, sai: 2.4, tinta: T.chapaVerde }], andares: { tipo: 'faixa', de: 5.2, cada: 4, vidro: T.vidroEscuro, alto: 1.4 }, letreiros: [placa('SHOPPING LAS PALMAS', 7.4, 1.1, 13, '#264d36')] },
  'w60860736': { altura: 50, parede: T.tijolo, terreo: { altura: 4.4, vidro: T.vidroEscuro, coluna: T.tijolo, modulo: 6 }, andares: { tipo: 'janelas', de: 5, cada: 3.1, vidro: T.vidroEscuro, modulo: 4, larga: 1.2, alto: 1.2 }, listras: { tinta: T.vidroVerde, quantas: 2, parte: 0.62, de: 4.8, ate: 48.6 }, letreiros: [placa('BARRA TOWER', 4.7, 0.8, 8, '#17304f')] },
  'w60860738': centroDeTelha({ altura: 8.6, parede: T.tijolo, saias: [{ y: 3.6, sobe: 1.2, sai: 2.4, tinta: T.chapaVerde }], letreiros: [placa('MUNDO NOVO', 6.2, 1.1, 9, '#264d36')] }),
  ...Object.fromEntries(['w265098279', 'w60860745'].map((id) => [id, { altura: 49, parede: T.creme, terreo: { altura: 4.6, vidro: T.vidroEscuro, coluna: T.creme, modulo: 6 }, andares: { tipo: 'janelas', de: 5.4, cada: 3, vidro: T.vidroEscuro, modulo: 3.4, larga: 1.3, alto: 1.3 }, listras: { tinta: T.terracota, quantas: 2, parte: 0.4, de: 5, ate: 46 }, marquise: { y: 5, alto: 0.7, sai: 6, tinta: T.creme }, letreiros: [letras('HOTEL MELIÁ', 47.6, 1.8, 11, '#7a2230')], arco: true }])),
  'w214358832': { altura: 11, parede: T.bege, terreo: { altura: 3.4, vidro: T.vitrine, coluna: T.gelo, modulo: 6 }, faixaColorida: { y: 3.6, alto: 0.9, tinta: T.preto, emTodas: true }, andares: { tipo: 'faixa', de: 4.4, cada: 3.3, vidro: T.vidroEscuro, alto: 1.3, peitoril: T.bege }, letreiros: [letras('COLÉGIO BAHIENSE', 10.2, 1.0, 13, '#1d3f73')] },
};

/** Os blocos do Downtown: rua de loja a céu aberto, três andares em cor quente, saia de telha e sacada. */
const doDowntown = (parede, letreiros = []) => ({
  altura: 11.6, parede, terreo: { altura: 3.4, vidro: T.vitrine, coluna: T.pessegoClaro, modulo: 5 }, andares: { tipo: 'janelas', de: 4.4, cada: 3.5, vidro: T.vidroEscuro, moldura: T.branco, modulo: 4.2, larga: 2 },
  saias: [{ y: 3.7, sobe: 0.9, sai: 1.8 }, { y: 10.8, sobe: 0.9, sai: 1.1 }], platibanda: 0.4, letreiros,
});

/** Do km 19,4 ao 22,3. */
const JARDIM_OCEANICO = {
  'w383512979': concessionaria({ testeira: T.gelo, texto: 'BMW AUTOKRAFT', altura: 9.4, fundo: '#eceae4', letra: '#26282a' }), 'w383512980': concessionaria({ testeira: T.chumbo, texto: 'MITSUBISHI', altura: 8 }), 'w318264239': concessionaria({ testeira: T.azulEscuro, texto: 'CAOA', altura: 9.4 }),
  'w430893872': { altura: 11, parede: T.branquinho, terreo: { altura: 4.2, coluna: T.gelo, modulo: 7, soNaFrente: true }, faixaColorida: { y: 6.6, alto: 3.4, tinta: T.amarelo, emTodas: true }, letreiros: [placa('AMOEDO', 8.3, 2, 11, '#e8b01c', '#a3171f')] },
  'w330061551': { altura: 15.6, parede: T.pessego, terreo: { altura: 4, vidro: T.vidroEscuro, coluna: T.pedraClara, modulo: 6, larguraDaColuna: 1.2 }, andares: { tipo: 'faixa', de: 4.8, cada: 3.5, vidro: T.vidroEscuro, alto: 2.1, peitoril: T.pedraClara, margem: 2.4 }, listras: { tinta: T.terracota, quantas: 2, parte: 0.2, de: 4, ate: 16.8 }, arco: true, letreiros: [letras('COMITÊ OLÍMPICO DO BRASIL', 4.6, 0.8, 14, '#17304f')] },
  'w330062662': { altura: 14, parede: T.branquinho, terreo: { altura: 4, vidro: T.vidroVerde, coluna: T.gelo, modulo: 6 }, andares: { tipo: 'pele', de: 4.8, cada: 3.4, vidro: T.vidroVerde, laje: T.branquinho }, letreiros: [placa('UNIMED', 12.8, 1.4, 8, '#1f7a3f')] },
  'w304755722': { altura: 11, parede: T.creme, terreo: { altura: 3.6, coluna: T.creme, modulo: 5 }, andares: { tipo: 'pele', de: 4.4, cada: 3.2, vidro: T.vidroVerde, laje: T.creme }, letreiros: [placa('GOLDEN CENTER', 9.8, 1.1, 11, '#c9a13a', '#1b1d1f')] },
  'r113797-0': doDowntown(T.pessego, [placa('DOWNTOWN', 9.6, 1.4, 9, '#264d36')]),
  ...Object.fromEntries(['r113796-0', 'r113795-0', 'r113800-0', 'r113801-0', 'w33192488', 'w217234752', 'w33192494', 'r113792-0', 'r113802-0'].map((id, i) => [id, doDowntown([T.creme, T.pessegoClaro, T.areia, T.pessego][i % 4])])),
  'w1412398549': { altura: 8.4, parede: T.tijolo, terreo: { altura: 3.8, vidro: T.vidroEscuro, coluna: T.marrom, modulo: 5 }, telhado: 'telha', inclina: 0.5, letreiros: [placa('CHURRASCARIA MOCELLIN', 5.4, 1.3, 14, '#7a2230')] },
  'w217213767': { altura: 29, parede: T.branquinho, terreo: { altura: 4.4, vidro: T.vidroVerde, coluna: T.gelo, modulo: 6 }, andares: { tipo: 'pele', de: 5, cada: 3.4, vidro: T.vidroAzul, laje: T.branquinho }, letreiros: [placa('BARRA LIFE', 27.6, 1.5, 10, '#1f6f63')] },
  'w960622674': { altura: 18, parede: T.gelo, terreo: { altura: 4.4, vidro: T.vidroEscuro, coluna: T.gelo, modulo: 6 }, andares: { tipo: 'faixa', de: 5, cada: 3.6, vidro: T.vidroAzul, alto: 2, peitoril: T.azulEscuro }, letreiros: [letras('IBMEC', 16.8, 1.4, 6, '#17304f')] },
  'w430893890': loja({ parede: T.marrom, faixa: T.vermelho, altura: 7, texto: "McDONALD'S", fundo: '#b8202a', letra: '#f4c21f' }),
};

/** Do metrô à Joatinga, km 22,3 a 24. */
const FIM = {
  'w57727401': { altura: 17.6, parede: T.pessegoClaro, terreo: { altura: 4, vidro: T.vitrine, coluna: T.creme, modulo: 6 }, andares: { tipo: 'varandas', de: 4.8, cada: 3.2, laje: T.branquinho, guarda: T.vidroVerde, sai: 1.4 }, telhado: 'laje', letreiros: [placa('CONDADO DE CASCAIS', 4.4, 0.9, 12, '#264d36')] },
  'w147562247': { altura: 13.4, parede: T.branquinho, terreo: { altura: 3.8, vidro: T.vitrine, coluna: T.gelo, modulo: 6 }, andares: { tipo: 'pele', de: 4.6, cada: 4, vidro: T.vidroVerde, laje: T.branquinho }, letreiros: [letras('BARRA PRIVATE', 12.4, 1.1, 10)] },
  'w147494467': { altura: 12.6, parede: T.pessego, terreo: { altura: 4, vidro: T.vitrine, coluna: T.pessegoClaro, modulo: 6 }, andares: { tipo: 'faixa', de: 4.8, cada: 3.7, vidro: T.vidroVerde, alto: 2, peitoril: T.pessegoClaro }, cornija: { alto: 0.6, sai: 0.6, tinta: T.branquinho }, letreiros: [placa('BARRA POINT', 11.4, 1.3, 9, '#1d4f91')] },
  'w147494115': { altura: 12, parede: T.tijolo, terreo: { altura: 4, vidro: T.vitrine, coluna: T.creme, modulo: 5.5 }, andares: { tipo: 'faixa', de: 4.8, cada: 3.5, vidro: T.vidroEscuro, alto: 1.7, peitoril: T.creme }, letreiros: [placa('ESQUINA DA BARRA', 10.8, 1.1, 11, '#264d36')] },
  'w147495063': { altura: 10.8, parede: T.gelo, terreo: { altura: 4.4, vidro: T.vitrine, coluna: T.metalEscuro, modulo: 5 }, andares: { tipo: 'pele', de: 5, cada: 4.6, vidro: T.vidroEscuro, margem: 0.6 }, letreiros: [placa('SHOPPING MATRIZ', 4.8, 1, 10, '#1b1d1f')] },
  'w147494118': loja({ parede: T.tijolo, faixa: T.marrom, altura: 8.6, texto: 'FRONTERA', fundo: '#6b4a35', letra: '#f3e6cf' }),
  'w427221695': loja({ parede: T.branco, faixa: T.vermelho, altura: 9, texto: 'PARMÊ', fundo: '#b8202a' }),
  'falta-23490': { altura: 8.6, parede: T.chapaBranca, terreo: { altura: 5.4, vidro: T.vidroEscuro, coluna: T.metalClaro, modulo: 5, larguraDaColuna: 0.3 }, faixaColorida: { y: 6, alto: 2.4, tinta: T.gelo, emTodas: true }, letreiros: [letras('AB GOTLAND', 7.2, 1.2, 8, '#26282a')] },
  'falta-23665': { altura: 7.4, parede: T.creme, terreo: { altura: 3.6, vidro: T.vidroEscuro, coluna: T.marrom, modulo: 4.5 }, telhado: 'telha', inclina: 0.45, letreiros: [placa('BARRA GRILL', 5, 1.2, 8, '#6b2a1c')] },
  'falta-23960': { altura: 8.8, parede: T.preto, terreo: { altura: 4.6, vidro: T.vidroAzul, coluna: T.metalClaro, modulo: 4, larguraDaColuna: 0.3 }, andares: { tipo: 'pele', de: 5.6, cada: 3, vidro: T.vidroAzul, margem: 0.4 }, letreiros: [placa('MOTOS', 5.2, 1, 6, '#1b1d1f')] },
};

export const RECEITAS_DO_RESTO = { ...RECREIO, ...MEIO, ...JARDIM_OCEANICO, ...FIM };
