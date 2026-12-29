// Confere o traçado da web contra o do jogo original, ponto por ponto.
//   python -I -X utf8 qa/exporta-tracado-original.py <saida.json>
//   node qa/confere-tracado.mjs <saida.json>
import { readFileSync } from 'node:fs';
import { criarTracado } from '../src/pista/tracado.js';
import { PISTA_DE_TESTE } from '../src/pistas/pista-de-teste.js';

const original = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const tracado = criarTracado(PISTA_DE_TESTE);
// Unreal: x pra frente, y pra direita, z pra cima. Aqui: -z pra frente, x pra direita, y pra cima.
const longes = original.meio.map(([frente, direita, cima], i) => {
  const { x, y, z } = tracado.pontos[i];
  return Math.hypot(x - direita, y - cima, z + frente);
});
console.log(`pontos: ${tracado.pontos.length} aqui, ${original.meio.length} no original`);
console.log(`volta: ${tracado.comprimento.toFixed(1)} m aqui, ${original.volta.toFixed(1)} m no original`);
console.log(`maior distância entre os dois: ${(Math.max(...longes) * 100).toFixed(2)} cm`);
