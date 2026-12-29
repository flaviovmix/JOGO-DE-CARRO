import { Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry } from 'three';
import { criarCaixa, criarVareta } from '../carro/formas.js';
import { juntar } from '../carro/roda.js';
import { vestirTodosDeSol } from '../ceu/material-com-sol.js';
import { escreverQueCaiba, pintar } from './placas.js';

const PISO = 0.95; //          m: a altura da porta do ônibus
const LARGURA = 4.4;
const TETO = 3.75;
const ENTRE_MASTROS = 14;
const LAMINAS = 9;

/** As estações do BRT no canteiro central, nos lugares e nos nomes do mapa: teto claro em arco pendurado em cabos, venezianas brancas e a mureta de concreto. */
export function criarEstacoes({ avenida }, corte, { sombraLarga, clima }) {
  const materiais = {
    concreto: new MeshStandardMaterial({ color: 0x9a958b, roughness: 0.9 }),
    metal: new MeshStandardMaterial({ color: 0xc3c8cb, roughness: 0.42, metalness: 0.55 }),
    claro: new MeshStandardMaterial({ color: 0xcfd3d1, roughness: 0.55, metalness: 0.05, side: DoubleSide }),
    escuro: new MeshStandardMaterial({ color: 0x33383c, roughness: 0.55, metalness: 0.3, side: DoubleSide }),
    vidro: new MeshStandardMaterial({ color: 0x1c2b2e, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.55, side: DoubleSide }),
    luz: new MeshStandardMaterial({ color: 0xffffff, emissive: 0xeaf4ff }),
  };
  vestirTodosDeSol(materiais, sombraLarga);
  const letreiroAceso = new Color();
  clima.seguir(({ janelas, letreiros }) => {
    materiais.luz.emissiveIntensity = 0.25 + janelas * 5;
    letreiroAceso.setScalar(letreiros * 0.7);
  });

  function montar({ de, ate, origem }) {
    return avenida.estacoes.filter((estacao) => estacao.de >= de && estacao.de < ate).map((estacao) => erguer(estacao, origem));
  }

  function erguer({ nome, de, ate, centro }, origem) {
    const [comeco, fim] = [de * avenida.passo, ate * avenida.passo];
    const comprimento = Math.min(170, fim - comeco);
    const { x, z, rumo } = corte.regua.posicionar((comeco + fim) / 2, centro);
    const naTira = corte.acharTira((comeco + fim) / 2, centro);
    const chao = corte.regua.amostrar((comeco + fim) / 2).y + (naTira?.altura ?? 0);
    const estacao = new Group();
    estacao.position.set(x - origem.x, chao - origem.y, z - origem.z);
    estacao.rotation.y = -rumo;
    estacao.add(...montarPecas(comprimento).map(([nomeDoMaterial, geometria]) => {
      const malha = new Mesh(geometria, materiais[nomeDoMaterial]);
      malha.castShadow = nomeDoMaterial !== 'vidro';
      malha.receiveShadow = true;
      return malha;
    }), ...porLetreiros(nome, comprimento, letreiroAceso));
    estacao.userData.isEstacao = true;
    return estacao;
  }

  return { montar, materiais };
}

function montarPecas(comprimento) {
  const meio = comprimento / 2;
  const quantos = Math.max(2, Math.round(comprimento / ENTRE_MASTROS));
  const mastros = Array.from({ length: quantos }, (_, i) => -meio + (comprimento * (i + 0.5)) / quantos);
  const parede = LARGURA / 2 - 0.15;
  return [
    ['concreto', juntar([criarCaixa(LARGURA, PISO, comprimento, [0, PISO / 2, 0]), criarCaixa(1.9, PISO * 0.7, 7, [0, PISO * 0.35, meio + 3.4], { x: 0.12 })])],
    ['claro', juntar([criarTetoEmArco(comprimento + 3), ...[-1, 1].map((lado) => criarCaixa(0.1, 0.3, comprimento + 3, [lado * (LARGURA / 2 + 0.85), PISO + TETO, 0])), ...criarVenezianas(mastros, comprimento / quantos, parede)])],
    ['escuro', juntar([-1, 1].flatMap((lado) => [0.5, 2.95].map((altura) => criarCaixa(0.06, 0.09, comprimento, [lado * parede, PISO + altura, 0]))))],
    ['metal', juntar([
      ...mastros.flatMap((z) => [
        ...[-1, 1].map((lado) => criarCaixa(0.13, TETO, 0.13, [lado * parede, PISO + TETO / 2, z])),
        new CylinderGeometry(0.08, 0.11, 4.6, 8).translate(0, PISO + TETO + 2.3, z),
        ...[-1, 1].flatMap((lado) => [-1, 1].map((ponta) => criarVareta([0, PISO + TETO + 4.5, z], [lado * (LARGURA / 2 + 0.7), PISO + TETO + 0.2, z + ponta * (ENTRE_MASTROS * 0.42)], 0.022, 5))),
      ]),
    ])],
    ['vidro', juntar([-1, 1].map((lado) => criarCaixa(0.04, 1.8, comprimento * 0.96, [lado * parede, PISO + 1.75, 0])))],
    ['luz', juntar(mastros.map((z) => criarCaixa(0.25, 0.05, 3.4, [0, PISO + TETO - 0.14, z])))],
  ];
}

/** Uma fatia de cano deitada: baixa nas beiras e 45 cm mais alta no meio. */
function criarTetoEmArco(comprimento) {
  const [meia, flecha] = [LARGURA / 2 + 0.85, 0.45];
  const raio = (meia * meia + flecha * flecha) / (2 * flecha);
  const abre = Math.asin(meia / raio);
  return new CylinderGeometry(raio, raio, comprimento, 10, 1, true, Math.PI - abre, abre * 2).rotateX(Math.PI / 2).translate(0, PISO + TETO + flecha - raio, 0);
}

/** Entre um mastro e outro, dois terços de veneziana branca; o vão que sobra é a porta. */
function criarVenezianas(mastros, entre, parede) {
  return mastros.flatMap((z) => [-1, 1].flatMap((lado) => (
    Array.from({ length: LAMINAS }, (_, i) => criarCaixa(0.05, 0.13, entre * 0.64, [lado * (parede + 0.03), PISO + 0.75 + i * 0.235, z]))
  )));
}

/** `aceso` é uma cor só pra todas as estações: ela muda e todos os letreiros acompanham. */
function porLetreiros(nome, comprimento, aceso) {
  const desenho = pintar(900, 130, (pincel, l, a) => {
      pincel.fillStyle = '#1257b8';
      pincel.fillRect(0, 0, l, a);
      pincel.fillStyle = '#f4f4f0';
      escreverQueCaiba(pincel, `BRT  ${nome}`, l / 2, a / 2 + 4, l - 60, 86, 'center');
  });
  const material = new MeshStandardMaterial({ map: desenho, roughness: 0.5, side: DoubleSide, emissiveMap: desenho });
  material.emissive = aceso;
  return [-1, 1].map((ponta) => {
    const letreiro = new Mesh(new PlaneGeometry(4.6, 0.66), material);
    letreiro.position.set(0, PISO + TETO + 0.55, ponta * (comprimento / 2 + 1.55));
    letreiro.rotation.y = ponta < 0 ? Math.PI : 0;
    return letreiro;
  });
}
