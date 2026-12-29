/** Onde se dirige. A avenida é o jogo; `?lugar=pista` no endereço abre a pista de teste. */
const LUGARES = {
  async avenida(aoAvancar) {
    const { criarLugarDaAvenida } = await import('./avenida/lugar-da-avenida.js');
    return criarLugarDaAvenida(aoAvancar);
  },
  async pista() {
    const [{ criarLugarDaPista }, { PISTA_DE_TESTE }] = await Promise.all([import('./pistas/lugar-da-pista.js'), import('./pistas/pista-de-teste.js')]);
    return criarLugarDaPista(PISTA_DE_TESTE);
  },
};

export function escolherLugar(aoAvancar) {
  const pedido = new URLSearchParams(location.search).get('lugar') ?? '';
  return (Object.hasOwn(LUGARES, pedido) ? LUGARES[pedido] : LUGARES.avenida)(aoAvancar);
}
