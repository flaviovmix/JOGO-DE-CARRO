// Mede o som sem tocar nada: põe um medidor na saída e lê o volume e o tom em cada situação.
//   node qa/som.cjs [busca]     sem busca, na pista de teste; com ?lugar=avenida, na avenida com chuva
const { abrirJogo, contarErros } = require('./navegador.cjs');

const [busca = '?lugar=pista'] = process.argv.slice(2);
const SITUACOES = {
  'parado, motor ligado': { kmh: 0, comandos: {} },
  'acelerando a 90': { kmh: 90, comandos: { acelera: 1 } },
  'acelerando a 200': { kmh: 200, comandos: { acelera: 1 } },
  'solto a 200': { kmh: 200, comandos: {} },
  'turbo a 200': { kmh: 200, comandos: { acelera: 1, turbo: true } },
  'derrapando a 90': { kmh: 90, comandos: { direcao: 1, freioDeMao: 1 }, lugar: { s: 300, d: -90 } },
  'na grama a 80': { kmh: 80, comandos: { acelera: 1 }, lugar: { s: 560, d: -30 } },
};

(async () => {
  const { pagina, erros, isPronto, fechar } = await abrirJogo({ busca });
  if (isPronto) {
    await pagina.evaluate(porMedidor);
    await pagina.click('[data-acao="correr"]');
    await pagina.evaluate(() => globalThis.provaDoJogo.renderer.setAnimationLoop(null));
    const linhas = {};
    for (const [nome, situacao] of Object.entries(SITUACOES)) linhas[nome] = await pagina.evaluate(medir, situacao);
    console.table(linhas);
  }
  contarErros(erros.filter((erro) => !erro.includes('X4122')));
  await fechar();
})();

/** Tudo o que for ligado na saída do som passa também por um medidor. */
function porMedidor() {
  const ligar = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function conectar(destino, ...resto) {
    if (destino === this.context.destination) {
      globalThis.medidor = new AnalyserNode(this.context, { fftSize: 8192 });
      ligar.call(this, globalThis.medidor);
    }
    return ligar.call(this, destino, ...resto);
  };
}

async function medir({ kmh, comandos, lugar = { s: 300, d: 0 } }) {
  const { jogo, som, lugar: { clima } } = globalThis.provaDoJogo;
  const todos = { direcao: 0, acelera: 0, freia: 0, freioDeMao: 0, turbo: false, ...comandos };
  jogo.nascer(lugar.s, lugar.d);
  const { carro } = jogo.estado;
  Object.assign(carro, { vx: (Math.sin(carro.rumo) * kmh) / 3.6, vz: (-Math.cos(carro.rumo) * kmh) / 3.6 });
  for (let i = 0; i < 36; i += 1) {
    jogo.avancar(todos, 1 / 60);
    som.acompanhar(carro, todos.acelera, clima);
    await new Promise((pronto) => { setTimeout(pronto, 16); });
  }
  const { medidor } = globalThis;
  const onda = new Float32Array(medidor.fftSize);
  medidor.getFloatTimeDomainData(onda);
  const tons = new Float32Array(medidor.frequencyBinCount);
  medidor.getFloatFrequencyData(tons);
  const maisForte = tons.indexOf(Math.max(...tons));
  return {
    volume: Number(Math.sqrt(onda.reduce((soma, x) => soma + x * x, 0) / onda.length).toFixed(3)),
    pico: Number(Math.max(...onda.map(Math.abs)).toFixed(3)),
    'tom mais forte (Hz)': Math.round((maisForte * medidor.context.sampleRate) / medidor.fftSize),
  };
}
