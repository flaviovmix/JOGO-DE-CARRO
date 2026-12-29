import { TINTAS as T } from './tintas.js';

/**
 * Como é cada prédio da frente da avenida, pelo número dele no mapa. A forma vem do contorno do OpenStreetMap; a altura, as cores e
 * o jeito da fachada foram olhados no Street View. Nome escrito em letra nossa, nenhum logotipo.
 * Letreiro: { texto, y (m), alto (m), largo (m), fundo, letra }; sem fundo, são letras soltas na parede.
 */

const letras = (texto, y, alto, largo, letra = '#2b2d30') => ({ texto, y, alto, largo, letra });
const placa = (texto, y, alto, largo, fundo, letra = '#ffffff') => ({ texto, y, alto, largo, fundo, letra });

/** Loja de rua de dois andares: vitrine embaixo, faixa colorida, janela em cima. */
function loja({ parede = T.branco, faixa = T.chumbo, texto = '', fundo = '#33373b', letra = '#ffffff', altura = 8.4, ...resto }) {
  return {
    altura, parede, terreo: { altura: 3.4, coluna: parede, modulo: 5.5, soNaFrente: true }, faixaColorida: { y: 3.7, alto: 1.3, tinta: faixa },
    andares: altura > 7 ? { tipo: 'faixa', de: 4.9, cada: 3.3, vidro: T.vidroEscuro, alto: 1.4 } : null, letreiros: texto ? [placa(texto, 4.35, 1.05, Math.min(16, 2 + texto.length * 0.62), fundo, letra)] : [], ...resto,
  };
}

/** Concessionária: caixa de vidro com testeira escura. */
function concessionaria({ testeira = T.chumbo, texto = '', letra = '#ffffff', fundo = '#26292c', altura = 7.5, ...resto }) {
  return {
    altura, parede: T.gelo, terreo: { altura: 5.0, coluna: T.metalEscuro, modulo: 4.2, larguraDaColuna: 0.25, salto: 0.18 }, faixaColorida: { y: 5.2, alto: altura - 5.0, tinta: testeira, emTodas: true },
    letreiros: texto ? [placa(texto, 5.2 + (altura - 5) / 2, 1.2, Math.min(15, 2 + texto.length * 0.7), fundo, letra)] : [], ...resto,
  };
}

/** Prédio de escritório clássico da Barra: base de pedra, vãos altos de vidro verde e cornija. */
function classico(andares, resto = {}) {
  const altura = 5.2 + andares * 3.7 + 1.2;
  return {
    altura, parede: T.creme, terreo: { altura: 4.2, vidro: T.vidroVerde, coluna: T.pedraClara, modulo: 5.4, larguraDaColuna: 1.1, salto: 0.5 },
    andares: { tipo: 'classico', de: 5.2, cada: 3.7, ate: altura - 1 }, cornija: { alto: 0.9, sai: 0.8, tinta: T.pedraClara }, marquise: { y: 4.5, alto: 0.5, sai: 0.7, tinta: T.pedraClara, emTodas: true }, ...resto,
  };
}

/** Centro comercial de dois andares com a saia de telha, do jeito dos anos 80. */
function centroDeTelha(resto = {}) {
  return {
    altura: 8.6, parede: T.branco, terreo: { altura: 3.1, coluna: T.branco, modulo: 5.2 }, andares: { tipo: 'faixa', de: 4.4, cada: 4, vidro: T.vidroEscuro, alto: 1.7 },
    saias: [{ y: 3.6, sobe: 1.0, sai: 1.8 }, { y: 7.8, sobe: 1.0, sai: 1.4 }], platibanda: 0.4, ...resto,
  };
}

