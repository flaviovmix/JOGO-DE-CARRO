import { isNaArea } from './relevo.js';

/** Junta o traçado e o relevo numa pergunta só: o que a roda sente neste lugar? */
export function criarChao(pista, tracado, relevo) {
  function sentir(x, z, dica = null) {
    const lugar = tracado.localizar(x, z, dica);
    return { altura: relevo.lerAltura(x, z, lugar), tipo: descobrirTipo(lugar), lugar };
  }

  function descobrirTipo(lugar) {
    if (lugar.distancia <= pista.meiaLargura || isNaArea(pista, lugar)) return 'asfalto';
    const isNaZebra = lugar.distancia <= pista.meiaLargura + pista.larguraDaZebra && tracado.amostrar(lugar.s).raio <= pista.zebraAteORaio;
    return isNaZebra ? 'zebra' : 'grama';
  }

  return { sentir };
}
