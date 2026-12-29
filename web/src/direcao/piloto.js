import { diferencaDeAngulo } from '../pista/tracado.js';
import { limitar } from '../pista/relevo.js';
import { GRAVIDADE } from './numeros-do-carro.js';

const VELOCIDADE_MAXIMA = 70; //           m/s, como o piloto do jogo original
const FREIO_QUE_O_PILOTO_CONTA = 6; //     m/s²: de onde ele começa a frear
const VOLANTE_TODO_EM = 30 * (Math.PI / 180);
const OLHA_A_FRENTE = { segundos: 0.7, noMinimo: 8 };

/** O piloto de teste do jogo original (unreal/in-editor/piloto.py): segue o meio da pista e freia antes das curvas. */
export function criarPiloto(tracado, { aderencia = 1.8 } = {}) {
  const velocidades = calcularVelocidades(tracado, aderencia);

  function dirigir(carro) {
    const { s, indice } = carro.lugar;
    const metros = Math.max(OLHA_A_FRENTE.noMinimo, carro.velocidade * OLHA_A_FRENTE.segundos);
    const alvo = tracado.amostrar(s + metros);
    const rumoPedido = Math.atan2(alvo.x - carro.x, -(alvo.z - carro.z));
    const sobra = carro.velocidade - velocidades[(indice + 6) % velocidades.length];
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

/** Até onde dá pra ir em cada ponto: o limite da curva e, antes dela, o quanto ainda dá pra frear a tempo. */
function calcularVelocidades(tracado, aderencia) {
  const total = tracado.pontos.length;
  const limites = tracado.pontos.map(({ raio }) => Math.min(VELOCIDADE_MAXIMA, Math.sqrt(aderencia * GRAVIDADE * raio)));
  for (let i = total * 2 - 1; i >= 0; i -= 1) {
    const seguinte = limites[(i + 1) % total];
    limites[i % total] = Math.min(limites[i % total], Math.sqrt(seguinte ** 2 + 2 * FREIO_QUE_O_PILOTO_CONTA * tracado.passo));
  }
  return limites;
}