const bloco = (numero) => ({
  altura: 17.6, parede: T.bege, terreo: { altura: 7.2, vidro: T.vidroEscuro, coluna: T.pedraClara, modulo: 6.4, larguraDaColuna: 1.0, salto: 0.7 },
  andares: { tipo: 'faixa', de: 8.0, cada: 3.1, vidro: T.vidroVerde, alto: 1.8, peitoril: T.bege, margem: 0.6 }, marquise: { y: 7.3, alto: 0.6, sai: 0.9, tinta: T.creme, emTodas: true },
  cobertura: { recuo: 3.2, altura: 3.4, vidro: T.vidroVerde, tinta: T.creme }, letreiros: [letras(`BLOCO ${numero}`, 6.4, 0.9, 5)],
});

export const RECEITAS = {
  // --- Info Barra, km 15,3 a 15,5 (norte)
  'w285538300': centroDeTelha({ altura: 9.4, parede: T.gelo, saias: [{ y: 3.5, sobe: 0.9, sai: 2.0, tinta: T.telhaEscura }, { y: 8.2, sobe: 1.2, sai: 1.0, tinta: T.telhaEscura }], letreiros: [placa('INFO BARRA', 6.9, 1.5, 11, '#1d3f73')] }),
  'w538796912': {
    altura: 11.5, parede: T.marrom, terreo: { altura: 3.0, coluna: T.branco, modulo: 5 }, faixaColorida: { y: 9.6, alto: 2.3, tinta: T.amarelo, emTodas: true }, marquise: { y: 3.2, alto: 2.0, sai: 0.5, tinta: T.laranja },
    letreiros: [placa('GAMES E NOTEBOOKS', 10.7, 1.5, 15, '#1a1a1a', '#f1b01c'), placa('TUDO DE TECNOLOGIA NUM LUGAR SÓ', 4.2, 1.5, 15, '#d9641f'), placa('PROMOINFO BARRA', 7.2, 2.0, 14, '#f4f2ec', '#c8281e')],
  },
  'w285538314': centroDeTelha({ altura: 9.4, parede: T.gelo, saias: [{ y: 3.5, sobe: 0.9, sai: 2.0, tinta: T.telhaEscura }, { y: 8.2, sobe: 1.2, sai: 1.0, tinta: T.telhaEscura }], letreiros: [placa('INFORMÁTICA  ·  CELULAR  ·  GAMES', 6.9, 1.2, 14, '#8c2a1e')] }),
  // --- km 15,6 a 15,9 (sul): o hospital, a lanchonete e o posto
  'w1452826992': loja({ parede: T.cinzaClaro, faixa: T.azul, altura: 9.6 }), 'w1452826993': loja({ parede: T.branco, altura: 9.6, texto: '' }),
  'r19870896-0': {
    altura: 17.5, parede: T.branquinho, terreo: { altura: 4, vidro: T.vidroClaro, coluna: T.gelo, modulo: 6 }, andares: { tipo: 'faixa', de: 5, cada: 3.8, vidro: T.vidroClaro, alto: 2.0, peitoril: T.gelo }, marquise: { y: 4.2, alto: 0.5, sai: 3.2, tinta: T.verdeAgua },
    letreiros: [letras('HOSPITAL', 15.6, 1.4, 9, '#1f6f63')],
  },
  'w1452865907': { altura: 6.4, parede: T.chumbo, terreo: { altura: 3.2, coluna: T.preto, modulo: 4 }, faixaColorida: { y: 4.4, alto: 2.4, tinta: T.vermelho, emTodas: true }, letreiros: [placa('LANCHES', 5.6, 1.4, 6.5, '#b8202a', '#f4c21f')] },
  'w430893903': { altura: 4, parede: T.branco, terreo: { altura: 3, modulo: 3.5 }, faixaColorida: { y: 3.1, alto: 0.9, tinta: T.verde, emTodas: true } },
  // --- km 16 a 16,4 (sul)
  'w430893900': classico(1, { altura: 11.4, parede: T.creme, letreiros: [letras('SAINT GERMAIN', 9.6, 1.3, 13, '#5a3a22')] }),
  'w430893922': loja({ parede: T.laranja, faixa: T.laranja, altura: 9.8, texto: 'GALERIA', fundo: '#8f3a12' }),
  'w430893888': { altura: 8.6, parede: T.laranja, terreo: { altura: 3.4, coluna: T.branco, modulo: 5 }, faixaColorida: { y: 4.4, alto: 3, tinta: T.verdeEscuro, emTodas: true }, letreiros: [placa('HORTIFRUTI', 5.9, 2.0, 13, '#264d36', '#ffffff')] },
  'w532819268': centroDeTelha({ altura: 9.2, telhado: 'laje', terreo: { altura: 3.2, coluna: T.branco, modulo: 4.8, vidro: T.vitrine }, saias: [{ y: 3.7, sobe: 1.4, sai: 2.6 }, { y: 8.6, sobe: 2.4, sai: 1.8 }], platibanda: 0, letreiros: [placa('PARK PLACE', 6.3, 1.1, 9, '#2c4a3a')] }),
  'w532819269': concessionaria({ testeira: T.chumbo, texto: 'AUTOMÓVEIS', altura: 8.2 }),
  // --- Bosque da Barra, km 16,2 (norte)
  'w540057904': { altura: 3.6, parede: T.gelo, telhado: 'telha', inclina: 0.5, letreiros: [letras('BOSQUE DA BARRA', 2.7, 0.8, 9, '#2d5a3a')], mural: true },
  // --- Alvorada e o centro de controle do BRT, km 16,6 a 17
  'w298863479': { altura: 15.5, parede: T.concreto, terreo: { altura: 4, coluna: T.concreto, modulo: 6 }, andares: { tipo: 'faixa', de: 4.8, cada: 3.6, vidro: T.vidroAzul, alto: 2, peitoril: T.gelo }, letreiros: [placa('CENTRO DE CONTROLE DO BRT', 13.9, 1.3, 17, '#1257b8')] },
  'w537042713': { altura: 7.5, parede: T.cinzaClaro, terreo: { altura: 3.4, coluna: T.cinza, modulo: 5 }, faixaColorida: { y: 5.9, alto: 1.6, tinta: T.azulEscuro, emTodas: true } },
  // --- Carrefour, km 17 a 17,25 (norte)
  'w128468785': {
    altura: 11.5, parede: T.branquinho, terreo: { altura: 4.4, vidro: T.vitrine, coluna: T.gelo, modulo: 7.5, soNaFrente: true }, faixaColorida: { y: 9.2, alto: 2.3, tinta: T.azul, emTodas: true }, marquise: { y: 5.0, alto: 0.7, sai: 5.5, tinta: T.metalBranco },
    letreiros: [placa('CARREFOUR', 8.2, 3.4, 26, '#f3f2ee', '#1d4f91'), { ...placa('DROGARIA  ·  PRAÇA DE ALIMENTAÇÃO  ·  PNEUS', 5.4, 0.6, 22, '#1d4f91'), salto: 5.6 }],
  },
  // --- Barra Plaza, km 17,1 a 17,2 (sul): branco com arcos e toldo de telha
  ...Object.fromEntries(['w1453183830', 'w1453183825', 'w1453183826', 'w1453183821', 'w1453183824', 'w1453183822', 'w1453183823'].map((id, i) => [id, centroDeTelha({
    altura: 11.6, parede: T.branquinho, andares: { tipo: 'janelas', de: 4.2, cada: 3.5, vidro: T.vidroEscuro, modulo: 3.8, larga: 2.4, alto: 1.7, moldura: T.branco }, saias: [{ y: 3.3, sobe: 0.9, sai: 2.0, tinta: T.telhaEscura }],
    cornija: { alto: 0.5, sai: 0.35, tinta: T.branco }, letreiros: i === 0 ? [placa('BARRA PLAZA', 10.2, 1.2, 10, '#ecebe6', '#7a3524')] : [], arco: i < 3,
  })])),
  // --- km 17,2 a 17,8 (sul): clínica, carros, imobiliária, posto
  'w1453183818': { altura: 14.4, parede: T.branquinho, terreo: { altura: 3.8, vidro: T.vidroClaro, coluna: T.gelo, modulo: 5 }, andares: { tipo: 'faixa', de: 4.4, cada: 3.3, vidro: T.vidroAzul, alto: 1.7, peitoril: T.gelo }, letreiros: [placa('CLÍNICA ORTOPÉDICA', 12.9, 1.2, 13, '#ecebe6', '#1d4f91')] },
  'w1444104652': concessionaria({ testeira: T.preto, texto: 'SEMINOVOS PREMIUM', altura: 7.8 }),
  'w1444098425': concessionaria({ testeira: T.azulEscuro, texto: 'VEÍCULOS', altura: 7 }),
  'w339423182': { altura: 14.8, parede: T.branquinho, terreo: { altura: 4, vidro: T.vitrine, coluna: T.gelo, modulo: 6 }, andares: { tipo: 'pele', de: 4.4, cada: 3.4, vidro: T.vidroAzul, laje: T.branquinho }, letreiros: [placa('PATRIMÓVEL', 13.5, 1.5, 12, '#ecebe6', '#c4321f')] },
  'w339423183': { altura: 4.6, parede: T.branco, terreo: { altura: 3.1, modulo: 4 }, faixaColorida: { y: 3.3, alto: 1.2, tinta: T.vermelho, emTodas: true }, letreiros: [placa('CONVENIÊNCIA', 3.9, 0.8, 7, '#b8202a')] },
  'w1286275321': { altura: 12, parede: T.branquinho, terreo: { altura: 3.8, vidro: T.vidroClaro, coluna: T.gelo, modulo: 5 }, andares: { tipo: 'faixa', de: 4.4, cada: 3.3, vidro: T.vidroVerde, alto: 1.7 }, letreiros: [placa('DIAGNÓSTICO POR IMAGEM', 10.7, 1.1, 14, '#ecebe6', '#2a6a64')] },
  'w576017179': concessionaria({ testeira: T.chumbo, texto: 'AUTOMÓVEIS', altura: 9 }),
  'w576017180': concessionaria({ testeira: T.azulEscuro, texto: 'IMPORTADOS' }), 'w576017181': concessionaria({ testeira: T.azul, texto: 'MOTORS' }), 'w576017182': loja({ faixa: T.verde, texto: 'PET SHOP', fundo: '#1f7a3f' }),
  'w1286275328': loja({ parede: T.cinzaClaro, faixa: T.amarelo, texto: 'AUTO CENTER', fundo: '#e8b01c', letra: '#1b1d1f' }),
  'w1286275329': loja({ parede: T.branco, faixa: T.vermelho, texto: 'SANTANDER', fundo: '#b8202a' }), 'w1286275330': loja({ parede: T.branco, faixa: T.amarelo, texto: 'CORREIOS', fundo: '#e8b01c', letra: '#1d4f91' }),
  'w1286275331': loja({ parede: T.branco, faixa: T.vermelho, texto: 'DROGARIAS PACHECO', fundo: '#c0202a' }),
  // --- New York e BarraShopping entram pelas peças próprias; aqui, o que é parede comum deles
  'w33194845': {
    altura: 23, parede: T.cinza, terreo: { altura: 4.2, vidro: T.vidroEscuro, coluna: T.pedraCinza, modulo: 6 }, andares: { tipo: 'faixa', de: 5, cada: 3.5, vidro: T.vidroClaro, alto: 1.7, peitoril: T.chumbo, margem: 0.5 }, cornija: { alto: 0.8, sai: 0.3, tinta: T.chumbo },
    letreiros: [placa('CENTRO PROFISSIONAL', 21.6, 1.2, 14, '#4a4e52')],
  },
  'w427559813': { altura: 21.5, parede: T.cinzaClaro, terreo: { altura: 4.6, vidro: T.vidroEscuro, coluna: T.gelo, modulo: 7.5, larguraDaColuna: 0.9, salto: 0.6 }, andares: { tipo: 'pele', de: 5.2, cada: 3.9, vidro: T.vidroAzul }, cornija: { alto: 1.0, sai: 0.7, tinta: T.gelo }, marquise: { y: 4.6, alto: 0.6, sai: 1.2, tinta: T.gelo, emTodas: true }, letreiros: [placa('SEDE DE EMPRESAS', 19.6, 1.2, 14, '#cfccc2', '#2b2d30')] },
  // --- O 4200 (Centro Empresarial BarraShopping), km 18 a 18,2 (norte)
  ...Object.fromEntries([['w33195011', 'NEW YORK', 7], ['w33195009', 'RIO DE JANEIRO', 7], ['w33195000', 'SÃO PAULO', 7], ['w33195012', 'BUENOS AIRES', 7], ['w33194995', 'MIAMI', 7], ['w33195017', 'GENEVE', 7], ['w33195022', 'SANTIAGO', 8], ['w33195038', 'PARIS', 8], ['w33194981', 'MONTREAL', 6]]
    .map(([id, nome, andares]) => [id, classico(andares, { letreiros: [letras(nome, 4.75, 0.7, 2 + nome.length * 0.55, '#4b3a26')] })])),
  'w33194993': classico(4, { parede: T.branco, letreiros: [letras('UNIVERSIDADE', 18, 1.4, 14, '#17304f')] }),
  // --- km 18,1 a 18,7 (sul)
  'w1444124766': { altura: 12.6, parede: T.pessego, terreo: { altura: 3.6, coluna: T.pessegoClaro, modulo: 5 }, andares: { tipo: 'janelas', de: 4.4, cada: 3.7, moldura: T.pessegoClaro }, letreiros: [letras('ESPLANADA DA BARRA', 11, 1.1, 14, '#5a3a22')] },
  'r19876129-0': { altura: 12, parede: T.creme, terreo: { altura: 3.8, coluna: T.creme, modulo: 5.5 }, andares: { tipo: 'pele', de: 4.6, cada: 3.5, vidro: T.vidroVerde, laje: T.creme }, letreiros: [placa('CAIXA E SERVIÇOS', 10.6, 1.1, 11, '#1d4f91')] },
  'w313030243': { altura: 12, parede: T.creme, terreo: { altura: 3.8, coluna: T.creme, modulo: 5.5 }, andares: { tipo: 'pele', de: 4.6, cada: 3.5, vidro: T.vidroVerde, laje: T.creme } },
  'w316749629': { altura: 5.4, parede: T.branco, terreo: { altura: 3.2, modulo: 5 }, faixaColorida: { y: 3.5, alto: 1.6, tinta: T.verde, emTodas: true }, letreiros: [placa('LOJA DO POSTO', 4.3, 0.9, 8, '#1f7a3f', '#f2cf2a')] },
  'w1286275332': loja({ parede: T.branquinho, faixa: T.vermelho, altura: 8.2, texto: 'DROGARIAS VENANCIO', fundo: '#c0202a' }),
  'w1286275333': { altura: 9.5, parede: T.branco, terreo: { altura: 4, coluna: T.gelo, modulo: 6 }, faixaColorida: { y: 7, alto: 2, tinta: T.amarelo, emTodas: true }, letreiros: [placa('MAKRO', 8, 1.5, 9, '#e8b01c', '#a3171f')] },
  'w1453238804': concessionaria({ testeira: T.preto, texto: 'VADICO VEÍCULOS', altura: 6.4 }),
  'w1453238799': { altura: 13.5, parede: T.branquinho, terreo: { altura: 3.8, coluna: T.gelo, modulo: 4.5 }, andares: { tipo: 'faixa', de: 4.5, cada: 3.1, vidro: T.vidroEscuro, alto: 1.3, peitoril: T.vermelho }, cornija: { alto: 0.6, sai: 0.7, tinta: T.amarelo } },
  'w1453238800': { altura: 12.5, parede: T.gelo, terreo: { altura: 3.6, coluna: T.gelo, modulo: 6 }, andares: { tipo: 'faixa', de: 4.4, cada: 3.6, alto: 1.5 } },
  'w1453238803': loja({ faixa: T.azul, texto: 'CENTRO COMERCIAL', fundo: '#1d4f91', altura: 9.2 }), 'w1453238802': { altura: 11.8, parede: T.creme, andares: { tipo: 'janelas', de: 1, cada: 3.5, moldura: T.branco } },
  'w357343306': { altura: 12.4, parede: T.branquinho, terreo: { altura: 3.8, coluna: T.gelo, modulo: 5 }, andares: { tipo: 'pele', de: 4.4, cada: 3.7, vidro: T.vidroAzul, laje: T.branquinho }, letreiros: [placa('CURSO DE INGLÊS', 11.2, 1.1, 10, '#1d4f91')] },
  'w357343305': { altura: 12.4, parede: T.branquinho, terreo: { altura: 3.8, coluna: T.gelo, modulo: 5 }, andares: { tipo: 'pele', de: 4.4, cada: 3.7, vidro: T.vidroAzul, laje: T.branquinho }, letreiros: [placa('AGÊNCIA BANCÁRIA', 11.2, 1.1, 10, '#a3171f')] },
  'w357343304': { altura: 26, parede: T.gelo, terreo: { altura: 4.4, vidro: T.vidroEscuro, coluna: T.pedraCinza, modulo: 5 }, andares: { tipo: 'pele', de: 5, cada: 3.6, vidro: T.vidroAzul }, cornija: { alto: 1.2, sai: 0.5, tinta: T.gelo }, letreiros: [placa('BARRA BUSINESS CENTER', 24.6, 1.3, 16, '#cfccc2', '#17304f')] },
  // --- os clássicos beges, km 18,45 a 18,67 (norte)
  ...Object.fromEntries(['w993004491', 'w993004490', 'w982232324', 'w986661379', 'w993004489', 'w986661378', 'w993004492'].map((id, i) => [id, classico(i < 4 ? 5 : 6, { parede: i % 2 ? T.bege : T.creme })])),
  // --- km 18,7 a 18,9: banco redondo e os blocos de vidro (norte), Blocos 1 a 5 (sul)
  'w334242582': { altura: 13.5, parede: T.gelo, andares: { tipo: 'pele', de: 0.4, cada: 12.4, vidro: T.brise, ate: 13 }, cornija: { alto: 0.7, sai: 0.5, tinta: T.branquinho }, letreiros: [placa('BRADESCO', 11.6, 1.3, 9, '#a3171f')] },
  ...Object.fromEntries(['w334242584', 'w334242585', 'w334242586', 'w334242587', 'w334258983'].map((id, i) => [id, { altura: i < 2 ? 28 : 24, parede: T.gelo, terreo: { altura: 4.4, vidro: T.vidroEscuro, coluna: T.pedraCinza, modulo: 6 }, andares: { tipo: 'faixa', de: 5, cada: 3.7, vidro: T.vidroAzul, alto: 2.1, peitoril: T.gelo, margem: 0.4, sobe: 0.8 }, cornija: { alto: 0.8, sai: 1.0, tinta: T.branquinho } }])),
  ...Object.fromEntries([1, 2, 3, 4, 5].map((numero) => [`w${1286277507 + numero}`, bloco(numero)])),
  // --- Bayside, km 19 a 19,1 (norte): pêssego com toldos em arco
  ...Object.fromEntries([0, 1, 2, 3].map((i) => [`r19571749-${i}`, {
    altura: 9.4, parede: T.pessego, terreo: { altura: 3.2, coluna: T.pessegoClaro, modulo: 4.6, larguraDaColuna: 0.7 }, andares: { tipo: 'varandas', de: 4.6, cada: 4, laje: T.pessegoClaro, guarda: T.pessegoClaro, sai: 1.6 }, toldosEmArco: true,
    cornija: { alto: 0.5, sai: 0.5, tinta: T.pessegoClaro }, letreiros: i === 1 ? [placa('BAYSIDE SHOPPING', 10.6, 1.7, 13, '#f1ede4', '#26402f')] : [],
  }])),
  // --- Barra Garden, km 19,1 a 19,24 (sul)
  'w145177372': { altura: 10.5, parede: T.branquinho, terreo: { altura: 3.4, coluna: T.gelo, modulo: 7, soNaFrente: true }, andares: { tipo: 'janelas', de: 6.0, cada: 3.6, moldura: T.verdeAgua, modulo: 6, larga: 2.6 }, faixaColorida: { y: 9, alto: 1.2, tinta: T.verdeAgua, emTodas: true }, letreiros: [placa('BARRA GARDEN', 7.2, 1.6, 14, '#ecebe6', '#264d36')], muroNaFrente: true },
  'w321641557': { altura: 8.2, parede: T.pessegoClaro, terreo: { altura: 3.6, coluna: T.creme, modulo: 5 }, andares: { tipo: 'janelas', de: 4.2, cada: 3.4, moldura: T.creme } }, 'w321641554': { altura: 8.2, parede: T.pessegoClaro, terreo: { altura: 3.6, coluna: T.creme, modulo: 5 }, andares: { tipo: 'janelas', de: 4.2, cada: 3.4, moldura: T.creme } },
  'w430893887': { altura: 4.6, parede: T.branco, terreo: { altura: 2.9, modulo: 4 }, faixaColorida: { y: 3.3, alto: 0.9, tinta: T.azulEscuro, emTodas: true }, letreiros: [placa('GUARDA MUNICIPAL', 3.75, 0.7, 9, '#17304f')] },
};

