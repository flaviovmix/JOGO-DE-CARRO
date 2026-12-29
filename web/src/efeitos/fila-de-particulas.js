import { BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry } from 'three';

/**
 * Fila circular de partículas: a mais nova ocupa o lugar da mais velha. O processador só diz onde
 * e quando cada uma nasceu; quem move é a placa de vídeo.
 */
export function criarFilaDeParticulas(quantas) {
  const geometria = new InstancedBufferGeometry();
  geometria.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geometria.setIndex([0, 1, 2, 0, 2, 3]);
  const origens = criarCampo(new Float32Array(quantas * 4).fill(-1000));
  const velocidades = criarCampo(new Float32Array(quantas * 4));
  geometria.setAttribute('origem', origens);
  geometria.setAttribute('velocidade', velocidades);
  geometria.instanceCount = quantas;
  let proxima = 0;

  /** `extra` é livre: cada tipo de partícula usa pro que precisar (tamanho, cor, sorte). */
  function nascer(tempo, [x, y, z], [vx, vy, vz], extra) {
    origens.setXYZW(proxima, x, y, z, tempo);
    velocidades.setXYZW(proxima, vx, vy, vz, extra);
    proxima = (proxima + 1) % quantas;
    origens.needsUpdate = true;
    velocidades.needsUpdate = true;
  }

  function limpar() {
    origens.array.fill(-1000);
    origens.needsUpdate = true;
  }

  return { geometria, nascer, limpar };
}

function criarCampo(valores) {
  const campo = new InstancedBufferAttribute(valores, 4);
  campo.setUsage(DynamicDrawUsage);
  return campo;
}
