const PORTOES = 12;
const LONGE_DEMAIS = 24; //        m do meio: passou mais longe que isso, o portão não conta
const LONGE_DA_AVENIDA = 160; //   m do meio da pista
const DEPOIS_DA_LARGADA = 4; //    m: a linha pintada fica um pouco à frente de onde o carro nasce

/**
 * O cronômetro da volta. A volta só vale se o carro passar por todos os portões na ordem:
 * cortar caminho pela grama não faz recorde.
 */
export function criarCronometroDeVolta(tracado, { largadaEm }) {
  const linha = largadaEm + DEPOIS_DA_LARGADA;
  const estado = { tempo: 0, ultima: null, isValendo: false, portao: 0, isCortada: false };

  function lerPedaco({ s, distancia }) {
    if (distancia > LONGE_DEMAIS) return null;
    return Math.floor((tracado.normalizar(s - linha) / tracado.comprimento) * PORTOES);
  }

  /** Devolve o tempo quando uma volta fecha, `comecou` quando ela começa e null no resto. */
  function avancar(lugar, dt) {
    if (estado.isValendo) estado.tempo += dt;
    const pedaco = lerPedaco(lugar);
    if (pedaco === null || pedaco === estado.portao) return null;
    const isSeguinte = pedaco === (estado.portao + 1) % PORTOES;
    if (!isSeguinte) return ignorarPulo(pedaco);
    estado.portao = pedaco;
    return pedaco === 0 ? cruzarALinha() : null;
  }

  /** Pulou portão: a volta deixa de valer até passar pela largada. Voltar um portão de ré não conta nada. */
  function ignorarPulo(pedaco) {
    const pulou = (pedaco - estado.portao + PORTOES) % PORTOES;
    if (pulou === PORTOES - 1) return null;
    if (pedaco === 0) return recomecarNaLinha();
    if (estado.isValendo) estado.isCortada = true;
    estado.portao = pedaco;
    return null;
  }

  function cruzarALinha() {
    const { isValendo, isCortada, tempo } = estado;
    recomecarNaLinha();
    if (!isValendo || isCortada) return { evento: 'comecou' };
    estado.ultima = tempo;
    return { evento: 'fechou', tempo };
  }

  function recomecarNaLinha() {
    Object.assign(estado, { tempo: 0, isValendo: true, isCortada: false, portao: 0 });
    return { evento: 'comecou' };
  }

  function zerar() {
    Object.assign(estado, { tempo: 0, ultima: null, isValendo: false, isCortada: false, portao: PORTOES - 1 });
  }

  zerar();
  return { estado, avancar, zerar };
}

/**
 * O cronômetro da avenida: começa quando o carro anda e fecha na chegada. Atravessar o bairro por fora
 * (longe demais da avenida) tira o recorde, mas o tempo continua contando.
 */
export function criarCronometroDeTravessia({ chegada }) {
  const estado = { tempo: 0, ultima: null, isValendo: false, isCortada: false, isNoFim: false };

  function avancar({ s, distancia }, dt) {
    if (estado.isNoFim) return null;
    if (!estado.isValendo) return comecar(s);
    estado.tempo += dt;
    if (distancia > LONGE_DA_AVENIDA) estado.isCortada = true;
    if (s < chegada) return null;
    Object.assign(estado, { isNoFim: true, isValendo: false, ultima: estado.tempo });
    return { evento: 'chegou', tempo: estado.tempo, isValida: !estado.isCortada };
  }

  function comecar(s) {
    if (estado.saida === null) estado.saida = s;
    if (Math.abs(s - estado.saida) < 1.5) return null;
    estado.isValendo = true;
    return { evento: 'comecou' };
  }

  function zerar() {
    Object.assign(estado, { tempo: 0, isValendo: false, isCortada: false, isNoFim: false, saida: null });
  }

  zerar();
  return { estado, avancar, zerar };
}

export function escreverTempo(segundos) {
  if (segundos === null) return '-:--,--';
  const minutos = Math.floor(segundos / 60);
  return `${minutos}:${(segundos % 60).toFixed(2).padStart(5, '0').replace('.', ',')}`;
}
