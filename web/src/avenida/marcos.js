import { BoxGeometry, Color, DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry } from 'three';
import { escreverQueCaiba, pintar } from './placas.js';

/** Cor da faixa e da letra de cada lugar: do jeito do lugar, com letra nossa (nenhum logotipo copiado). */
const CARA = {
  'RECREIO SHOPPING': ['#e9e6df', '#0f6d63'], 'AMÉRICAS SHOPPING': ['#1b2f5e', '#f2f0ea'], 'MERCADO MUNDIAL': ['#c01622', '#f6d21f'], 'RIO DESIGN BARRA': ['#15171a', '#e8e4da'],
  BARRASHOPPING: ['#f1efe9', '#b3182c'], 'SUPERMERCADO GUANABARA': ['#1346a0', '#f4f3ee'], 'METRÔ JARDIM OCEÂNICO': ['#e2661a', '#f8f6f0'],
};
const TOTEM = { largura: 3.4, altura: 9 };

/** O nome de cada marco nas paredes que olham pra avenida (até três, no lugar grande) e num totem na calçada. */
export function criarMarcos({ avenida }, corte, metal, clima) {
  const aceso = new Color(); // uma cor só pra todos os nomes: ela muda e todos acompanham
  clima.seguir(({ letreiros }) => aceso.setScalar(0.12 + letreiros));
  const marcos = avenida.marcos.map(preparar);

  function preparar(marco) {
    const melhores = marco.contornos.filter((contorno) => contorno.length >= 6)
      .map((contorno) => listarParedes(contorno, corte).sort((a, b) => b.nota - a.nota)[0])
      .filter(({ nota, largura }) => nota > -1e5 && largura > 12).sort((a, b) => b.nota - a.nota).slice(0, 3);
    return { ...marco, paredes: melhores, s: marco.km * 1000 };
  }

  /** Na planície quem escreve o nome dos lugares são as construções do detalhe. */
  function montar({ de, ate, origem }) {
    return marcos.filter(({ s }) => s >= de * avenida.passo && s < ate * avenida.passo && corte.medirPlanicie(s) === 0).flatMap((marco) => [
      ...marco.paredes.map((parede) => porNaParede(marco, parede, origem)),
      fincarTotem(marco, origem),
    ]);
  }

  function porNaParede({ texto, tipo }, parede, origem) {
    const largura = Math.min(parede.largura * 0.62, tipo === 'mercado' ? 22 : 34);
    const altura = largura * 0.16;
    const letreiro = new Mesh(new PlaneGeometry(largura, altura), criarMaterial(texto, 1400, 224, aceso));
    const alto = tipo === 'shopping' ? 11 : 6.4;
    letreiro.position.set(parede.x + parede.nx * 0.35 - origem.x, parede.y + alto - origem.y, parede.z + parede.nz * 0.35 - origem.z);
    letreiro.rotation.y = Math.atan2(parede.nx, parede.nz);
    return letreiro;
  }

  /** O totem fica na beira da calçada do lado do lugar, 60 m antes dele, virado pra quem vem. */
  function fincarTotem({ texto, s, lado }, origem) {
    const onde = Math.max(0, s - 60);
    const beiras = corte.medirBeiras(onde);
    const d = lado < 0 ? beiras.esquerda - 4 : beiras.direita + 4;
    const { x, z, rumo } = corte.regua.posicionar(onde, d);
    const y = corte.lerAlturaDeFora(x, z, onde, d);
    const totem = new Group();
    totem.position.set(x - origem.x, y - origem.y, z - origem.z);
    totem.rotation.y = -rumo + (lado < 0 ? 0.35 : -0.35);
    totem.scale.setScalar(1 + Math.min(0.9, Math.abs(d) / 95)); // longe da pista ele é maior, pra ler de dentro do carro
    const corpo = new Mesh(new BoxGeometry(TOTEM.largura, TOTEM.altura, 0.5).translate(0, TOTEM.altura / 2, 0), metal);
    const nome = new Mesh(new PlaneGeometry(TOTEM.largura - 0.3, TOTEM.altura - 3.4), criarMaterial(texto, 512, 900, aceso, true));
    nome.position.set(0, TOTEM.altura / 2 + 1.4, 0.27);
    totem.add(corpo, nome);
    totem.traverse((peca) => { peca.castShadow = true; });
    return totem;
  }

  return { montar, marcos };
}

function criarMaterial(texto, largura, altura, aceso, isEmPe = false) {
  const [fundo, letra] = CARA[texto] ?? ['#ffffff', '#111111'];
  const desenho = pintar(largura, altura, (pincel, l, a) => {
    pincel.fillStyle = fundo;
    pincel.fillRect(0, 0, l, a);
    pincel.fillStyle = letra;
    const linhas = isEmPe ? texto.split(' ') : [texto];
    linhas.forEach((linha, i) => escreverQueCaiba(pincel, linha, l / 2, (a * (i + 0.5)) / linhas.length, l * 0.88, isEmPe ? 150 : a * 0.72, 'center'));
  });
  const material = new MeshStandardMaterial({ map: desenho, roughness: 0.5, side: DoubleSide, emissiveMap: desenho });
  material.emissive = aceso;
  return material;
}

/** As paredes do contorno que olham pra avenida, com nota maior pra mais larga e mais perto. */
function listarParedes(contorno, corte) {
  const cantos = Array.from({ length: contorno.length / 2 }, (_, i) => ({ x: contorno[i * 2] / 10, z: contorno[i * 2 + 1] / 10 }));
  const meio = { x: media(cantos.map(({ x }) => x)), z: media(cantos.map(({ z }) => z)) };
  return cantos.map((a, i) => {
    const b = cantos[(i + 1) % cantos.length];
    const largura = Math.hypot(b.x - a.x, b.z - a.z);
    const [x, z] = [(a.x + b.x) / 2, (a.z + b.z) / 2];
    let [nx, nz] = [(b.z - a.z) / (largura || 1), -(b.x - a.x) / (largura || 1)];
    if ((x - meio.x) * nx + (z - meio.z) * nz < 0) [nx, nz] = [-nx, -nz];
    const { s, d } = corte.regua.localizar(x, z);
    const naAvenida = corte.regua.amostrar(s);
    const longe = Math.hypot(naAvenida.x - x, naAvenida.z - z) || 1;
    const olha = ((naAvenida.x - x) * nx + (naAvenida.z - z) * nz) / longe;
    return { x, z, nx, nz, largura, y: corte.lerAlturaDeFora(x, z, s, d), nota: olha > 0.4 ? largura * olha - longe * 0.12 : -1e6 };
  });
}

function media(valores) {
  return valores.reduce((soma, valor) => soma + valor, 0) / valores.length;
}
