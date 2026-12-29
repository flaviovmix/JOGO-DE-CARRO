/** O que a roda sente em cada tipo de chão em volta da avenida; o que não está aqui é grama. */
const SENTE = { asfalto: 'asfalto', calcada: 'calcada' };
const PISTA_LARGA = 1.5; //   m: canteiro mais estreito que isso é separador de concreto

/** O que a roda sente na avenida, no mesmo formato do chão da pista de teste. */
export function criarChaoDaAvenida({ regua, acharTira, lerAlturaDeFora, lerTipoDoChao }) {
  function sentir(x, z, dica = null) {
    const lugar = regua.localizar(x, z, dica);
    const naTira = acharTira(lugar.s, lugar.d);
    if (!naTira) return { altura: lerAlturaDeFora(x, z, lugar.s, lugar.d), tipo: SENTE[lerTipoDoChao(x, z, lugar.s)] ?? 'grama', lugar };
    return { altura: lugar.y + naTira.altura, tipo: descobrirTipo(naTira), lugar };
  }

  return { sentir };
}

function descobrirTipo({ tira, esquerda, direita, isCortada }) {
  if (tira.tipo === 'pista' || tira.tipo === 'brt' || isCortada) return 'asfalto';
  if (tira.tipo === 'calcada' || direita - esquerda < PISTA_LARGA) return 'calcada';
  return 'grama';
}
