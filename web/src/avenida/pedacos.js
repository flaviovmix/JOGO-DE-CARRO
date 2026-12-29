import { Group } from 'three';

const PONTOS_POR_PEDACO = 120; //         240 m de avenida
const ORCAMENTO = 3.2; //                 ms por quadro montando pedaço novo
const PLANTA_CHEIA_ATE = 330; //          m: mais longe que isso a árvore usa a versão com menos folha

/**
 * A avenida nasce por pedaços na frente do carro e some atrás. `oficinas` é a lista de quem monta cada parte de
 * um pedaço: cada uma recebe { de, ate, origem, s } e devolve malhas (ou nada). Uma oficina por vez, sem passar do
 * orçamento de tempo do quadro.
 */
export function criarPedacos(cena, regua, oficinas, { naFrente, atras }) {
  const total = Math.ceil((regua.pontos.length - 1) / PONTOS_POR_PEDACO);
  const vivos = new Map();
  const fila = [];

  function marcarNecessarios(s) {
    const [de, ate] = [s - atras, s + naFrente].map((metros) => Math.floor(metros / (PONTOS_POR_PEDACO * regua.passo)));
    const precisa = new Set();
    for (let i = Math.max(0, de); i <= Math.min(total - 1, ate); i += 1) precisa.add(i);
    [...vivos.keys()].filter((i) => !precisa.has(i)).forEach(derrubar);
    // Primeiro o que está mais perto do carro.
    const centro = s / (PONTOS_POR_PEDACO * regua.passo);
    [...precisa].filter((i) => !vivos.has(i)).sort((a, b) => Math.abs(a - centro) - Math.abs(b - centro)).forEach(comecar);
  }

  function comecar(i) {
    const de = i * PONTOS_POR_PEDACO;
    const ate = Math.min(regua.pontos.length - 1, de + PONTOS_POR_PEDACO);
    const { x, y, z, s } = regua.pontos[Math.floor((de + ate) / 2)];
    const grupo = new Group();
    grupo.position.set(x, y, z);
    cena.add(grupo);
    const pedaco = { numero: i, grupo, s, passos: oficinas.map((oficina) => () => oficina({ de, ate, origem: { x, y, z }, s, numero: i })) };
    vivos.set(i, pedaco);
    fila.push(pedaco);
  }

  function derrubar(i) {
    const { grupo } = vivos.get(i);
    cena.remove(grupo);
    grupo.traverse((peca) => {
      if (peca.isInstancedMesh) peca.dispose();
      if (peca.geometry && !peca.userData.isGeometriaDividida) peca.geometry.dispose();
    });
    vivos.delete(i);
    const naFila = fila.findIndex((pedaco) => pedaco.numero === i);
    if (naFila >= 0) fila.splice(naFila, 1);
  }

  function montarUmPasso() {
    const pedaco = fila[0];
    const passo = pedaco.passos.shift();
    const malhas = [passo()].flat().filter(Boolean);
    if (malhas.length) pedaco.grupo.add(...malhas);
    if (!pedaco.passos.length) fila.shift();
  }

  /** A cada quadro: vê o que falta e monta um pouco. */
  function acompanhar(s) {
    marcarNecessarios(s);
    const comeco = performance.now();
    while (fila.length && performance.now() - comeco < ORCAMENTO) montarUmPasso();
    vivos.forEach(({ grupo, s: meio }) => grupo.traverse((peca) => {
      if (peca.userData.versao) peca.visible = (peca.userData.versao === 'perto') === (Math.abs(meio - s) < PLANTA_CHEIA_ATE);
    }));
  }

  /** Pro carregamento: monta tudo o que falta, devolvendo o controle entre um passo e outro. */
  async function montarTudo(s, aoAvancar, respirar) {
    marcarNecessarios(s);
    const quantos = fila.reduce((soma, { passos }) => soma + passos.length, 0) || 1;
    let feitos = 0;
    while (fila.length) {
      montarUmPasso();
      feitos += 1;
      if (feitos % 4 === 0) { aoAvancar(Math.min(1, feitos / quantos)); await respirar(); }
    }
  }

  return { acompanhar, montarTudo, lerGrupos: () => [...vivos.values()].map(({ grupo }) => grupo), quantosFaltam: () => fila.length };
}