const LARGURA_DA_LETRA = 0.6; //  m
const CORES_DE_PLACA = [['#b8202a', '#ffffff'], ['#1d4f91', '#ffffff'], ['#f3f2ee', '#26282a'], ['#1f7a3f', '#ffffff'], ['#26282a', '#f3f2ee'], ['#e8b01c', '#1b1d1f'], ['#f3f2ee', '#b8202a'], ['#5a2d6b', '#ffffff'], ['#dd6a1f', '#ffffff'], ['#f3f2ee', '#1d4f91']];

/** O letreiro de uma loja do mapa: o nome dela em letra nossa, numa cor que é sempre a mesma pro mesmo nome. */
export function fazerPlacaDeLoja(nome) {
  const [fundo, letra] = CORES_DE_PLACA[numerar(nome) % CORES_DE_PLACA.length];
  return { texto: nome.toUpperCase(), alto: 1, largo: Math.max(4, Math.min(13, 2 + nome.length * LARGURA_DA_LETRA)), fundo, letra, pontos: 48 };
}

function numerar(texto) {
  return [...texto].reduce((soma, letra) => (soma * 31 + letra.charCodeAt(0)) % 99991, 7);
}

const PAREDES = [T.branco, T.creme, T.gelo, T.bege, T.branquinho, T.cinzaClaro];
const FAIXAS = [T.azul, T.chumbo, T.verdeEscuro, T.terracota, T.azulEscuro, T.cinza];

/** Quem não tem receita própria sai do tamanho e do número dele: loja baixa, ou dois a três andares. */
export function acharReceita({ i: id, t: tipo, v: andares }, area) {
  if (RECEITAS[id]) return RECEITAS[id];
  const numero = numerar(id);
  const [parede, faixa] = [PAREDES[numero % PAREDES.length], FAIXAS[(numero >> 2) % FAIXAS.length]];
  const altura = Number(andares) > 0 ? Number(andares) * 3.4 + 1 : area < 160 ? 3.8 : area < 900 ? 7.6 + (numero % 3) * 0.8 : 10.5 + (numero % 4);
  if (tipo === 'hospital' || area > 900) return { altura, parede, terreo: { altura: 3.4, coluna: parede, modulo: 6 }, andares: { tipo: numero % 2 ? 'faixa' : 'janelas', de: 4.4, cada: 3.5, moldura: T.branco } };
  return { ...loja({ parede, faixa, altura }), letreiros: undefined };
}
