// O piloto de teste atravessa a avenida inteira, do túnel ao túnel, sem tela, e compara com a travessia do original.
//   node qa/travessia.mjs [aderência = 0.9]
import { readFileSync } from 'node:fs';
import { criarChaoDaAvenida } from '../src/avenida/chao-da-avenida.js';
import { criarCorte } from '../src/avenida/corte.js';
import { criarRegiao } from '../src/avenida/regiao.js';
import { avancarCarro, criarCarro } from '../src/direcao/fisica-do-carro.js';
import { criarPiloto } from '../src/direcao/piloto.js';

const pasta = new URL('../dados/avenida/', import.meta.url);
const avenida = JSON.parse(readFileSync(new URL('avenida.json', pasta), 'utf8'));
const lerBytes = (nome) => { const b = readFileSync(new URL(nome, pasta)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const percurso = lerBytes('percurso.bin');
const TIPOS = { float32: Float32Array, int16: Int16Array, uint8: Uint8Array };
const lerTabela = (nome) => new TIPOS[avenida.tabelas[nome].tipo](percurso, avenida.tabelas[nome].comeco, avenida.tabelas[nome].quantos);
const regiao = criarRegiao({ avenida, relevo: new Int16Array(lerBytes('relevo.bin')), cobertura: { colunas: 0, linhas: 0, tons: [] } });
/** Sem navegador não há como ler o mapa do chão do trecho: fora da pista a roda sente grama, e o piloto não sai dela. */
const chaoDoTrecho = { colunas: 0, linhas: 0, tons: [] };
const trecho = JSON.parse(readFileSync(new URL('trecho.json', pasta), 'utf8'));
const corte = criarCorte({ avenida, trecho, chaoDoTrecho, lerTabela }, regiao);
const chao = criarChaoDaAvenida(corte);

const DT = 1 / 240;
const chegada = avenida.chegada * avenida.passo;
const { x, z, rumo } = corte.regua.posicionar(avenida.largada * avenida.passo, 0);
const carro = criarCarro({ x, z, rumo }, chao);
const piloto = criarPiloto(corte.regua, { aderencia: Number(process.argv[2] ?? 0.9), chegada });
const resumo = { maxima: 0, longe: 0, ondeLonge: 0, noAr: 0, foraDoAsfalto: 0 };
let t = 0;
while (carro.lugar.s < chegada - 14 && t < 900) {
  avancarCarro(carro, piloto.dirigir(carro), chao, DT);
  t += DT;
  resumo.maxima = Math.max(resumo.maxima, carro.velocidade * 3.6);
  if (Math.abs(carro.lugar.d) > resumo.longe) Object.assign(resumo, { longe: Math.abs(carro.lugar.d), ondeLonge: carro.lugar.s });
  if (carro.isNoAr) resumo.noAr += DT;
  if (carro.chao !== 'asfalto') resumo.foraDoAsfalto += DT;
}
const andou = (carro.lugar.s - avenida.largada * avenida.passo) / 1000;
console.table({
  'chegou no Joá': { 'na web': carro.lugar.s >= chegada - 14 ? 'sim' : `não: parou no km ${(carro.lugar.s / 1000).toFixed(2)}`, 'no original': 'sim' },
  tempo: { 'na web': `${Math.floor(t / 60)}min${Math.round(t % 60)}s`, 'no original': '6min40s' },
  'velocidade média': { 'na web': `${((andou / t) * 3600).toFixed(0)} km/h`, 'no original': '223 km/h' },
  máxima: { 'na web': `${resumo.maxima.toFixed(0)} km/h`, 'no original': '248 km/h' },
  'fora do meio, no pior': { 'na web': `${resumo.longe.toFixed(1)} m, no km ${(resumo.ondeLonge / 1000).toFixed(1)}`, 'no original': '4,3 m' },
  'com roda no ar': { 'na web': `${resumo.noAr.toFixed(2)} s`, 'no original': '0 s' },
  'fora do asfalto': { 'na web': `${resumo.foraDoAsfalto.toFixed(2)} s`, 'no original': 'não medido' },
});
