import { EIXO_DA_FRENTE, EIXO_DE_TRAS } from '../carro/medidas.js';
import { medirCantada } from '../efeitos/fumaca.js';
import { criarMotor } from './motor.js';

const VOLUME = 0.5;

/** Som feito na hora, sem arquivo: motor por osciladores; pneu, vento, grama e turbo por ruído filtrado. */
export function criarSom() {
  let mesa = null;
  let isLigado = true;
  let turboDeAntes = false;

  /** O navegador só libera som depois de um toque: por isso a mesa nasce no botão de dirigir. */
  function acordar() {
    mesa ??= montarMesa();
    mesa.contexto.resume();
    ajustarVolume();
  }

  function ajustarVolume(isMudo = false) {
    if (!mesa) return;
    mesa.geral.gain.setTargetAtTime(isLigado && !isMudo ? VOLUME : 0, mesa.contexto.currentTime, 0.08);
  }

  function alternar() {
    isLigado = !isLigado;
    ajustarVolume();
    return isLigado;
  }

  /** `ar`: { chuva, molhado }, de 0 a 1; dentro do túnel os dois são zero. */
  function acompanhar(carro, acelera, { chuva = 0, molhado = 0 } = {}) {
    if (!mesa) return;
    const { canais, contexto, motor } = mesa;
    const agora = contexto.currentTime;
    const mudar = (canal, valor, demora = 0.05) => canais[canal].volume.gain.setTargetAtTime(valor, agora, demora);
    const pressa = Math.min(1.2, Math.abs(carro.velocidade) / 75);
    const isNoAsfalto = carro.chao === 'asfalto' && !carro.isNoAr;
    const cantada = isNoAsfalto ? Math.max(medirCantada(carro, EIXO_DA_FRENTE) * 0.7, medirCantada(carro, EIXO_DE_TRAS)) : 0;
    motor.acompanhar(carro, acelera, carro.turbo.forca);
    mudar('pneu', cantada ** 1.4 * 3, 0.04);
    canais.pneu.filtro.frequency.setTargetAtTime(820 + cantada * 380 + Math.sin(agora * 23) * 40, agora, 0.03);
    mudar('vento', pressa ** 2 * 0.34, 0.1);
    mudar('grama', carro.chao === 'grama' && !carro.isNoAr ? Math.min(1, pressa * 2.4) * 0.5 : 0);
    mudar('zebra', carro.chao === 'zebra' ? 0.34 * Math.abs(Math.sin(agora * Math.abs(carro.velocidade) * 2.1)) : 0, 0.008);
    mudar('turbo', carro.turbo.forca * 0.3);
    mudar('chuva', chuva * (0.2 + pressa * 0.12), 0.25);
    mudar('agua', isNoAsfalto ? molhado * Math.min(1, pressa * 1.6) * 0.16 : 0, 0.1);
    canais.turbo.filtro.frequency.setTargetAtTime(900 + carro.turbo.forca * 2600, agora, 0.12);
    if (carro.pancada > 0.12) bater(carro.pancada);
    if (turboDeAntes && !carro.turbo.isAtivo) soprarValvula();
    turboDeAntes = carro.turbo.isAtivo;
  }

  function bater(forca) {
    golpear(mesa, { frequencia: 130, queda: 0.22, volume: forca * 0.9 });
  }

  /** O "pssh" da válvula quando o turbo solta. */
  function soprarValvula() {
    golpear(mesa, { frequencia: 3400, queda: 0.3, volume: 0.28 });
  }

  function derrubarCone() {
    if (mesa) golpear(mesa, { frequencia: 420, queda: 0.09, volume: 0.7 });
  }

  return { acordar, alternar, acompanhar, derrubarCone, pausar: () => ajustarVolume(true), voltar: () => ajustarVolume() };
}

function montarMesa() {
  const contexto = new AudioContext();
  const geral = new GainNode(contexto, { gain: 0 });
  const teto = new DynamicsCompressorNode(contexto, { threshold: -14, ratio: 6 });
  geral.connect(teto).connect(contexto.destination);
  const ruido = criarRuido(contexto);
  const abrirCanal = (type, frequency, Q) => {
    const filtro = new BiquadFilterNode(contexto, { type, frequency, Q });
    const volume = new GainNode(contexto, { gain: 0 });
    ruido.connect(filtro).connect(volume).connect(geral);
    return { filtro, volume };
  };
  return {
    contexto, geral, ruido,
    motor: criarMotor(contexto, geral),
    canais: {
      pneu: abrirCanal('bandpass', 900, 5), vento: abrirCanal('bandpass', 480, 0.5), grama: abrirCanal('lowpass', 260, 0.8),
      zebra: abrirCanal('lowpass', 150, 2), turbo: abrirCanal('bandpass', 1200, 1.6),
      chuva: abrirCanal('highpass', 2600, 0.4), agua: abrirCanal('bandpass', 1900, 0.7), //  a chuva na lata e o chiado do pneu na rua molhada
    },
  };
}

/** Uma pancada curta de ruído, que nasce forte e morre sozinha. */
function golpear({ contexto, geral, ruido }, { frequencia, queda, volume }) {
  const agora = contexto.currentTime;
  const filtro = new BiquadFilterNode(contexto, { type: 'bandpass', frequency: frequencia, Q: 0.8 });
  const forca = new GainNode(contexto, { gain: volume });
  forca.gain.exponentialRampToValueAtTime(0.001, agora + queda * 2);
  ruido.connect(filtro).connect(forca).connect(geral);
  setTimeout(() => { ruido.disconnect(filtro); forca.disconnect(); }, queda * 2000 + 60);
}

function criarRuido(contexto) {
  const trecho = contexto.createBuffer(1, contexto.sampleRate * 2, contexto.sampleRate);
  const amostras = trecho.getChannelData(0);
  for (let i = 0; i < amostras.length; i += 1) amostras[i] = Math.random() * 2 - 1;
  const fonte = new AudioBufferSourceNode(contexto, { buffer: trecho, loop: true });
  fonte.start();
  return fonte;
}
