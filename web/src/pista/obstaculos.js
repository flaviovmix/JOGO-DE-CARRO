const RAIO_DO_CARRO = 1.05;
const DOS_DOIS_LADOS = 1.05; //     o carro são dois círculos: um na frente e outro atrás do meio
const CASA = 20;
const DEVOLVE = 0.25; //            quanto da pancada volta

/** Troncos (círculos) e arquibancadas (caixas) que o carro não atravessa. */
export function criarObstaculos(troncos, caixas) {
  const casas = new Map();
  troncos.forEach((tronco) => {
    const chave = nomearCasa(tronco.x, tronco.z);
    casas.set(chave, [...(casas.get(chave) ?? []), tronco]);
  });

  /** Empurra o carro pra fora e devolve a força da pancada, de 0 a 1. */
  function bater(carro) {
    let pancada = 0;
    [DOS_DOIS_LADOS, -DOS_DOIS_LADOS].forEach((adiante) => {
      const x = carro.x + Math.sin(carro.rumo) * adiante;
      const z = carro.z - Math.cos(carro.rumo) * adiante;
      const saida = sairDoTronco(casas, x, z) ?? sairDaCaixa(caixas, x, z);
      if (saida) pancada = Math.max(pancada, empurrar(carro, saida, adiante));
    });
    return pancada;
  }

  return { bater };
}

function nomearCasa(x, z) {
  return `${Math.floor(x / CASA)},${Math.floor(z / CASA)}`;
}

function sairDoTronco(casas, x, z) {
  for (let i = -1; i <= 1; i += 1) {
    for (let k = -1; k <= 1; k += 1) {
      for (const tronco of casas.get(nomearCasa(x + i * CASA, z + k * CASA)) ?? []) {
        const longe = Math.hypot(x - tronco.x, z - tronco.z);
        const invade = RAIO_DO_CARRO + tronco.raio - longe;
        if (invade > 0 && longe > 0.001) return { x: (x - tronco.x) / longe, z: (z - tronco.z) / longe, invade };
      }
    }
  }
  return null;
}

/** Olha do ponto de vista da caixa e sai pelo lado mais perto. */
function sairDaCaixa(caixas, x, z) {
  for (const { x: cx, z: cz, giro, meiaLargura, deFrente, deFundo } of caixas) {
    const [sen, cos] = [Math.sin(giro), Math.cos(giro)];
    const [dx, dz] = [x - cx, z - cz];
    const [aoLado, aoFundo] = [dx * cos - dz * sen, dx * sen + dz * cos];
    const saidas = [
      { lado: 1, fundo: 0, invade: meiaLargura + RAIO_DO_CARRO - aoLado },
      { lado: -1, fundo: 0, invade: meiaLargura + RAIO_DO_CARRO + aoLado },
      { lado: 0, fundo: 1, invade: deFundo + RAIO_DO_CARRO - aoFundo },
      { lado: 0, fundo: -1, invade: aoFundo - deFrente + RAIO_DO_CARRO },
    ];
    if (saidas.some(({ invade }) => invade <= 0)) continue;
    const { lado, fundo, invade } = saidas.sort((a, b) => a.invade - b.invade)[0];
    return { x: lado * cos + fundo * sen, z: -lado * sen + fundo * cos, invade };
  }
  return null;
}

function empurrar(carro, { x, z, invade }, adiante) {
  carro.x += x * invade;
  carro.z += z * invade;
  const contra = carro.vx * x + carro.vz * z;
  if (contra >= 0) return 0;
  carro.vx -= x * contra * (1 + DEVOLVE);
  carro.vz -= z * contra * (1 + DEVOLVE);
  // Bateu de quina: o carro gira pro lado da pancada.
  const praDireita = x * Math.cos(carro.rumo) + z * Math.sin(carro.rumo);
  carro.giro += praDireita * Math.sign(adiante) * Math.min(2.2, Math.abs(contra) * 0.09);
  return Math.min(1, Math.abs(contra) / 18);
}
