/**
 * O que o carro reflete e a luz que vem de volta. Ao ar livre é o céu; dentro do túnel é a fileira de lâmpadas.
 * A troca acontece no ponto mais escuro da passagem, então não se vê.
 */
export function criarAmbienteDoCarro(chassi, { lerCeu, clima, tunel, forcaDoTunel = 1.5 }) {
  const materiais = new Set();
  chassi.traverse(({ material }) => { if (material?.isMeshStandardMaterial) materiais.add(material); });

  /** `escuro`: 0 na rua, 1 lá dentro. */
  function escurecer(escuro) {
    const isNoTunel = escuro > 0.5 && tunel;
    const forca = isNoTunel ? forcaDoTunel * Math.min(1, (escuro - 0.42) * 2) : clima.luzAmbiente * (1 - escuro * 1.7);
    const ceu = lerCeu();
    materiais.forEach((material) => {
      material.envMap = isNoTunel ? tunel : ceu;
      material.envMapIntensity = forca;
    });
  }

  const comoEram = [...materiais].map((material) => ({ material, roughness: material.roughness, metalness: material.metalness }));

  /** Sem os materiais físicos, cromo, borracha e pintura ficam todos com a mesma massa fosca. */
  function aplicar({ materiais: isFisico }) {
    comoEram.forEach(({ material, roughness, metalness }) => Object.assign(material, isFisico ? { roughness, metalness } : { roughness: 1, metalness: 0 }));
  }

  return { escurecer, aplicar };
}
