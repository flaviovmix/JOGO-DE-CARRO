import { Color, Vector3 } from 'three';

const corLinear = (r, g, b) => new Color().setRGB(r, g, b);

/** Rumo e altura do sol em graus, contados do -z: 0 é em frente na largada da pista e o norte na avenida; 90 é à direita, o leste. */
function apontarSol(rumo, altura) {
  const [r, a] = [rumo, altura].map((graus) => (graus * Math.PI) / 180);
  return new Vector3(Math.sin(r) * Math.cos(a), Math.sin(a), -Math.cos(r) * Math.cos(a));
}

/** O que um dia seco tem: nada molhado, nenhuma lâmpada acesa. */
const SECO_E_CLARO = { molhado: 0, chuva: 0, lampadas: 0, janelas: 0, farol: 0, letreiros: 0, luzNoAr: 0, brilho: 0.075, temSombraDePerto: true };

/** Tarde de céu azul com nuvem branca, sol atrás do ombro de quem vai pra Zona Sul: ilumina as fachadas e a Pedra da Gávea. */
const TARDE_CLARA = {
  ...SECO_E_CLARO,
  id: 'sol', nome: 'Tarde de sol',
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

/** Fim de dia fechado, com a chuva caindo: céu baixo, poste e farol acesos, asfalto virando espelho. */
const CHUVA = {
  id: 'chuva', nome: 'Chuva',
  molhado: 1, chuva: 1, lampadas: 0.8, janelas: 0.75, farol: 0.75, letreiros: 0.9, luzNoAr: 0.17, brilho: 0.1, temSombraDePerto: false, // céu fechado não faz sombra marcada: fica a mancha embaixo do carro
 
  direcaoDoSol: apontarSol(312, 62),
  corDoSol: corLinear(0.62, 0.67, 0.74),
  luzDoSol: 0.55,
  luzAmbiente: 0.62,
  alto: corLinear(0.13, 0.155, 0.19),
  horizonte: corLinear(0.33, 0.37, 0.415),
  horizonteOposto: corLinear(0.27, 0.31, 0.365),
  sombraDaNuvem: corLinear(0.15, 0.175, 0.21),
  cobertura: 0.72,
  densidade: 5,
  neblina: 0.0016,
  exposicao: 1.05,
  tom: { sombra: [0.92, 0.99, 1.08], luz: [1.03, 1.0, 0.94] },
};

/** Noite depois da chuva: o chão ainda molhado devolve a luz dos postes e das janelas. */
const NOITE = {
  id: 'noite', nome: 'Noite',
  molhado: 0.9, chuva: 0, lampadas: 1.15, janelas: 1, farol: 1, letreiros: 1.5, luzNoAr: 0.1, brilho: 0.17, temSombraDePerto: false,
  direcaoDoSol: apontarSol(40, 52), //                         à noite quem faz as vezes do sol é a lua
  corDoSol: corLinear(0.026, 0.034, 0.054),
  luzDoSol: 3.6,
  luzAmbiente: 0.75,
  alto: corLinear(0.004, 0.007, 0.018),
  horizonte: corLinear(0.05, 0.046, 0.05), //                 o clarão da cidade na beira do céu
  horizonteOposto: corLinear(0.026, 0.031, 0.045),
  sombraDaNuvem: corLinear(0.013, 0.015, 0.023),
  cobertura: 0.44,
  densidade: 5,
  neblina: 0.0007,
  exposicao: 1.2,
  tom: { sombra: [0.9, 0.98, 1.12], luz: [1.05, 1.0, 0.92] },
};

export const CLIMAS_DA_AVENIDA = [TARDE_CLARA, CHUVA, NOITE];

/** Fim de tarde da pista de teste: sol baixo e quente, sombra comprida, céu azul do lado oposto. As cores estão em luz linear. */
export const FIM_DE_TARDE = {
  ...SECO_E_CLARO,
  id: 'fim-de-tarde', nome: 'Fim de tarde',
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

/** O clima pedido no endereço (`?clima=chuva`), ou o primeiro da lista. */
export function escolherClima(climas) {
  const pedido = new URLSearchParams(location.search).get('clima');
  return climas.find(({ id }) => id === pedido) ?? climas[0];
}
