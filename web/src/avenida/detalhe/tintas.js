import { criarTinta } from './obra.js';

/** As cores e os acabamentos das construções, olhados no Street View e feitos por conta: nenhuma foto entra aqui. */
export const TINTAS = {
  branco: criarTinta('#dcd9d0'), branquinho: criarTinta('#ecebe6'), gelo: criarTinta('#cfccc2'), bege: criarTinta('#cdbfa4'), creme: criarTinta('#d9cdb2'), areia: criarTinta('#bfae8e'),
  pessego: criarTinta('#dfae88'), pessegoClaro: criarTinta('#ecd0b2'), cinza: criarTinta('#8f918f'), cinzaClaro: criarTinta('#b4b5b1'), chumbo: criarTinta('#4a4e52'), preto: criarTinta('#1b1d1f', { aspereza: 0.5 }),
  marrom: criarTinta('#6b4a35'), tijolo: criarTinta('#9c5038', { padrao: 'pastilha' }), terracota: criarTinta('#a5472f'), vermelho: criarTinta('#b8202a', { aspereza: 0.5 }), laranja: criarTinta('#dd6a1f', { aspereza: 0.55 }),
  amarelo: criarTinta('#e8b01c', { aspereza: 0.5 }), azul: criarTinta('#1d4f91', { aspereza: 0.5 }), azulEscuro: criarTinta('#17304f', { aspereza: 0.45 }), verde: criarTinta('#1f7a3f', { aspereza: 0.5 }),
  verdeEscuro: criarTinta('#264d36', { aspereza: 0.6 }), verdeAgua: criarTinta('#6fa08e'),
  pedraClara: criarTinta('#d5cbb8', { padrao: 'pastilha', aspereza: 0.6 }), pedraCinza: criarTinta('#a5a199', { padrao: 'pastilha', aspereza: 0.55 }), pedraPreta: criarTinta('#26282a', { aspereza: 0.25 }),
  concreto: criarTinta('#b3aea4', { padrao: 'concreto', aspereza: 0.92 }), concretoEscuro: criarTinta('#7d7971', { padrao: 'concreto', aspereza: 0.95 }),
  laje: criarTinta('#8f8b82', { aspereza: 0.95 }), lajeClara: criarTinta('#c3c1ba', { aspereza: 0.9 }),
  telha: criarTinta('#a5563a', { padrao: 'telha', aspereza: 0.9 }), telhaEscura: criarTinta('#7f4230', { padrao: 'telha', aspereza: 0.9 }),
  chapaBranca: criarTinta('#d9d8d1', { padrao: 'chapa', aspereza: 0.62, metal: 0.04 }), chapaCinza: criarTinta('#9aa0a3', { padrao: 'chapa', aspereza: 0.45, metal: 0.35 }), chapaVerde: criarTinta('#2f6b45', { padrao: 'chapa', aspereza: 0.6 }),
  metalClaro: criarTinta('#c4c8ca', { aspereza: 0.38, metal: 0.55 }), metalEscuro: criarTinta('#3b4044', { aspereza: 0.45, metal: 0.4 }), metalVerde: criarTinta('#1f5a3c', { aspereza: 0.5, metal: 0.15 }),
  metalBranco: criarTinta('#e4e6e5', { aspereza: 0.4, metal: 0.1 }),
  vidroEscuro: criarTinta('#1c2529', { padrao: 'vidro', aspereza: 0.1, metal: 0.25, acende: 0.9 }), vidroAzul: criarTinta('#1d4a68', { padrao: 'vidro', aspereza: 0.06, metal: 0.6, acende: 0.9 }),
  vidroVerde: criarTinta('#1f5552', { padrao: 'vidro', aspereza: 0.08, metal: 0.5, acende: 0.9 }), vidroClaro: criarTinta('#5c7f8c', { padrao: 'vidro', aspereza: 0.08, metal: 0.45, acende: 1 }),
  vitrine: criarTinta('#20282b', { padrao: 'vitrine', aspereza: 0.09, metal: 0.15, acende: 1 }), brise: criarTinta('#c9ccca', { padrao: 'brise', aspereza: 0.5, metal: 0.2 }),
  jardim: criarTinta('#3d6b2c', { padrao: 'folhagem', aspereza: 0.95 }), cercaViva: criarTinta('#35602a', { padrao: 'folhagem', aspereza: 0.95 }),
  luz: criarTinta('#f4f7ff', { padrao: 'luz', acende: 1.6 }), luzAmarela: criarTinta('#ffd9a0', { padrao: 'luz', acende: 1.6 }), farolVermelho: criarTinta('#ff3020', { padrao: 'luz', acende: 2.2 }),
  bronzeVerde: criarTinta('#5f9c84', { aspereza: 0.7 }), bronzeClaro: criarTinta('#7fb39b', { aspereza: 0.7 }), agua: criarTinta('#14404d', { aspereza: 0.08 }),
};
