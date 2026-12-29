import { Color, Group, InstancedMesh } from 'three';

/** No Rio quase todo carro é branco, prata, cinza ou preto; o amarelo é o táxi. */
export const CORES_DE_CARRO = [0xf0f1f1, 0xf0f1f1, 0xe2e4e5, 0xc9cdd0, 0xb4b9bd, 0x8f9498, 0x5c6165, 0x24262a, 0x34383d, 0xe0a21a, 0x7a1519, 0x1d3f6b];
const SEM_MULTIDAO = 0.1; // parte dos carros que sobra com a multidão desligada

/**
 * Muitos carros andando de uma vez: o carro `i` é do modelo i % 3. Quem usa diz onde cada um está, com `pousar`, e chama
 * `atualizar` no fim do quadro.
 */
export function criarFrotaAndando({ modelos, material, materialDasLuzes }, quantos, sorteio) {
  const grupo = new Group();
  const cor = new Color();
  const porModelo = modelos.map((modelo, m) => {
    const cabem = Math.max(1, Math.ceil((quantos - m) / modelos.length));
    const [corpo, luzes] = [[modelo.perto, material], [modelo.luzes, materialDasLuzes]].map(([geometria, um]) => Object.assign(new InstancedMesh(geometria, um, cabem), { frustumCulled: false }));
    for (let i = 0; i < cabem; i += 1) corpo.setColorAt(i, cor.setHex(CORES_DE_CARRO[Math.floor(sorteio() * CORES_DE_CARRO.length)]));
    corpo.castShadow = true;
    corpo.receiveShadow = true;
    grupo.add(corpo, luzes);
    return { modelo, corpo, luzes, cabem };
  });

  function pousar(i, matriz) {
    const { corpo, luzes } = porModelo[i % modelos.length];
    const lugar = Math.floor(i / modelos.length);
    corpo.setMatrixAt(lugar, matriz);
    luzes.setMatrixAt(lugar, matriz);
  }

  function atualizar() {
    porModelo.forEach(({ corpo, luzes }) => { corpo.instanceMatrix.needsUpdate = true; luzes.instanceMatrix.needsUpdate = true; });
  }

  /** O efeito da malha detalhada troca o carro por duas caixas; o da multidão deixa um em cada dez. */
  function aplicar({ malha, multidao }) {
    porModelo.forEach(({ modelo, corpo, luzes, cabem }) => {
      corpo.geometry = malha ? modelo.perto : modelo.caixas;
      luzes.visible = malha;
      [corpo, luzes].forEach((peca) => { peca.count = multidao ? cabem : Math.ceil(cabem * SEM_MULTIDAO); });
    });
  }

  return { grupo, pousar, atualizar, aplicar };
}
