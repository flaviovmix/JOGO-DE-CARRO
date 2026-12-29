/** Onde cada marcha acaba, em m/s. Dentro de cada uma o giro sobe de novo: é o que faz o motor cantar em degraus. */
const MARCHAS = [0, 15, 25, 36, 48, 61, 84];
const GIRO = { parado: 950, trocaPara: 3900, corta: 7300 };
const EXPLOSOES_POR_VOLTA = 2; //   quatro cilindros: duas explosões por volta do motor

export function criarMotor(contexto, saida) {
  const volume = new GainNode(contexto, { gain: 0 });
  const abafador = new BiquadFilterNode(contexto, { type: 'lowpass', frequency: 700, Q: 0.9 });
  const rouco = new WaveShaperNode(contexto, { curve: desenharRouquidao(), oversample: '2x' });
  const vozes = [
    { vezes: 1, volume: 0.5, harmonicas: [1, 0.62, 0.42, 0.3, 0.18, 0.12, 0.07] },
    { vezes: 0.5, volume: 0.4, harmonicas: [1, 0.2, 0.5, 0.12, 0.25, 0.06] },
    { vezes: 1.006, volume: 0.26, harmonicas: [0.6, 1, 0.3, 0.5, 0.2] },
  ].map((voz) => ligarVoz(contexto, voz, rouco));
  rouco.connect(abafador).connect(volume).connect(saida);
  let giro = GIRO.parado;
  let marcha = 1;

  function acompanhar({ velocidade, isDeRe }, acelera, turbo) {
    const agora = contexto.currentTime;
    const pressa = Math.abs(velocidade);
    marcha = isDeRe ? 1 : escolherMarcha(pressa, marcha);
    const alvo = medirGiro(pressa, marcha);
    giro += (alvo - giro) * 0.22;
    const explosoes = (giro / 60) * EXPLOSOES_POR_VOLTA;
    const forca = (giro - GIRO.parado) / (GIRO.corta - GIRO.parado);
    vozes.forEach(({ oscilador, vezes }) => oscilador.frequency.setTargetAtTime(explosoes * vezes, agora, 0.02));
    abafador.frequency.setTargetAtTime(420 + forca * 1500 + acelera * (900 + forca * 2600) + turbo * 1500, agora, 0.05);
    volume.gain.setTargetAtTime(0.2 + forca * 0.16 + acelera * 0.24 + turbo * 0.1, agora, 0.05);
    return { marcha, giro };
  }

  return { acompanhar };
}

/** Troca pra baixo um pouco depois de onde trocou pra cima, senão fica trocando sem parar. */
function escolherMarcha(pressa, atual) {
  if (atual < MARCHAS.length - 1 && pressa > MARCHAS[atual]) return atual + 1;
  if (atual > 1 && pressa < MARCHAS[atual - 1] * 0.86) return atual - 1;
  return atual;
}

function medirGiro(pressa, marcha) {
  const [de, ate] = [MARCHAS[marcha - 1], MARCHAS[marcha]];
  const comeco = marcha === 1 ? GIRO.parado : GIRO.trocaPara;
  return Math.max(GIRO.parado, Math.min(GIRO.corta, comeco + ((pressa - de) / (ate - de)) * (GIRO.corta - comeco)));
}

function ligarVoz(contexto, { vezes, volume, harmonicas }, destino) {
  const imaginarias = new Float32Array([0, ...harmonicas]);
  const onda = contexto.createPeriodicWave(new Float32Array(imaginarias.length), imaginarias);
  const oscilador = new OscillatorNode(contexto, { frequency: 40 });
  oscilador.setPeriodicWave(onda);
  oscilador.connect(new GainNode(contexto, { gain: volume })).connect(destino);
  oscilador.start();
  return { oscilador, vezes };
}

/** Aperta os picos da onda: o motor deixa de soar como órgão e ganha rouquidão. */
function desenharRouquidao() {
  return Float32Array.from({ length: 512 }, (_, i) => {
    const x = (i / 511) * 2 - 1;
    return Math.tanh(x * 2.6 + 0.35 * x * x) * 0.8;
  });
}
