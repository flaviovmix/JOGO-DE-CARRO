/**
 * A altura do chão em qualquer lugar: colado na pista perto dela, campo no meio e morro ao longe
 * (as contas de pecas/faz_a_pista.py). Guarda uma grade pronta, que serve pro desenho e pra física.
 */
const CHAO_ABAIXO_DA_ESTRADA = 0.06;
const ANGULO_DE_OURO = 2.39996;

export function criarRelevo(pista, tracado) {
  const grade = criarGrade(tracado, pista.relevo);
  const bordaDura = pista.meiaLargura + pista.larguraDaZebra;
  preencherGrade();

  function preencherGrade() {
    for (let coluna = 0; coluna < grade.colunas; coluna += 1) {
      for (let linha = 0; linha < grade.linhas; linha += 1) {
        const [x, z] = [grade.x0 + coluna * grade.passo, grade.z0 + linha * grade.passo];
        const perto = tracado.localizar(x, z);
        const i = coluna * grade.linhas + linha;
        grade.distancias[i] = perto.distancia;
        grade.alturas[i] = medirAlturaDoChao(pista, perto, x, z);
      }
    }
  }

  /** Altura da grade entre quatro pontos. */
  function lerGrade(x, z) {
    const c = limitar((x - grade.x0) / grade.passo, 0, grade.colunas - 1.001);
    const l = limitar((z - grade.z0) / grade.passo, 0, grade.linhas - 1.001);
    const [c0, l0] = [Math.floor(c), Math.floor(l)];
    const [fc, fl] = [c - c0, l - l0];
    const ler = (coluna, linha) => grade.alturas[coluna * grade.linhas + linha];
    const antes = ler(c0, l0) * (1 - fl) + ler(c0, l0 + 1) * fl;
    const depois = ler(c0 + 1, l0) * (1 - fl) + ler(c0 + 1, l0 + 1) * fl;
    return antes * (1 - fc) + depois * fc;
  }

  /** O que a roda sente em (x, z): `lugar` é a resposta do `localizar` do traçado pro mesmo ponto. */
  function lerAltura(x, z, lugar) {
    const longeDoMeio = lugar.distancia;
    if (longeDoMeio <= bordaDura) return lugar.y;
    if (isNaArea(pista, lugar)) return 0;
    const f = limitar((longeDoMeio - bordaDura) / 2, 0, 1);
    return lugar.y * (1 - f) + lerGrade(x, z) * f;
  }

  return { grade, lerAltura, lerGrade };
}

export function isNaArea({ area }, { s, d }) {
  return Boolean(area) && s >= area.s[0] && s <= area.s[1] && d >= area.d[0] && d <= area.d[1];
}

function criarGrade(tracado, { sobraEmVolta, passo }) {
  const xs = tracado.pontos.map(({ x }) => x);
  const zs = tracado.pontos.map(({ z }) => z);
  const x0 = Math.min(...xs) - sobraEmVolta;
  const z0 = Math.min(...zs) - sobraEmVolta;
  const colunas = Math.ceil((Math.max(...xs) + sobraEmVolta - x0) / passo) + 1;
  const linhas = Math.ceil((Math.max(...zs) + sobraEmVolta - z0) / passo) + 1;
  return { x0, z0, passo, colunas, linhas, alturas: new Float32Array(colunas * linhas), distancias: new Float32Array(colunas * linhas) };
}

function medirAlturaDoChao({ relevo, area }, perto, x, z) {
  const juntoDaPista = 1 - subirSuave(relevo.igualAPistaAte, relevo.igualAPistaAte + relevo.soltaDaPistaEm, perto.distancia);
  const morro = relevo.alturaDosMorros * subirSuave(relevo.morrosComecamA, relevo.morrosCheiosA, perto.distancia) * ondular(relevo.ondas, x, z);
  const campo = juntoDaPista * (perto.y - CHAO_ABAIXO_DA_ESTRADA) + (1 - juntoDaPista) * morro;
  const naArea = 1 - subirSuave(0, 8, medirDistanciaAteAArea(area, x, z));
  return campo * (1 - naArea) - naArea * CHAO_ABAIXO_DA_ESTRADA;
}

/** A área fica colada na reta da largada, que corre no eixo -z: aqui `s` é -z e `d` é x. */
export function medirDistanciaAteAArea(area, x, z) {
  if (!area) return Infinity;
  const foraNoComprimento = Math.max(area.s[0] + z, -z - area.s[1], 0);
  const foraNoLado = Math.max(area.d[0] - x, x - area.d[1], 0);
  return Math.hypot(foraNoComprimento, foraNoLado);
}

/** De 0,25 a 1: soma de ondas, cada uma num rumo, as compridas bem mais altas que as curtas. */
function ondular(ondas, x, z) {
  let soma = 0;
  let maior = 0;
  ondas.forEach(({ comprimento, fase }, i) => {
    const rumo = i * ANGULO_DE_OURO;
    const altura = (comprimento / ondas[0].comprimento) ** 1.6;
    soma += altura * Math.sin((2 * Math.PI * (x * Math.sin(rumo) - z * Math.cos(rumo))) / comprimento + fase);
    maior += altura;
  });
  return 0.25 + 0.75 * ((soma / maior + 1) / 2);
}

export function subirSuave(de, ate, valor) {
  const f = limitar((valor - de) / (ate - de), 0, 1);
  return f * f * (3 - 2 * f);
}

export function limitar(valor, menor, maior) {
  return Math.max(menor, Math.min(maior, valor));
}
