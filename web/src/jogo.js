import { criarCorpoDoCarro } from './direcao/corpo-do-carro.js';
import { avancarCarro, criarCarro } from './direcao/fisica-do-carro.js';
import { criarPiloto } from './direcao/piloto.js';
import { criarRecorde } from './volta/recorde.js';

const PASSO = 1 / 240;
const LONGE_DEMAIS = 330; //         m da pista: passou daqui, o carro volta sozinho
const PARADO = { direcao: 0, acelera: 0, freia: 0, freioDeMao: 0, turbo: false };

/** As regras do jogo, sem nada de desenho: o carro, o tempo da volta, o recorde e quem está dirigindo. */
export function criarJogo({ lugar, obstaculos }) {
  const { tracado, chao, largadas, chegada = null } = lugar;
  // Na avenida quem dirige sozinho vai devagar: é pra ver a cidade passar.
  const piloto = criarPiloto(tracado, tracado.isFechado ? { aderencia: 1.6 } : { aderencia: 0.5, maxima: 27, chegada });
  const cronometro = lugar.criarCronometro();
  let largada = largadas[0];
  let recorde = criarRecorde(`${lugar.id}:${largada.id}`);
  const corpo = criarCorpoDoCarro();
  const estado = { carro: null, molas: corpo.molas, tempo: 0, isAssistindo: true, sobra: 0 };
  recomecar();

  function nascer(s, d = 0) {
    const { x, z, rumo } = tracado.posicionar(s, d);
    estado.carro = criarCarro({ x, z, rumo }, chao);
    estado.sobra = 0;
  }

  /** `largadaPedida` é o id de uma das largadas do lugar; cada uma tem o próprio recorde. */
  function recomecar({ isAssistindo = estado.isAssistindo, largadaPedida = largada.id } = {}) {
    estado.isAssistindo = isAssistindo;
    if (largadaPedida !== largada.id) {
      largada = largadas.find(({ id }) => id === largadaPedida) ?? largada;
      recorde = criarRecorde(`${lugar.id}:${largada.id}`);
    }
    nascer(largada.s);
    cronometro.zerar();
    recorde.comecar();
  }

  /** Põe o carro de volta no asfalto, parado, no trecho onde ele saiu. */
  function voltarPraPista() {
    const { turbo, lugar } = estado.carro;
    nascer(lugar.s);
    estado.carro.turbo.carga = turbo.carga;
  }

  /** Anda em passos curtos e iguais, no ritmo que for: a física não muda se o quadro engasga. */
  function avancar(comandos, dt) {
    estado.tempo += dt;
    estado.sobra += dt;
    let aviso = null;
    const pancadas = [];
    while (estado.sobra >= PASSO) {
      const { carro } = estado;
      carro.pancada = 0;
      avancarCarro(carro, escolherComandos(carro, comandos), chao, PASSO);
      carro.pancada = Math.max(carro.pancada, obstaculos.bater(carro));
      aviso = cronometrar(carro) ?? aviso;
      pancadas.push(carro.pancada);
      estado.sobra -= PASSO;
    }
    estado.carro.pancada = Math.max(0, ...pancadas);
    corpo.avancar(estado.carro, estado.tempo, dt);
    if (estado.carro.lugar.distancia > LONGE_DEMAIS) voltarPraPista();
    return aviso;
  }

  /** Depois da chegada ninguém mais manda: o carro freia sozinho até parar. */
  function escolherComandos(carro, comandos) {
    if (cronometro.estado.isNoFim) return { ...PARADO, freia: carro.velocidade > 1 ? 1 : 0, freioDeMao: carro.velocidade > 1 ? 0 : 1 };
    return estado.isAssistindo ? piloto.dirigir(carro) : comandos ?? PARADO;
  }

  function cronometrar(carro) {
    if (estado.isAssistindo) return null;
    const evento = cronometro.avancar(carro.lugar, PASSO);
    if (evento?.evento === 'fechou') evento.isRecorde = recorde.fechar(evento.tempo);
    if (evento?.evento === 'chegou') evento.isRecorde = evento.isValida && recorde.fechar(evento.tempo);
    if (evento) recorde.comecar();
    if (cronometro.estado.isValendo && !cronometro.estado.isCortada) recorde.anotar(carro, cronometro.estado.tempo);
    return evento;
  }

  function lerFantasma() {
    const { isValendo, tempo } = cronometro.estado;
    return isValendo && !estado.isAssistindo ? recorde.lerFantasma(tempo) : null;
  }

  return { estado, volta: cronometro.estado, avancar, recomecar, voltarPraPista, lerFantasma, lerMelhor: () => recorde.lerMelhor(), lerLargada: () => largada, nascer, piloto };
}
