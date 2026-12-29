import { Color, Vector3 } from 'three';

const corLinear = (r, g, b) => new Color().setRGB(r, g, b);

/** Rumo e altura do sol em graus, contados do -z: 0 é em frente na largada da pista e o norte na avenida; 90 é à direita, o leste. */
function apontarSol(rumo, altura) {
  const [r, a] = [rumo, altura].map((graus) => (graus * Math.PI) / 180);
  return new Vector3(Math.sin(r) * Math.cos(a), Math.sin(a), -Math.cos(r) * Math.cos(a));
}

/** Tarde de céu azul com nuvem branca, sol atrás do ombro de quem vai pra Zona Sul: ilumina as fachadas e a Pedra da Gávea. */
export const TARDE_CLARA = {
  direcaoDoSol: apontarSol(312, 38),
  corDoSol: corLinear(1.0, 0.95, 0.86),
  luzDoSol: 5.2,
  luzAmbiente: 0.92,
  alto: corLinear(0.13, 0.29, 0.6),
  horizonte: corLinear(0.78, 0.84, 0.88),
  horizonteOposto: corLinear(0.55, 0.68, 0.82),
  sombraDaNuvem: corLinear(0.58, 0.61, 0.66),
  cobertura: 0.41,
  densidade: 6,
  neblina: 0.00008,
  exposicao: 0.86,
  tom: { sombra: [0.99, 1.0, 1.02], luz: [1.02, 1.0, 0.965] },
};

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
  cobertura: 0.5,
  densidade: 6,
  neblina: 0.00085,
  exposicao: 0.82,
  tom: { sombra: [0.93, 0.98, 1.09], luz: [1.05, 1.0, 0.93] },
};
