import { Color, Vector3 } from 'three';

const corLinear = (r, g, b) => new Color().setRGB(r, g, b);

/** Rumo e altura do sol em graus, contados do -z: 0 é em frente na largada da pista e o norte na avenida; 90 é à direita, o leste. */
function apontarSol(rumo, altura) {
  const [r, a] = [rumo, altura].map((graus) => (graus * Math.PI) / 180);
  return new Vector3(Math.sin(r) * Math.cos(a), Math.sin(a), -Math.cos(r) * Math.cos(a));
}

/** O que a luz do dia dispensa: nenhuma lâmpada acesa. */
const TUDO_APAGADO = { lampadas: 0, janelas: 0, farol: 0, letreiros: 0, luzNoAr: 0, solNoAr: 0, brilho: 0.075, gotaClara: 0.27, temSombraDePerto: true };

/**
 * Tarde de céu azul com nuvem branca, sol atrás do ombro de quem vai pra Zona Sul: ilumina as fachadas e a Pedra da Gávea.
 * `naChuva` é o que muda com a água caindo ou a rua molhada: o sol continua, entre nuvens mais carregadas.
 */
const DIA = {
  ...TUDO_APAGADO,
  id: 'dia', nome: 'Dia', ceu: 'dia',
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
  solNoAr: 0.02,
  tom: { sombra: [0.99, 1.0, 1.02], luz: [1.02, 1.0, 0.965] },
  naChuva: {
    ceu: 'dia-de-chuva',
    luzDoSol: 5.0,
    alto: corLinear(0.115, 0.26, 0.53),
    horizonte: corLinear(0.74, 0.79, 0.82),
    horizonteOposto: corLinear(0.46, 0.58, 0.71),
    sombraDaNuvem: corLinear(0.36, 0.4, 0.47),
    cobertura: 0.49,
    neblina: 0.0003,
    solNoAr: 0.027,
    brilho: 0.1,
    gotaClara: 0.62,
    tom: { sombra: [0.95, 0.99, 1.05], luz: [1.03, 1.0, 0.95] },
  },
};

/** Noite de lua entre nuvens: poste, janela, farol e letreiro acesos. Molhada, a rua devolve tudo isso. */
const NOITE = {
  ...TUDO_APAGADO,
  id: 'noite', nome: 'Noite', ceu: 'noite',
  lampadas: 1.15, janelas: 1, farol: 1, letreiros: 1.5, luzNoAr: 0.1, brilho: 0.17,
  temSombraDePerto: false, //                                  a da lua mal se vê e custa 1 ms por quadro: fica a mancha embaixo do carro
  direcaoDoSol: apontarSol(40, 52), //                         à noite quem faz as vezes do sol é a lua
  corDoSol: corLinear(0.026, 0.034, 0.054),
  luzDoSol: 5,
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
  naChuva: { neblina: 0.0011, luzNoAr: 0.14 },
};

export const HORAS_DA_AVENIDA = [DIA, NOITE];

/** Fim de tarde da pista de teste: sol baixo e quente, sombra comprida, céu azul do lado oposto. Ali não chove. As cores estão em luz linear. */
export const FIM_DE_TARDE = {
  ...TUDO_APAGADO,
  id: 'fim-de-tarde', nome: 'Fim de tarde', ceu: 'fim-de-tarde',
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
