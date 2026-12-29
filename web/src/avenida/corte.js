import { criarRegua } from '../pista/tracado.js';
import { subirSuave } from '../pista/relevo.js';

const NA_FAIXA_DO_MEIO = 0.05; //        m: tira mais estreita que isso não existe ali
const CHAO_ABAIXO_DA_RUA = 0.06;
const RELEVO_COMECA = 65; //             m depois da calçada: até ali o chão é rente à rua (as ruas do bairro)
const RELEVO_INTEIRO = 160;
const EMENDA_DA_PLANICIE = 180; //       m antes e depois da planície em que o chão plano vira relevo
const EMENDA_DO_MORRO = 90; //          m antes e depois do morro que chega perto
const BEIRA_DA_PLANICIE = 100; //        m, pro lado
const MORRO_CHEGA_EM = 130; //           m antes da boca do túnel em que a encosta vai fechando até a rua

/**
 * O corte atravessado da avenida: em cada ponto do percurso, as treze tiras de uma calçada à outra
 * (calçada, lateral, canteiro, pista central, BRT...), com as bordas em metros de lado e a altura.
 */
export function criarCorte(dados, regiao) {
  const { avenida, planicie, lerTabela } = dados;
  const [xs, zs, ys, chao, curvatura, ponte] = ['x', 'z', 'y', 'chao', 'curvatura', 'ponte'].map(lerTabela);
  const tiras = avenida.tiras.map((tira, i) => ({
    ...tira, numero: i,
    ...Object.fromEntries(['esquerda', 'direita', 'altoNaEsquerda', 'altoNaDireita', 'sobeNaEsquerda', 'sobeNaDireita', 'cortada', 'faixas'].map((nome) => [nome, lerTabela(`${nome}${i}`)])),
  }));
  const regua = criarRegua(montarPontos(), (avenida.pontos - 1) * avenida.passo, { isFechado: false });
  const tunel = marcarTuneis();

  function montarPontos() {
    return Array.from({ length: avenida.pontos }, (_, i) => {
      const [antes, depois] = [Math.max(0, i - 1), Math.min(avenida.pontos - 1, i + 1)];
      return {
        x: xs[i], y: ys[i], z: zs[i], s: i * avenida.passo,
        rumo: Math.atan2(xs[depois] - xs[antes], -(zs[depois] - zs[antes])),
        raio: 1 / Math.max(1e-5, Math.abs(curvatura[i])), lado: Math.sign(curvatura[i]) || 1,
      };
    });
  }

  function marcarTuneis() {
    const dentro = new Uint8Array(avenida.pontos);
    avenida.tuneis.forEach(({ de, ate }) => dentro.fill(1, de, ate + 1));
    return dentro;
  }

  /** As bordas de uma tira num lugar qualquer do percurso (não só nos pontos de 2 em 2 metros), em metros. */
  function medirTira(tira, s) {
    const onde = Math.max(0, Math.min(avenida.pontos - 1.001, s / avenida.passo));
    const i = Math.floor(onde);
    const f = onde - i;
    const ler = (tabela) => (tabela[i] * (1 - f) + tabela[i + 1] * f) / 100;
    return {
      esquerda: ler(tira.esquerda), direita: ler(tira.direita), altoNaEsquerda: ler(tira.altoNaEsquerda), altoNaDireita: ler(tira.altoNaDireita),
      sobeNaEsquerda: ler(tira.sobeNaEsquerda), sobeNaDireita: ler(tira.sobeNaDireita), isCortada: tira.cortada[f < 0.5 ? i : i + 1] === 1,
    };
  }

  /** Em que tira cai o lado `d`, e a altura do chão ali. `null` fora da avenida. */
  function acharTira(s, d) {
    for (const tira of tiras) {
      const medidas = medirTira(tira, s);
      const largura = medidas.direita - medidas.esquerda;
      if (largura > NA_FAIXA_DO_MEIO && d >= medidas.esquerda && d <= medidas.direita) return { tira, ...medidas, altura: medirAltura(medidas, d) };
    }
    return null;
  }

  /** O topo da tira, com o meio-fio subindo nos primeiros 15 cm de cada borda. */
  function medirAltura({ esquerda, direita, altoNaEsquerda, altoNaDireita, sobeNaEsquerda, sobeNaDireita }, d) {
    const f = (d - esquerda) / (direita - esquerda);
    const topo = altoNaEsquerda + (altoNaDireita - altoNaEsquerda) * f;
    const desceNaEsquerda = sobeNaEsquerda * Math.max(0, 1 - (d - esquerda) / 0.15);
    const desceNaDireita = sobeNaDireita * Math.max(0, 1 - (direita - d) / 0.15);
    return topo - desceNaEsquerda - desceNaDireita;
  }

  /** Até onde vai a calçada de cada lado. */
  function medirBeiras(s) {
    return { esquerda: medirTira(tiras[0], s).esquerda, direita: medirTira(tiras.at(-1), s).direita };
  }

  function lerNoPonto(tabela, s) {
    const onde = Math.max(0, Math.min(avenida.pontos - 1.001, s / avenida.passo));
    const i = Math.floor(onde);
    return tabela[i] + (tabela[i + 1] - tabela[i]) * (onde - i);
  }

  /** 0 longe, 1 na boca do túnel: ali o morro começa logo depois da calçada. */
  function medirChegadaDoMorro(s) {
    const ateABoca = Math.min(...avenida.tuneis.map(({ de, ate }) => Math.abs((de === 0 ? ate : de) * avenida.passo - s)));
    return 1 - subirSuave(0, MORRO_CHEGA_EM, ateABoca);
  }

  /** O chão depois da calçada: rente à rua até onde vão as ruas do bairro, e daí o relevo de verdade. */
  function lerAlturaDeFora(x, z, s, d) {
    const beiras = medirBeiras(s);
    const depoisDaCalcada = d < 0 ? beiras.esquerda - d : d - beiras.direita;
    const morro = medirChegadaDoMorro(s);
    const [comeca, acaba] = [RELEVO_COMECA + (3 - RELEVO_COMECA) * morro, RELEVO_INTEIRO + (34 - RELEVO_INTEIRO) * morro];
    const deSempre = Math.max(subirSuave(comeca, acaba, depoisDaCalcada), Math.min(1, lerNoPonto(ponte, s)));
    const naPlanicie = medirPlanicie(s);
    const ladoPlano = naPlanicie > 0 ? medirLadoPlano(s, d) : 0;
    const quantoDeRelevo = naPlanicie > 0 ? deSempre + (subirSuave(ladoPlano, ladoPlano + BEIRA_DA_PLANICIE, Math.abs(d)) - deSempre) * naPlanicie : deSempre;
    const rua = lerNoPonto(chao, s) - CHAO_ABAIXO_DA_RUA;
    return quantoDeRelevo > 0 ? rua + (regiao.lerAltura(x, z) - rua) * quantoDeRelevo : rua;
  }

  /** Até quantos metros de lado o chão é plano: 440, menos onde o morro chega mais perto. */
  function medirLadoPlano(s, d) {
    return planicie.morroPerto.reduce((limite, [de, ate, sinal, perto]) => {
      if (d * sinal <= 0 || s < de - EMENDA_DO_MORRO || s > ate + EMENDA_DO_MORRO) return limite;
      const quanto = Math.min(subirSuave(de - EMENDA_DO_MORRO, de, s), 1 - subirSuave(ate, ate + EMENDA_DO_MORRO, s));
      return limite + (perto - limite) * quanto;
    }, planicie.ladoAte);
  }

  /** 1 na planície do Recreio e da Barra, onde o mapa inteiro está desenhado e o chão é um plano só; 0 longe dela. */
  function medirPlanicie(s) {
    return Math.min(subirSuave(planicie.de - EMENDA_DA_PLANICIE, planicie.de - 20, s), 1 - subirSuave(planicie.ate + 20, planicie.ate + EMENDA_DA_PLANICIE, s));
  }

  /** O vão de viaduto em que cai este metro, com rua passando embaixo; undefined fora deles. */
  function acharVao(s) {
    return planicie.vaos.find(([de, ate]) => s >= de && s < ate);
  }

  return { regua, tiras, tunel, medirPlanicie, acharVao, lerTipoDoChao: dados.partes.lerChao, medirTira, acharTira, medirBeiras, lerAlturaDeFora, lerPonte: (s) => lerNoPonto(ponte, s), lerChao: (s) => lerNoPonto(chao, s) };
}
