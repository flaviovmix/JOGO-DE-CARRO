import { Color, Group, InstancedMesh, Object3D } from 'three';
import { emMetros } from '../coisas-do-mapa.js';
import { criarSorteio } from '../repetir.js';

const CORES = [0xf0f1f1, 0xf0f1f1, 0xc9cdd0, 0xb4b9bd, 0x8f9498, 0x24262a, 0x34383d, 0xe8a91c, 0x7a1519, 0x1d3f6b]; // o amarelo é o táxi
const METROS_POR_CARRO = 46;
const ALCANCE = 950; // m do jogador: mais longe que isso ninguém anda
const VELOCIDADE = [11, 19];
const FAIXA = 3.4;
const ACIMA = 0.03;

/** Os carros das outras ruas do trecho: a Ayrton Senna por baixo do viaduto, a Luís Carlos Prestes, as alças. */
export function criarTransitoDoTrecho({ trecho }, nivel, pecasDoCarro, { carrosNoTransito }) {
  const sorteio = criarSorteio(911);
  const rotas = trecho.rotas.map(({ p, l, f }) => medirRota(emMetros(p), Math.max(1, Math.min(f, Math.floor((l / 10 - 0.6) / FAIXA)))));
  const metros = rotas.reduce((soma, { comprimento, faixas }) => soma + comprimento * faixas, 0);
  const quantos = Math.min(Math.round(metros / METROS_POR_CARRO), carrosNoTransito);
  const carros = Array.from({ length: quantos }, () => nascer(rotas, metros, sorteio));
  const malhas = pecasDoCarro.map(([geometria, material]) => new InstancedMesh(geometria, material, quantos));
  const cor = new Color();
  carros.forEach((_, i) => malhas[0].setColorAt(i, cor.setHex(CORES[Math.floor(sorteio() * CORES.length)])));
  malhas.forEach((malha) => { malha.frustumCulled = false; malha.castShadow = true; });
  const grupo = new Group();
  grupo.add(...malhas);
  const boneco = new Object3D();
  const meio = (trecho.de + trecho.ate) / 2;

  function animar(s, dt) {
    grupo.visible = Math.abs(s - meio) < (trecho.ate - trecho.de) / 2 + ALCANCE;
    if (!grupo.visible) return;
    carros.forEach((carro, i) => {
      carro.andado = (carro.andado + carro.rapidez * dt) % carro.rota.comprimento;
      const { x, z, rumo } = posicionar(carro.rota, carro.andado, carro.lado);
      boneco.position.set(x, nivel + ACIMA, z);
      boneco.rotation.y = -rumo;
      boneco.updateMatrix();
      malhas.forEach((malha) => malha.setMatrixAt(i, boneco.matrix));
    });
    malhas.forEach((malha) => { malha.instanceMatrix.needsUpdate = true; });
  }

  return { grupo, animar };
}

function nascer(rotas, metros, sorteio) {
  let onde = sorteio() * metros;
  const rota = rotas.find(({ comprimento, faixas }) => { onde -= comprimento * faixas; return onde <= 0; }) ?? rotas[0];
  const faixa = Math.floor(sorteio() * rota.faixas);
  return { rota, lado: (faixa - (rota.faixas - 1) / 2) * FAIXA, andado: sorteio() * rota.comprimento, rapidez: VELOCIDADE[0] + sorteio() * (VELOCIDADE[1] - VELOCIDADE[0]) };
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
