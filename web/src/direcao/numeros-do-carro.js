/**
 * Os números que decidem como o carro anda. Foram acertados até as medidas baterem com as do carro
 * de fliperama que o Flávio aprovou no jogo original (qa/mede-a-direcao.mjs mostra as duas lado a lado).
 * Metros, segundos e radianos; força sempre dividida pelo peso do carro (vira aceleração).
 */
export const GRAVIDADE = 9.8;

export const MOTOR = {
  tracao: 7.5, //        m/s²: o máximo que o pneu põe no chão na arrancada
  potencia: 45.2, //     dividida pela velocidade (elevada à queda), dá a aceleração
  queda: 0.6,
  arrasto: 0.00055, //    vento: cresce com o quadrado da velocidade
  rolagem: 0.15,
  freioMotor: 1.1, //    soltou o acelerador, o motor segura um pouco
  re: { aceleracao: 6, maxima: 12 },
};

export const FREIO = { forca: 21.3, naFrente: 0.58, deMao: 7 };

export const PNEU = {
  aderenciaDaFrente: 2.38,
  aderenciaDeTras: 2.7, //   mais que a da frente: o carro não roda sozinho com o volante todo
  rigidez: 11,
  forma: 1.35,
  deMaoSobra: 0.34, //        quanto o pneu de trás ainda segura de lado com o freio de mão puxado
};

export const VOLANTE = {
  maximo: 0.59, //             radianos, parado
  noRapido: 0.2,
  rapidoEm: 45, //             m/s
  sobePorSegundo: 6,
  voltaPorSegundo: 9,
  contraEsterco: 0.55, //      a roda da frente ajuda a sair da derrapada
};

export const CHASSI = { eixoDaFrente: 1.35, eixoDeTras: 1.29, bitola: 1.62, giro: 1.55 };

export const TURBO = { empurrao: 9, ate: 290 / 3.6, dura: 3, enche: 10 };

/** O que cada chão devolve: aderência, freio e quanto ele segura o carro. */
export const CHAOS = {
  asfalto: { aderencia: 1, segura: 0 },
  zebra: { aderencia: 0.96, segura: 0 },
  calcada: { aderencia: 0.9, segura: 0.02 },
  grama: { aderencia: 0.52, segura: 0.16 },
};
