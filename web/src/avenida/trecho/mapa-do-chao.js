/**
 * O tipo de chão do trecho, de metro em metro (trecho.png): é por ele que a roda sabe se está no asfalto do estacionamento,
 * na calçada ou na grama, e que a árvore sorteada sabe onde não nasce. Fora do trecho devolve null.
 */
export function criarMapaDoChao({ trecho, chaoDoTrecho }, medirTrecho) {
  const { x0, z0, tom, tipos } = trecho.chao;
  const { colunas, linhas, tons } = chaoDoTrecho;

  function ler(x, z, s) {
    if (medirTrecho(s) < 1) return null;
    const [coluna, linha] = [Math.floor(x - x0), Math.floor(z - z0)];
    if (coluna < 0 || linha < 0 || coluna >= colunas || linha >= linhas) return null;
    return tipos[Math.round(tons[linha * colunas + coluna] / tom)] ?? 'nada';
  }

  return { ler };
}
