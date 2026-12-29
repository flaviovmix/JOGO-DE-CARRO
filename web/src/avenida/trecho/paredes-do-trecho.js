import { emMetros } from '../coisas-do-mapa.js';
import { listarBeirasDoViaduto } from './viadutos.js';

/** Teto em coluna e prédio suspenso não seguram carro: passa-se por baixo. */
const PASSA_POR_BAIXO = ['roof', 'carport'];
const SUSPENSOS = ['w165087587']; // a Cidade das Artes

/** O que o carro não atravessa no trecho: parede de prédio, grade da frente dos lugares e beira de viaduto. */
export function listarParedesDoTrecho(dados, corte) {
  const paredes = listarBeirasDoViaduto(dados, corte);
  Object.values(dados.trecho.pedacos).forEach(({ predios = [], grades = [] }) => {
    predios.filter(({ i, t }) => !PASSA_POR_BAIXO.includes(t) && !SUSPENSOS.includes(i)).forEach(({ c }) => {
      const cantos = emMetros(c);
      cantos.forEach((a, k) => paredes.push(riscar(a, cantos[(k + 1) % cantos.length])));
    });
    grades.forEach(({ p }) => { const pontos = emMetros(p); paredes.push(riscar(pontos[0], pontos.at(-1))); });
  });
  return paredes;
}

function riscar(a, b) {
  return { ax: a.x, az: a.y, bx: b.x, bz: b.y };
}
