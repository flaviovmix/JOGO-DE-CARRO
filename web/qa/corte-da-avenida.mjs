// Escreve o corte atravessado da avenida em alguns pontos, sem abrir navegador.
//   node qa/corte-da-avenida.mjs [km,km,...]
import { readFileSync } from 'node:fs';
import { criarCorte } from '../src/avenida/corte.js';

const pasta = new URL('../dados/avenida/', import.meta.url);
const avenida = JSON.parse(readFileSync(new URL('avenida.json', pasta), 'utf8'));
const bytes = readFileSync(new URL('percurso.bin', pasta));
const percurso = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
const TIPOS = { float32: Float32Array, int16: Int16Array, uint8: Uint8Array };
const lerTabela = (nome) => {
  const { comeco, quantos, tipo } = avenida.tabelas[nome];
  return new TIPOS[tipo](percurso, comeco, quantos);
};
const planicie = JSON.parse(readFileSync(new URL('detalhe.json', pasta), 'utf8'));
const partes = { lerChao: () => null }; // sem navegador ninguém lê o tipo de chão fora da pista: ali a roda sente grama
const corte = criarCorte({ avenida, planicie, partes, lerTabela }, { lerAltura: () => 0 });

for (const km of (process.argv[2] ?? '16,16.5,17,17.3,17.5,18,18.5').split(',').map(Number)) {
  const s = km * 1000;
  console.log(`\nkm ${km}  altura ${corte.regua.amostrar(s).y.toFixed(1)}  ponte ${corte.lerPonte(s).toFixed(2)}`);
  corte.tiras.forEach((tira) => {
    const { esquerda, direita, altoNaEsquerda, isCortada } = corte.medirTira(tira, s);
    if (direita - esquerda < 0.05) return;
    console.log(`  ${tira.nome.padEnd(26)} de ${esquerda.toFixed(1).padStart(6)} a ${direita.toFixed(1).padStart(6)}  (${(direita - esquerda).toFixed(1)} m)  alto ${altoNaEsquerda.toFixed(2)}${isCortada ? '  cortada' : ''}`);
  });
}
