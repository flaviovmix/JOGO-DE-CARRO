import { Object3D } from 'three';
import { emMetros } from '../coisas-do-mapa.js';
import { criarFrotaAndando } from '../frota-andando.js';
import { criarSorteio } from '../repetir.js';

const ALCANCE = 950; //       m do jogador: rua mais longe que isso fica sem carro
const TROCA_A_CADA = 150; //  m andados até conferir de novo que ruas estão perto
const METROS_POR_CARRO = 46;
const VELOCIDADE = [11, 19];
const FAIXA = 3.4;
const ACIMA = 0.03;
const ESCONDIDO = -300;
const ESPALHA = 0.618; //     cada carro novo de uma rua cai no maior buraco que os outros deixaram

/**
 * Os carros das ruas em volta da avenida: a Ayrton Senna por baixo do viaduto, a Luís Carlos Prestes, a Salvador Allende. São
 * sempre os mesmos carros: quando uma rua fica pra trás, os dela passam pras que estão chegando.
 */
export function criarTransitoDasRuas({ planicie }, nivel, frota, { carrosNoTransito }) {
  const sorteio = criarSorteio(911);
  const rotas = planicie.rotas.map(({ p, l, f, s }) => ({ ...medirRota(emMetros(p), Math.max(1, Math.min(f, Math.floor((l / 10 - 0.6) / FAIXA)))), s, corrido: 0, nascidos: 0, rapidez: VELOCIDADE[0] + sorteio() * (VELOCIDADE[1] - VELOCIDADE[0]) }));
  const { grupo, pousar, atualizar, aplicar } = criarFrotaAndando(frota, carrosNoTransito, sorteio);
  const carros = Array.from({ length: carrosNoTransito }, () => ({ rota: null }));
  const boneco = new Object3D();
  let repartidoEm = null;

  function animar(s, dt) {
    if (repartidoEm === null || Math.abs(s - repartidoEm) > TROCA_A_CADA) repartir(s);
    if (!grupo.visible) return;
    rotas.forEach((rota) => { rota.corrido += rota.rapidez * dt; });
    carros.forEach((carro, i) => {
      if (carro.rota) andar(carro);
      else boneco.position.y = ESCONDIDO;
      boneco.updateMatrix();
      pousar(i, boneco.matrix);
    });
    atualizar();
  }

  /** Na mesma rua todos andam na mesma velocidade: nenhum atravessa o outro. */
  function andar({ rota, saiu, lado }) {
    const { x, z, rumo } = posicionar(rota, (saiu + rota.corrido) % rota.comprimento, lado);
    boneco.position.set(x, nivel + ACIMA, z);
    boneco.rotation.y = -rumo;
  }

  /** Dá uma rua de perto pra cada carro que ficou sem, até a rua ter carro de sobra. */
  function repartir(s) {
    repartidoEm = s;
    const perto = rotas.filter((rota) => Math.abs(rota.s - s) < ALCANCE);
    const metros = perto.reduce((soma, { comprimento, faixas }) => soma + comprimento * faixas, 0);
    let faltam = Math.min(carros.length, Math.round(metros / METROS_POR_CARRO));
    carros.forEach((carro) => { if (perto.includes(carro.rota)) faltam -= 1; else carro.rota = null; });
    carros.filter(({ rota }) => !rota).slice(0, Math.max(0, faltam)).forEach((carro) => Object.assign(carro, nascer(perto, metros, sorteio)));
    grupo.visible = perto.length > 0;
  }

  return { grupo, animar, aplicar };
}

function nascer(rotas, metros, sorteio) {
  let onde = sorteio() * metros;
  const rota = rotas.find(({ comprimento, faixas }) => { onde -= comprimento * faixas; return onde <= 0; }) ?? rotas[0];
  const faixa = Math.floor(sorteio() * rota.faixas);
  rota.nascidos += 1;
  return { rota, lado: (faixa - (rota.faixas - 1) / 2) * FAIXA, saiu: ((rota.nascidos * ESPALHA) % 1) * rota.comprimento };
}

function medirRota(pontos, faixas) {
  const andados = [0];
  pontos.slice(1).forEach((ponto, i) => andados.push(andados[i] + ponto.distanceTo(pontos[i])));
  return { pontos, andados, comprimento: andados.at(-1), faixas };
}

function posicionar({ pontos, andados }, andado, lado) {
  let [a, b] = [0, andados.length - 1];
  while (b - a > 1) { const meio = (a + b) >> 1; if (andados[meio] <= andado) a = meio; else b = meio; }
  const f = (andado - andados[a]) / Math.max(0.01, andados[b] - andados[a]);
  const [de, ate] = [pontos[a], pontos[b]];
  const tamanho = de.distanceTo(ate) || 1;
  const [dx, dz] = [(ate.x - de.x) / tamanho, (ate.y - de.y) / tamanho];
  return { x: de.x + (ate.x - de.x) * f - dz * lado, z: de.y + (ate.y - de.y) * f + dx * lado, rumo: Math.atan2(dx, -dz) };
}
