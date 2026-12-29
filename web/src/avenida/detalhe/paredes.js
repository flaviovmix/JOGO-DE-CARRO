import { emMetros } from '../coisas-do-mapa.js';
import { fazerRetangulo } from './obra.js';

/** Teto em coluna e prédio suspenso não seguram carro: passa-se por baixo. */
const PASSA_POR_BAIXO = ['roof', 'carport'];
const SUSPENSOS = ['w165087587']; // a Cidade das Artes
const MURO_NA_FRENTE = 3.6; // m, como no casas.js
const PONTOS_POR_RISCO = 8; //       a grade vem com um ponto por painel: um risco a cada oito basta

/** O que o carro não atravessa numa parte da avenida: parede de prédio e grade ou muro da frente dos lugares. */
export function listarParedes({ pedacos }) {
  const paredes = [];
  Object.values(pedacos).forEach(({ predios = [], casas = [], grades = [] }) => {
    casas.forEach(([x, z, olha, frente, fundo]) => {
      const cantos = fazerRetangulo(x / 10, z / 10, frente / 10, fundo / 10 + MURO_NA_FRENTE * 2, (olha * Math.PI) / 180);
      cantos.forEach((a, k) => paredes.push(riscar(a, cantos[(k + 1) % 4])));
    });
    predios.filter(({ i, t }) => !PASSA_POR_BAIXO.includes(t) && !SUSPENSOS.includes(i)).forEach(({ c }) => {
      const cantos = emMetros(c);
      cantos.forEach((a, k) => paredes.push(riscar(a, cantos[(k + 1) % cantos.length])));
    });
    grades.forEach(({ p }) => {
      const pontos = emMetros(p);
      const passo = pontos.length > PONTOS_POR_RISCO * 2 ? PONTOS_POR_RISCO : 1;
      for (let k = 0; k < pontos.length - 1; k += passo) paredes.push(riscar(pontos[k], pontos[Math.min(pontos.length - 1, k + passo)]));
    });
  });
  return paredes;
}

function riscar(a, b) {
  return { ax: a.x, az: a.y, bx: b.x, bz: b.y };
}
