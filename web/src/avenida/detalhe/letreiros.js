import { Mesh, MeshStandardMaterial } from 'three';
import { vestirDeSol } from '../../ceu/material-com-sol.js';
import { mostrarNoReflexo } from '../../imagem/espelho.js';
import { criarMontagem } from '../montagem.js';
import { escreverQueCaiba, pintar } from '../placas.js';

const LARGURA_DA_FOLHA = 4096;
const PONTOS_POR_LINHA = 104; //    altura de uma linha de letra na folha
const MAIOR_LARGURA = 1300;
const FOLGA = 6;

/**
 * Todos os letreiros numa folha só, pintada uma vez no carregamento: a placa de vídeo troca de material uma vez.
 * Um letreiro é { texto, alto, largo, fundo, letra, desenho }; sem fundo são letras soltas. `desenho` é uma pintura própria
 * (painel de propaganda, placa de rumo): recebe o pincel e o tamanho.
 */
export function criarLetreiros(lista, sombraLarga, clima) {
  const unicos = [...new Map(lista.map((letreiro) => [darChave(letreiro), letreiro])).values()];
  const { casas, altura } = arrumarNaFolha(unicos);
  const folha = pintar(LARGURA_DA_FOLHA, altura, (pincel) => casas.forEach(({ letreiro, x, y, largura, altura: alto }) => {
    pincel.save();
    pincel.beginPath();
    pincel.rect(x, y, largura, alto);
    pincel.clip();
    pincel.translate(x, y);
    (letreiro.desenho ?? pintarNome)(pincel, largura, alto, letreiro);
    pincel.restore();
  }));
  const material = vestirDeSol(new MeshStandardMaterial({
    map: folha, roughness: 0.5, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: 2,
    emissive: 0xffffff, emissiveMap: folha,
  }), sombraLarga, { nome: 'letreiro', sombra: '1.0' });
  clima.seguir(({ letreiros }) => { material.emissiveIntensity = 0.1 + letreiros; });
  const onde = new Map(casas.map(({ letreiro, x, y, largura, altura: alto }) => [darChave(letreiro), [x / LARGURA_DA_FOLHA, 1 - (y + alto) / altura, (x + largura) / LARGURA_DA_FOLHA, 1 - y / altura]]));

  /** Uma prancheta por pedaço da avenida: junta os letreiros dele numa malha. */
  function abrirPrancheta(origem, nivel) {
    const montagem = criarMontagem({ position: 3, normal: 3, uv: 2 });

    /** `face` é uma parede do medirFace; `u` é o meio do letreiro nela, `y` a altura do meio dele e `encolhe` faz ele caber. */
    function pregar(letreiro, face, u, y, salto = 0.28, encolhe = 1) {
      const casa = onde.get(darChave(letreiro));
      if (!casa) throw new Error(`letreiro que não está na folha: ${letreiro.texto}`);
      const [u0, v0, u1, v1] = casa;
      const em = (ao, alto) => { const p = face.em(u + ao, salto); return [p.x - origem.x, y + alto + nivel - origem.y, p.y - origem.z]; };
      const [meio, metade] = [(letreiro.largo / 2) * encolhe, (letreiro.alto / 2) * encolhe];
      montagem.retangulo([em(meio, -metade), em(-meio, -metade), em(meio, metade), em(-meio, metade)], [face.normal.x, 0, face.normal.y], [[[u0, v0]], [[u1, v0]], [[u0, v1]], [[u1, v1]]]);
    }

    function terminar() {
      if (montagem.isVazia()) return null;
      const malha = new Mesh(montagem.terminar(), material);
      malha.renderOrder = 2;
      malha.name = 'letreiro';
      return mostrarNoReflexo(malha);
    }

    return { pregar, terminar };
  }

  return { abrirPrancheta, material };
}

function darChave({ texto, fundo = '', letra = '', alto, largo, desenho }) {
  return [texto, fundo, letra, alto, largo, desenho ? desenho.name : ''].join('|');
}

/** Fileiras de cima pra baixo, da mais alta pra mais baixa. */
function arrumarNaFolha(letreiros) {
  const comTamanho = letreiros.map((letreiro) => {
    const alturaBase = letreiro.pontos ?? PONTOS_POR_LINHA;
    const encolhe = Math.min(1, MAIOR_LARGURA / (alturaBase * (letreiro.largo / letreiro.alto)));
    return { letreiro, largura: Math.round(alturaBase * encolhe * (letreiro.largo / letreiro.alto)), altura: Math.round(alturaBase * encolhe) };
  }).sort((a, b) => b.altura - a.altura);
  let [x, y, fileira] = [FOLGA, FOLGA, 0];
  const casas = comTamanho.map((casa) => {
    if (x + casa.largura + FOLGA > LARGURA_DA_FOLHA) [x, y, fileira] = [FOLGA, y + fileira + FOLGA, 0];
    const lugar = { ...casa, x, y };
    x += casa.largura + FOLGA;
    fileira = Math.max(fileira, casa.altura);
    return lugar;
  });
  return { casas, altura: 2 ** Math.ceil(Math.log2(y + fileira + FOLGA)) };
}

function pintarNome(pincel, largura, altura, { texto, fundo, letra }) {
  if (fundo) {
    pincel.fillStyle = fundo;
    pincel.fillRect(0, 0, largura, altura);
  }
  pincel.fillStyle = letra;
  escreverQueCaiba(pincel, texto, largura / 2, altura / 2 + altura * 0.04, largura * 0.92, altura * (fundo ? 0.66 : 0.9), 'center');
}
