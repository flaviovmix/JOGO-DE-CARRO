// Mede o carro sem tela, com as mesmas provas do jogo original (unreal/in-editor/mede-o-carro.py e piloto.py).
//   node qa/mede-a-direcao.mjs
import { criarTracado, diferencaDeAngulo } from '../src/pista/tracado.js';
import { criarRelevo } from '../src/pista/relevo.js';
import { criarChao } from '../src/pista/chao.js';
import { avancarCarro, criarCarro } from '../src/direcao/fisica-do-carro.js';
import { criarPiloto } from '../src/direcao/piloto.js';
import { GRAVIDADE } from '../src/direcao/numeros-do-carro.js';
import { PISTA_DE_TESTE } from '../src/pistas/pista-de-teste.js';

const DT = 1 / 240;
const NADA = { direcao: 0, acelera: 0, freia: 0, freioDeMao: 0, turbo: false };
const graus = (radianos) => (radianos * 180) / Math.PI;
const kmh = (carro) => carro.velocidade * 3.6;

const tracado = criarTracado(PISTA_DE_TESTE);
const chao = criarChao(PISTA_DE_TESTE, tracado, criarRelevo(PISTA_DE_TESTE, tracado));
const naLargada = () => criarCarro({ x: 0, z: -20, rumo: 0 }, chao);
const naArea = () => criarCarro({ x: -67, z: -300, rumo: 0 }, chao);
const passo = (carro, comandos) => avancarCarro(carro, { ...NADA, ...comandos }, chao, DT);
const resultados = [];
const anotar = (prova, aqui, original) => resultados.push({ prova, 'na web': aqui, 'no original': original });

medirFreada();
medirCurvaLenta();
medirCurvaRapida();
medirArrancada(false);
medirArrancada(true);
medirCarga();
darAVolta();
console.table(resultados);
derraparComFreioDeMao();
sairNaGrama();

function medirFreada() {
  const carro = naLargada();
  while (kmh(carro) < 100) passo(carro, { acelera: 1 });
  const comeco = carro.z;
  while (carro.velocidade > 0.5) passo(carro, { freia: 1 });
  anotar('freada de 100 km/h', `${Math.abs(carro.z - comeco).toFixed(1)} m`, '17,0 m');
}

function medirCurvaLenta() {
  const carro = naArea();
  const forcas = [];
  for (let t = 0; t < 8; t += DT) {
    passo(carro, { direcao: 1, acelera: kmh(carro) < 40 ? 1 : 0 });
    if (t > 3) forcas.push((carro.velocidade * Math.abs(carro.giro)) / GRAVIDADE);
  }
  anotar('curva a 40 km/h', `${media(forcas).toFixed(2)} g`, '1,8 g');
}

function medirCurvaRapida() {
  const carro = criarCarro({ x: -20, z: -155, rumo: 0 }, chao); // no asfalto da área, com espaço pra virar
  while (kmh(carro) < 120) passo(carro, { acelera: 1 });
  const rumoAntes = carro.rumo;
  const forcas = [];
  for (let t = 0; t < 2; t += DT) {
    passo(carro, { direcao: -1 });
    if (t > 0.5) forcas.push((carro.velocidade * Math.abs(carro.giro)) / GRAVIDADE);
  }
  anotar('curva a 120 km/h, 2 s', `vira ${Math.abs(graus(carro.rumo - rumoAntes)).toFixed(0)} graus`, '91 graus');
  anotar('  quanto segurou', `${media(forcas).toFixed(2)} g (saiu a ${kmh(carro).toFixed(0)})`, '2,3 g');
}

function medirArrancada(temTurbo) {
  const carro = naLargada();
  let [t, em100, em150, em200] = [0, null, null, null];
  while (carro.z > -620) {
    passo(carro, { acelera: 1, turbo: temTurbo && em150 !== null });
    t += DT;
    if (em100 === null && kmh(carro) >= 100) em100 = t;
    if (em150 === null && kmh(carro) >= 150) em150 = t;
    if (em200 === null && kmh(carro) >= 200) em200 = t;
  }
  const nome = temTurbo ? 'com turbo' : 'sem turbo';
  anotar(`150 a 200 km/h, ${nome}`, `${(em200 - em150).toFixed(1)} s`, temTurbo ? '1,2 s' : '4,8 s');
  anotar(`nos 600 m, ${nome}`, `${kmh(carro).toFixed(0)} km/h`, temTurbo ? '270 km/h' : '222 km/h');
  if (!temTurbo) anotar('0 a 100 km/h', `${em100.toFixed(1)} s`, 'não medido');
}

function medirCarga() {
  const carro = naLargada();
  let gasta = 0;
  while (carro.turbo.carga > 0) { passo(carro, { turbo: true }); gasta += DT; }
  let enche = 0;
  while (carro.turbo.carga < 1) { passo(carro, {}); enche += DT; }
  anotar('carga do turbo', `gasta em ${gasta.toFixed(1)} s, enche em ${enche.toFixed(1)} s`, '3 s e 10 s');
}

function darAVolta() {
  const carro = naLargada();
  const piloto = criarPiloto(tracado);
  let [t, andou, maxima, longe, voos, maisTorto] = [0, 0, 0, 0, 0, 0];
  let antes = carro.lugar.s;
  while (andou < tracado.comprimento && t < 240) {
    passo(carro, piloto.dirigir(carro));
    t += DT;
    andou += ((carro.lugar.s - antes + tracado.comprimento * 1.5) % tracado.comprimento) - tracado.comprimento / 2;
    antes = carro.lugar.s;
    maxima = Math.max(maxima, kmh(carro));
    longe = Math.max(longe, Math.abs(carro.lugar.d));
    maisTorto = Math.max(maisTorto, Math.abs(diferencaDeAngulo(carro.derrapagem, 0)));
    if (carro.isNoAr) voos += DT;
  }
  anotar('volta do piloto', `${t.toFixed(1)} s, máxima ${maxima.toFixed(0)}`, '65,4 s, máxima 207');
  anotar('  fora do meio, no pior', `${longe.toFixed(1)} m`, '2,8 m');
  anotar('  no ar / derrapou até', `${voos.toFixed(2)} s / ${graus(maisTorto).toFixed(0)} graus`, '0 s');
}

function derraparComFreioDeMao() {
  const carro = naArea();
  while (kmh(carro) < 80) passo(carro, { acelera: 1 });
  const linha = [];
  for (let t = 0; t < 5; t += DT) {
    const comandos = t < 0.45 ? { direcao: 1, freioDeMao: 1 } : t < 3 ? { direcao: 1, acelera: 1 } : { acelera: 1 };
    passo(carro, comandos);
    if (Math.round(t / DT) % 60 === 0) linha.push(`${graus(carro.derrapagem).toFixed(0)}°/${kmh(carro).toFixed(0)}`);
  }
  console.log('derrapada (0,45 s de mão, 2,5 s virando e acelerando, solta): ', linha.join('  '));
}

function sairNaGrama() {
  const carro = criarCarro({ x: 30, z: -200, rumo: 0 }, chao);
  let t = 0;
  for (; t < 12; t += DT) passo(carro, { acelera: 1 });
  console.log(`grama: ${kmh(carro).toFixed(0)} km/h no máximo, chão ${carro.chao}`);
}

function media(valores) {
  return valores.reduce((soma, valor) => soma + valor, 0) / valores.length;
}
