import { Color, Vector3 } from 'three';

const corLinear = (r, g, b) => new Color().setRGB(r, g, b);

/** Rumo e altura do sol em graus, contados da reta da largada: 0 é em frente, 90 é à direita. */
function apontarSol(rumo, altura) {
  const [r, a] = [rumo, altura].map((graus) => (graus * Math.PI) / 180);
  return new Vector3(Math.sin(r) * Math.cos(a), Math.sin(a), -Math.cos(r) * Math.cos(a));
}

/** Fim de tarde: sol baixo e quente, sombra comprida, céu azul do lado oposto. As cores estão em luz linear. */
export const FIM_DE_TARDE = {
  direcaoDoSol: apontarSol(-52, 24),
  corDoSol: corLinear(1.0, 0.71, 0.42),
  luzDoSol: 4.6,
  luzAmbiente: 0.95,
  alto: corLinear(0.09, 0.2, 0.44),
  horizonte: corLinear(0.98, 0.62, 0.36),
  horizonteOposto: corLinear(0.42, 0.5, 0.64),
  sombraDaNuvem: corLinear(0.36, 0.34, 0.42),
  cobertura: 0.55,
  densidade: 6,
  neblina: 0.00085,
  exposicao: 0.82,
};
