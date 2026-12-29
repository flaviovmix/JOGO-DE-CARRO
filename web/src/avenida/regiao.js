/** A geografia em volta: a altura do terreno de verdade e o tipo de chão, em qualquer lugar da região. */
export function criarRegiao({ avenida, relevo, cobertura }) {
  const { x0, z0, passo, colunas, linhas } = avenida.relevo;
  const chao = avenida.cobertura;
  if (relevo.length !== colunas * linhas) throw new Error('o relevo da região veio com o tamanho errado');

  function lerPonto(coluna, linha) {
    return relevo[Math.max(0, Math.min(linhas - 1, linha)) * colunas + Math.max(0, Math.min(colunas - 1, coluna))] / 10;
  }

  function lerAltura(x, z) {
    const c = Math.max(0, Math.min(colunas - 1.001, (x - x0) / passo));
    const l = Math.max(0, Math.min(linhas - 1.001, (z - z0) / passo));
    const [c0, l0] = [Math.floor(c), Math.floor(l)];
    const [fc, fl] = [c - c0, l - l0];
    const emCima = lerPonto(c0, l0) * (1 - fc) + lerPonto(c0 + 1, l0) * fc;
    const embaixo = lerPonto(c0, l0 + 1) * (1 - fc) + lerPonto(c0 + 1, l0 + 1) * fc;
    return emCima * (1 - fl) + embaixo * fl;
  }

  /** 'nada', 'grama', 'mata', 'agua', 'predio', 'rua'... (a lista está no avenida.json). */
  function lerTipo(x, z) {
    const coluna = Math.floor((x - chao.x0) / chao.passo);
    const linha = Math.floor((z - chao.z0) / chao.passo);
    if (coluna < 0 || linha < 0 || coluna >= cobertura.colunas || linha >= cobertura.linhas) return 'agua';
    return chao.tipos[Math.round(cobertura.tons[linha * cobertura.colunas + coluna] / chao.tomPorTipo)] ?? 'nada';
  }

  return { x0, z0, passo, colunas, linhas, lerPonto, lerAltura, lerTipo };
}
