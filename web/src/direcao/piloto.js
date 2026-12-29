import { diferencaDeAngulo } from '../pista/tracado.js';
import { limitar } from '../pista/relevo.js';
import { GRAVIDADE } from './numeros-do-carro.js';

const VELOCIDADE_MAXIMA = 70; //           m/s, como o piloto do jogo original
const FREIO_QUE_O_PILOTO_CONTA = 6; //     m/s²: de onde ele começa a frear
const VOLANTE_TODO_EM = 30 * (Math.PI / 180);
const OLHA_A_FRENTE = { segundos: 0.7, noMinimo: 8 };

/** O piloto de teste do jogo original (unreal/in-editor/piloto.py): segue o meio da pista e freia antes das curvas. */
export function criarPiloto(tracado, { aderencia = 1.8, maxima = VELOCIDADE_MAXIMA, chegada = null } = {}) {
  const velocidades = calcularVelocidades(tracado, aderencia, maxima, chegada);

  function dirigir(carro) {
    const { s, indice } = carro.lugar;
    const metros = Math.max(OLHA_A_FRENTE.noMinimo, carro.velocidade * OLHA_A_FRENTE.segundos);
    const alvo = tracado.amostrar(s + metros);
    const rumoPedido = Math.atan2(alvo.x - carro.x, -(alvo.z - carro.z));
    const sobra = carro.velocidade - velocidades[acharAdiante(tracado, indice, Math.round(6 / tracado.passo))];
    return {
      direcao: limitar(diferencaDeAngulo(rumoPedido, carro.rumo) / VOLANTE_TODO_EM, -1, 1),
      acelera: sobra < -1 ? 1 : 0,
      freia: limitar(sobra / 5, 0, 1),
      freioDeMao: 0,
      turbo: false,
    };
  }

  return { dirigir, velocidades };
}

function acharAdiante({ pontos, isFechado }, indice, quantos) {
  return isFechado ? (indice + quantos) % pontos.length : Math.min(pontos.length - 1, indice + quantos);
}

/** Até onde dá pra ir em cada ponto: o limite da curva e, antes dela, o quanto ainda dá pra frear a tempo. */
function calcularVelocidades(tracado, aderencia, maxima, chegada) {
  const total = tracado.pontos.length;
  const limites = tracado.pontos.map(({ raio, s }) => (chegada !== null && s >= chegada ? 0 : Math.min(maxima, Math.sqrt(aderencia * GRAVIDADE * raio))));
  // Na volta fechada a conta passa duas vezes: a freada da primeira curva começa no fim da volta anterior.
  for (let i = total * (tracado.isFechado ? 2 : 1) - 1; i >= 0; i -= 1) {
    const seguinte = limites[acharAdiante(tracado, i % total, 1)];
    limites[i % total] = Math.min(limites[i % total], Math.sqrt(seguinte ** 2 + 2 * FREIO_QUE_O_PILOTO_CONTA * tracado.passo));
  }
  return limites;
}
