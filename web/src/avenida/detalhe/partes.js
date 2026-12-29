const METROS_DO_PEDACO = 240;
const ADIANTE = 2600; //   m à frente do carro com a parte já pedida: a 250 km/h dá mais de meio minuto pra ela chegar
const ATRAS = 900;
const CONFERE_A_CADA = 60; // m

/**
 * O detalhe do que há em volta da avenida vem em partes de 2,4 km (dados/avenida/detalhe/NN.json e NN.png), e cada uma só é
 * buscada quando o carro se aproxima. `buscarParte(numero)` devolve { conteudo, imagem }.
 */
export function criarPartes(planicie, buscarParte) {
  const { tom, tipos } = planicie.chao;
  const prontas = new Map();
  const pedidos = new Map();
  const ouvintes = [];
  let conferidoEm = null;

  function acharParte(s) {
    return planicie.partes.findIndex(({ de, ate }) => s >= de && s < ate);
  }

  function pedir(numero) {
    if (!pedidos.has(numero)) pedidos.set(numero, buscarParte(numero).then(({ conteudo, imagem }) => guardar(numero, conteudo, imagem)));
    return pedidos.get(numero);
  }

  function guardar(numero, { chao, pedacos }, imagem) {
    const parte = { numero, pedacos, ...chao, ...imagem };
    prontas.set(numero, parte);
    ouvintes.forEach((ouvir) => ouvir(parte));
  }

  function listarPerto(s) {
    return planicie.partes.flatMap(({ de, ate }, numero) => (ate > s - ATRAS && de < s + ADIANTE ? [numero] : []));
  }

  /** Antes de montar o cenário num lugar: espera as partes de lá. */
  function garantir(s) {
    return Promise.all(listarPerto(s).map(pedir));
  }

  /** A cada quadro: pede as partes que estão chegando, sem esperar por elas. Se uma falhar, tenta de novo mais à frente. */
  function adiantar(s) {
    if (conferidoEm !== null && Math.abs(s - conferidoEm) < CONFERE_A_CADA) return;
    conferidoEm = s;
    listarPerto(s).forEach((numero) => pedir(numero).catch(() => pedidos.delete(numero)));
  }

  /** `ouvir` recebe cada parte que chega; as que já chegaram, na hora. */
  function aoChegar(ouvir) {
    ouvintes.push(ouvir);
    prontas.forEach((parte) => ouvir(parte));
  }

  /** O que há num pedaço de 240 m; undefined onde o mapa não diz nada. */
  function pegarPedaco(numero) {
    return prontas.get(acharParte(numero * METROS_DO_PEDACO))?.pedacos[numero];
  }

  /** O pedaço pode ser montado? Fora da planície sempre pode; dentro, só com a parte dele na mão. */
  function isPronto(numero) {
    const parte = acharParte(numero * METROS_DO_PEDACO);
    return parte < 0 || prontas.has(parte);
  }

  /** O tipo de chão num ponto, ou null onde ninguém sabe: 'asfalto', 'calcada', 'grama', 'predio', 'agua', 'nada'. */
  function lerChao(x, z, s) {
    const parte = prontas.get(acharParte(s));
    if (!parte) return null;
    const [coluna, linha] = [Math.floor(x - parte.x0), Math.floor(z - parte.z0)];
    if (coluna < 0 || linha < 0 || coluna >= parte.colunas || linha >= parte.linhas) return null;
    return tipos[Math.round(parte.tons[linha * parte.colunas + coluna] / tom)] ?? 'nada';
  }

  return { garantir, adiantar, aoChegar, pegarPedaco, isPronto, lerChao };
}
