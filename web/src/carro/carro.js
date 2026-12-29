import { CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SpotLight } from 'three';
import { criarAcessorios } from './acessorios.js';
import { criarCarroDeCaixas } from './carro-de-caixas.js';
import { criarCarroceria } from './carroceria.js';
import { RODA } from './medidas.js';
import { criarPinturaDaCarroceria } from './pintura-da-carroceria.js';
import { criarRodas } from './roda.js';

const CORES = { cor: 0xe6e8e4, faixa: 0x0b7a3b, filete: 0xffc400 };

/**
 * O carro montado. `chassi` acompanha o chão (altura e rampa); `corpo` balança em cima das molas.
 * As rodas ficam no chassi: quem inclina na curva é a lataria.
 */
export function criarCarroDesenhado(sombraLarga, clima) {
  const chassi = new Group();
  const corpo = new Group();
  const { material, uniformes } = criarPinturaDaCarroceria(sombraLarga, CORES);
  const lataria = new Mesh(criarCarroceria(), material);
  lataria.castShadow = true;
  lataria.receiveShadow = true;
  const { rodas, disco } = criarRodas();
  const acessorios = criarAcessorios(material);
  const contato = criarSombraDeContato();
  const deCaixas = criarCarroDeCaixas(CORES.cor);
  corpo.add(lataria, acessorios);
  chassi.add(corpo, contato, deCaixas, ...rodas.map(({ suporte }) => suporte));
  // O farol fica sempre na cena, apagado de dia: luz que entra ou sai obriga a placa a montar os programas de novo.
  const farol = criarFarol();
  chassi.add(farol, farol.target);
  clima.seguir(({ farol: forca }) => { farol.intensity = forca * 130; });

  /** `molas` vem do corpo-do-carro.js: quanto cada roda subiu e quanto a lataria inclinou. */
  function animar(carro, molas) {
    corpo.position.y = molas.altura;
    corpo.rotation.set(molas.mergulho, 0, molas.inclinacao);
    rodas.forEach(({ suporte, giro, lado, isDaFrente }, i) => {
      suporte.position.y = RODA.raio + molas.rodas[i];
      if (isDaFrente) suporte.rotation.y = -carro.esterco;
      const isTravada = carro.isMaoPuxada && !isDaFrente;
      if (!isTravada) giro.rotation.x = -carro.rodas * lado;
    });
    uniformes.uFreio.value = carro.isFreando || carro.isMaoPuxada ? 1 : 0;
    uniformes.uRe.value = carro.isDeRe ? 1 : 0;
    uniformes.uAlturaDoChao.value = carro.y;
    disco.emissiveIntensity = molas.calorDoFreio * 5;
  }

  /** Liga e desliga por visibilidade: nada sai da cena. */
  function aplicar({ malha, sombras }) {
    [lataria, acessorios, ...rodas.map(({ suporte }) => suporte)].forEach((peca) => { peca.visible = malha; });
    deCaixas.visible = !malha;
    contato.visible = sombras;
  }

  return { chassi, corpo, contato, animar, aplicar };
}

/** O farol nas coisas em pé (carro, árvore, parede); o facho no chão é conta do material, em ceu/luz-larga.js. */
function criarFarol() {
  const facho = new SpotLight(0xfff0d8, 0, 95, 0.5, 0.8, 1.25);
  facho.position.set(0, 0.72, -1.7);
  facho.target.position.set(0, -0.2, -20);
  return facho;
}

/** Mancha escura e macia embaixo do carro: a sombra que existe até onde o sol não bate. */
function criarSombraDeContato() {
  const tela = document.createElement('canvas');
  tela.width = 64;
  tela.height = 128;
  const pincel = tela.getContext('2d');
  pincel.filter = 'blur(7px)';
  pincel.fillStyle = '#000000';
  pincel.fillRect(13, 14, 38, 100);
  const mancha = new Mesh(new PlaneGeometry(2.7, 5.2).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: new CanvasTexture(tela), transparent: true, depthWrite: false, opacity: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -16 }));
  mancha.position.set(0, 0.02, -0.03);
  mancha.renderOrder = 1;
  return mancha;
}
