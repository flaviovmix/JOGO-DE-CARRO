import { Object3D } from 'three';
import { emMetros } from '../coisas-do-mapa.js';
import { criarFrotaAndando } from '../frota-andando.js';
import { criarSorteio } from '../repetir.js';
import { criarQuemEspera } from './quem-espera.js';

const ALCANCE = 950; //       m do jogador: rua mais longe que isso fica sem carro
const TROCA_A_CADA = 150; //  m andados até conferir de novo que ruas estão perto
const METROS_POR_CARRO = 46;
const VELOCIDADE = [10, 16];
const FAIXA = 3.4;
const ACIMA = 0.03;
const ESCONDIDO = -300;
const ESPALHA = 0.618; //     cada carro novo de uma rua cai no maior buraco que os outros deixaram
const LUGAR_LIVRE = 13; //    m sem ninguém pra um carro poder aparecer
const TENTATIVAS = 6;

/**
 * Os carros das ruas em volta da avenida: a Ayrton Senna por baixo do viaduto, a Luís Carlos Prestes, a Salvador Allende. São
 * sempre os mesmos carros: quem chega no fim de uma rua, ou fica pra trás, aparece noutra que está chegando.
 */
export function criarTransitoDasRuas({ planicie }, nivel, frota, { carrosNoTransito }) {
  const sorteio = criarSorteio(911);
  const rotas = planicie.rotas.map(({ p, l, f, s }, numero) => ({ ...medirRota(emMetros(p), Math.max(1, Math.min(f, Math.floor((l / 10 - 0.6) / FAIXA)))), s, numero, nascidos: 0 }));
  const { grupo, pousar, atualizar, aplicar } = criarFrotaAndando(frota, carrosNoTransito, sorteio);
  const carros = Array.from({ length: carrosNoTransito }, () => ({ rota: null, andado: 0, lado: 0, velocidade: 0, parado: 0, rapidez: VELOCIDADE[0] + sorteio() * (VELOCIDADE[1] - VELOCIDADE[0]) }));
  const { escolherVelocidade } = criarQuemEspera(rotas, planicie.cruzamentos, carros);
  const boneco = new Object3D();
  let [repartidoEm, perto] = [null, []];

  function animar(s, dt) {
    if (repartidoEm === null || Math.abs(s - repartidoEm) > TROCA_A_CADA) repartir(s);
    if (!grupo.visible) return;
    carros.forEach((carro, i) => {
      if (carro.rota) andar(carro, dt);
      else aparecerNoComeco(carro);
      pousarNaRua(carro, i);
    });
    atualizar();
  }

  function andar(carro, dt) {
    carro.velocidade = escolherVelocidade(carro, dt);
    carro.andado += carro.velocidade * dt;
    if (carro.andado >= carro.rota.comprimento) carro.rota = null;
  }

  function pousarNaRua({ rota, andado, lado }, i) {
    if (rota) {
      const { x, z, rumo } = posicionar(rota, andado, lado);
      boneco.position.set(x, nivel + ACIMA, z);
      boneco.rotation.y = -rumo;
    } else boneco.position.y = ESCONDIDO;
    boneco.updateMatrix();
    pousar(i, boneco.matrix);
  }

  /** Dá uma rua de perto pra cada carro que ficou sem, até a rua ter carro de sobra. */
  function repartir(s) {
    repartidoEm = s;
    perto = rotas.filter((rota) => Math.abs(rota.s - s) < ALCANCE);
    carros.forEach((carro) => { if (!perto.includes(carro.rota)) carro.rota = null; });
    grupo.visible = perto.length > 0;
    if (!perto.length) return;
    carros.filter(({ rota }) => !rota).slice(0, Math.max(0, medirQuantosCabem() - contarNaRua())).forEach((carro) => {
      for (let i = 0; i < TENTATIVAS && !carro.rota; i += 1) {
        const { rota, lado } = sortearRua();
        rota.nascidos += 1;
        ocupar(carro, rota, lado, ((rota.nascidos * ESPALHA) % 1) * rota.comprimento);
      }
    });
  }

  function aparecerNoComeco(carro) {
    if (contarNaRua() >= medirQuantosCabem()) return;
    const { rota, lado } = sortearRua();
    ocupar(carro, rota, lado, 0);
  }

  function ocupar(carro, rota, lado, andado) {
    const isOcupado = carros.some((outro) => outro.rota === rota && outro.lado === lado && Math.abs(outro.andado - andado) < LUGAR_LIVRE);
    if (!isOcupado) Object.assign(carro, { rota, lado, andado, velocidade: carro.rapidez, parado: 0 });
  }

  function medirQuantosCabem() {
    return Math.min(carros.length, Math.round(perto.reduce((soma, { comprimento, faixas }) => soma + comprimento * faixas, 0) / METROS_POR_CARRO));
  }

  function contarNaRua() {
    return carros.reduce((soma, { rota }) => soma + (rota ? 1 : 0), 0);
  }

  /** Rua comprida e de mais faixas recebe mais carro. */
  function sortearRua() {
    let onde = sorteio() * perto.reduce((soma, { comprimento, faixas }) => soma + comprimento * faixas, 0);
    const rota = perto.find(({ comprimento, faixas }) => { onde -= comprimento * faixas; return onde <= 0; }) ?? perto[0];
    return { rota, lado: (Math.floor(sorteio() * rota.faixas) - (rota.faixas - 1) / 2) * FAIXA };
  }

  return { grupo, animar, aplicar };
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
