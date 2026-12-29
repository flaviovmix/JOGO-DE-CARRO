import { limitar } from '../pista/relevo.js';

const MOLA = { forca: 130, freio: 13 };

/**
 * O balanço da lataria em cima das molas. Não muda como o carro anda: é o que faz ele parecer pesado.
 * Cada balanço é uma mola puxada pela aceleração que a física mediu.
 */
export function criarCorpoDoCarro() {
  const eixos = { altura: criarMola(), mergulho: criarMola(), inclinacao: criarMola() };
  const molas = { altura: 0, mergulho: 0, inclinacao: 0, rodas: [0, 0, 0, 0], calorDoFreio: 0 };

  function avancar(carro, tempo, dt) {
    const { frente, lado, cima } = carro.aceleracao;
    const treme = tremerNoChao(carro, tempo);
    puxar(eixos.mergulho, limitar(frente * 0.0021, -0.05, 0.04), dt);
    puxar(eixos.inclinacao, limitar(lado * 0.0026, -0.065, 0.065), dt);
    puxar(eixos.altura, carro.isNoAr ? 0.07 : limitar(-cima * 0.004, -0.07, 0.05), dt);
    if (carro.pancada > 0) eixos.altura.velocidade -= carro.pancada * 1.6;
    molas.altura = limitar(eixos.altura.valor, -0.09, 0.09) + treme * 0.4;
    molas.mergulho = eixos.mergulho.valor;
    molas.inclinacao = eixos.inclinacao.valor;
    molas.rodas = molas.rodas.map((_, i) => (carro.isNoAr ? -0.07 : treme * Math.sin(tempo * 90 + i * 2.1)));
    molas.calorDoFreio += ((carro.isFreando ? 1 : 0) - molas.calorDoFreio) * Math.min(1, dt * (carro.isFreando ? 1.6 : 0.5));
    return molas;
  }

  return { molas, avancar };
}

/** Zebra bate rápido e curto; grama bate mais fundo. */
function tremerNoChao({ chao, velocidade, isNoAr }, tempo) {
  if (isNoAr || chao === 'asfalto') return 0;
  const pressa = limitar(Math.abs(velocidade) / 25, 0, 1);
  return chao === 'zebra' || chao === 'calcada' ? Math.sin(tempo * 160) * 0.012 * pressa : (Math.sin(tempo * 47) + Math.sin(tempo * 71)) * 0.011 * pressa;
}

function criarMola() {
  return { valor: 0, velocidade: 0 };
}

function puxar(mola, alvo, dt) {
  const passo = Math.min(dt, 0.03);
  mola.velocidade += ((alvo - mola.valor) * MOLA.forca - mola.velocidade * MOLA.freio) * passo;
  mola.valor += mola.velocidade * passo;
}
