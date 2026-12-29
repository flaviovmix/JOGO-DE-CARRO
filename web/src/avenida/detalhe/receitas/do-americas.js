import { TINTAS as T } from '../tintas.js';
import { concessionaria, letras, loja, placa } from './moldes.js';

/** Em volta do Américas Shopping, km 5,8 a 7,7. */
export const RECEITAS_DO_AMERICAS = {
  // --- lado do mar (sul), de oeste pra leste
  'w316376698': loja({ parede: T.chumbo, faixa: T.vermelho, altura: 9.4, texto: 'DROGARIAS PACHECO', fundo: '#c0202a' }),
  'w316376699': { altura: 9.6, parede: T.chumbo, terreo: { altura: 3.6, coluna: T.branco, modulo: 5 }, faixaColorida: { y: 3.7, alto: 2.4, tinta: T.vermelho }, andares: { tipo: 'janelas', de: 5.6, cada: 3.6, moldura: T.branco, larga: 2.6, modulo: 4.4 }, letreiros: [placa('CORREIOS', 4.9, 1.5, 8, '#e8b01c', '#1d3f73')] },
  'w316376708': {
    altura: 12, parede: T.bege, terreo: { altura: 3.6, coluna: T.gelo, modulo: 5.5 }, andares: { tipo: 'pele', de: 4.6, cada: 3.5, vidro: T.vidroAzul, laje: T.gelo, margem: 3.6 }, frontao: { tinta: T.vermelho, dentro: T.azulEscuro },
    letreiros: [placa('BLUE ATLANTIC CENTER', 4.1, 1.1, 14, '#17304f')],
  },
  'w316376707': { altura: 12.6, parede: T.azul, terreo: { altura: 3.6, coluna: T.azulEscuro, modulo: 5.5 }, andares: { tipo: 'classico', de: 4.4, cada: 3.8, vidro: T.vidroEscuro, pilastra: T.azul, modulo: 4.6 }, letreiros: [placa('BLUE PACIFIC CENTER', 4.1, 1.0, 13, '#1b1d1f')] },
  'w316376710': { altura: 14.6, parede: T.branquinho, terreo: { altura: 4.6, vidro: T.vitrine, coluna: T.gelo, modulo: 6 }, andares: { tipo: 'pele', de: 5.4, cada: 3.6, vidro: T.vidroEscuro, laje: T.branquinho }, letreiros: [letras('PLAZA CORPORATE', 13.6, 1.1, 13)] },
  'w316376711': { altura: 11.4, parede: T.branquinho, terreo: { altura: 3.6, coluna: T.gelo, modulo: 5 }, andares: { tipo: 'faixa', de: 4.4, cada: 3.4, vidro: T.vidroAzul, alto: 1.6, peitoril: T.azul }, letreiros: [placa('COLÉGIO PENSI', 10.2, 1.2, 11, '#1d4f91')] },
  'w316380385': { altura: 12.8, parede: T.gelo, terreo: { altura: 3.8, coluna: T.gelo, modulo: 5 }, andares: { tipo: 'pele', de: 4.6, cada: 3.6, vidro: T.vidroAzul, margem: 1 }, letreiros: [placa('ORTOPEDIA E FISIOTERAPIA', 11.8, 1.0, 14, '#e9e7e0', '#1d4f91')] },
  'w390077404': { altura: 12.2, parede: T.gelo, terreo: { altura: 3.8, vidro: T.vitrine, coluna: T.preto, modulo: 5 }, andares: { tipo: 'pele', de: 4.6, cada: 3.5, vidro: T.vidroVerde, margem: 0.8 }, letreiros: [placa('CRISTALUX', 4.3, 0.9, 7, '#1b1d1f')] },
  'w390077403': { altura: 12, parede: T.branco, terreo: { altura: 3.8, coluna: T.gelo, modulo: 5 }, andares: { tipo: 'pele', de: 4.6, cada: 3.5, vidro: T.vidroVerde, margem: 0.8 }, letreiros: [placa('DROGARIAS PACHECO', 4.3, 0.9, 9, '#c0202a')] },
  'w316380390': {
    altura: 9.4, parede: T.vidroVerde, terreo: { altura: 4, vidro: T.vitrine, coluna: T.metalVerde, modulo: 5.5, larguraDaColuna: 0.3 }, faixaColorida: { y: 7.8, alto: 1.4, tinta: T.verdeEscuro, emTodas: true }, marquise: { y: 4.2, alto: 0.7, sai: 4.5, tinta: T.terracota },
    letreiros: [placa('SUPERMERCADO ZONA SUL', 8.5, 1.1, 15, '#264d36')],
  },
  'w483334093': { altura: 8.4, parede: T.marrom, terreo: { altura: 3.8, coluna: T.marrom, modulo: 5 }, faixaColorida: { y: 4.2, alto: 3.6, tinta: T.verdeEscuro }, letreiros: [placa('HORTIFRUTI', 6, 2, 12, '#264d36')] },
  'w479551206': { altura: 8.2, parede: T.marrom, terreo: { altura: 3.6, coluna: T.tijolo, modulo: 6 }, faixaColorida: { y: 3.8, alto: 1.2, tinta: T.preto }, telhado: 'telha', letreiros: [placa('OFICINA DO CHOPP', 4.4, 1.0, 11, '#1b1d1f', '#f1b01c'), placa('OFICINA DO PÃO', 6.4, 0.9, 9, '#6b4a35', '#f3e6cf')] },
  'w324366793': { altura: 7.4, parede: T.marrom, terreo: { altura: 3.4, coluna: T.metalEscuro, modulo: 3.6 }, faixaColorida: { y: 5.8, alto: 1.4, tinta: T.vermelho, emTodas: true }, letreiros: [placa("McDONALD'S", 4.8, 1.3, 8, '#b8202a', '#f4c21f')] },
  // --- lado do morro (norte)
  'w260792727': { altura: 9.6, parede: T.branquinho, terreo: { altura: 4.2, coluna: T.gelo, modulo: 7, soNaFrente: true }, faixaColorida: { y: 6.4, alto: 3, tinta: T.verde, emTodas: true }, marquise: { y: 4.6, alto: 0.6, sai: 4, tinta: T.metalBranco }, letreiros: [placa('PREZUNIC', 7.9, 2.2, 13, '#2b8a3e')] },
  'w480815488': { altura: 8.8, parede: T.gelo, terreo: { altura: 4.4, vidro: T.vidroAzul, coluna: T.branquinho, modulo: 5 }, andares: { tipo: 'janelas', de: 4.8, cada: 3.6, modulo: 5, larga: 3.4, alto: 1.6 }, letreiros: [letras('ESPAÇO EVEN', 8.0, 0.9, 8)] },
  'w484243272': { altura: 9, parede: T.branquinho, terreo: { altura: 5, vidro: T.vidroClaro, coluna: T.gelo, modulo: 4.5 }, letreiros: [placa('JOÃO FORTES', 7, 1.2, 9, '#17304f')] },
  'w316324472': { altura: 12, parede: T.cinzaClaro, terreo: { altura: 4, modulo: 6 }, andares: { tipo: 'faixa', de: 4.6, cada: 3.5, vidro: T.vidroEscuro, alto: 1.5 } },
  'w260792740': { altura: 11.4, parede: T.branquinho, terreo: { altura: 3.8, vidro: T.vitrine, coluna: T.gelo, modulo: 7 }, andares: { tipo: 'faixa', de: 5, cada: 3.6, vidro: T.vidroEscuro, alto: 1.4, margem: 3 }, cornija: { alto: 0.6, sai: 0.4, tinta: T.cinza }, letreiros: [placa('TIME CENTER', 9.8, 1.6, 9, '#3b4044', '#e8ecee')] },
  'w45801509': concessionaria({ testeira: T.azulEscuro, texto: 'RECREIO VEÍCULOS', altura: 8.4, fundo: '#17304f' }),
  'w510034695': { altura: 7.5, parede: T.chapaBranca, faixaColorida: { y: 6.2, alto: 1.2, tinta: T.azulEscuro, emTodas: true } },
  'w325318935': { altura: 7.2, parede: T.gelo, terreo: { altura: 4.4, vidro: T.vidroAzul, coluna: T.metalClaro, modulo: 4 }, faixaColorida: { y: 5, alto: 2, tinta: T.chumbo, emTodas: true }, letreiros: [placa('SEMINOVOS', 6, 1.2, 8, '#26292c')] },
  'w483329485': { altura: 9.8, parede: T.pessegoClaro, terreo: { altura: 3.8, vidro: T.vitrine, coluna: T.azul, modulo: 6 }, faixaColorida: { y: 4, alto: 1.7, tinta: T.azul, emTodas: true }, letreiros: [placa('PRÁ OBRA', 4.85, 1.5, 9, '#1d4f91')] },
  'falta-6815': { altura: 7.8, parede: T.azul, terreo: { altura: 5, vidro: T.vitrine, coluna: T.branquinho, modulo: 4.8, larguraDaColuna: 0.4 }, faixaColorida: { y: 5.4, alto: 2, tinta: T.branquinho }, letreiros: [placa('AMERICAN PET', 6.4, 1.6, 12, '#f3f2ee', '#b8202a')] },
  'w483329486': { altura: 7.4, parede: T.branquinho, terreo: { altura: 3.4, vidro: T.vitrine, coluna: T.branquinho, modulo: 6, larguraDaColuna: 1 }, faixaColorida: { y: 3.6, alto: 0.5, tinta: T.azul }, letreiros: [placa('DROGARIA VENANCIO', 5.6, 2, 15, '#f3f2ee', '#c0202a')] },
};
