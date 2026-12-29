import { CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { criarAcessorios } from './acessorios.js';
import { criarCarroceria } from './carroceria.js';
import { RODA } from './medidas.js';
import { criarPinturaDaCarroceria } from './pintura-da-carroceria.js';
import { criarRodas } from './roda.js';

const CORES = { cor: 0xe6e8e4, faixa: 0x0b7a3b, filete: 0xffc400 };

/**
 * O carro montado. `chassi` acompanha o chão (altura e rampa); `corpo` balança em cima das molas.
 * As rodas ficam no chassi: quem inclina na curva é a lataria.
 */
export function criarCarroDesenhado(sombraLarga) {
  const chassi = new Group();
  const corpo = new Group();
  const { material, uniformes } = criarPinturaDaCarroceria(sombraLarga, CORES);
  const lataria = new Mesh(criarCarroceria(), material);
  lataria.castShadow = true;
  lataria.receiveShadow = true;
  const { rodas, disco } = criarRodas();
  corpo.add(lataria, criarAcessorios(material));
  chassi.add(corpo, criarSombraDeContato(), ...rodas.map(({ suporte }) => suporte));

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

  return { chassi, corpo, animar };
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
