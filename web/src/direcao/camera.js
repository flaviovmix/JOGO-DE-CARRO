import { Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { limitar } from '../pista/relevo.js';
import { diferencaDeAngulo } from '../pista/tracado.js';

const RAD = Math.PI / 180;

/** Os números da sensação de velocidade do original: ângulo de lado a lado, recuo e tremida. */
const SENSACAO = {
  abertura: 80, aberturaAMais: 14, aberturaNoTurbo: 8,
  recuoAMais: 1.1, recuoNoTurbo: 0.9,
  comeca: 60, termina: 220, tremeDepoisDe: 150, //      km/h
  tremidaEmGraus: 0.35, tremidaNoTurbo: 0.9,
};

const VISTAS = [
  { nome: 'perto', distancia: 4.35, altura: 1.62, mira: 0.95, gruda: 8 },
  { nome: 'longe', distancia: 6.4, altura: 2.35, mira: 1.0, gruda: 6 },
  { nome: 'capô', distancia: -0.5, altura: 1.12, mira: 1.06, gruda: 60, isPresa: true },
];

/** Câmera de perseguição: atrás do carro, com atraso na curva, abrindo e tremendo com a velocidade. */
/** Na avenida a câmera enxerga até a serra; pra isso o plano de perto fica um pouco mais longe. */
export function criarCamera({ longe = 3600 } = {}) {
  const camera = new PerspectiveCamera(50, 1, longe > 5000 ? 0.5 : 0.25, longe);
  const mundoPraCarro = new Matrix4();
  const mira = new Vector3();
  let vista = 0;
  let rumo = null;
  let altura = 0;
  let empurra = 0;
  let tranco = 0;

  function acompanhar(carro, chassi, tempo, dt) {
    const { distancia, altura: acima, mira: alturaDaMira, gruda, isPresa } = VISTAS[vista];
    const kmh = Math.abs(carro.velocidade) * 3.6;
    const pressa = limitar((kmh - SENSACAO.comeca) / (SENSACAO.termina - SENSACAO.comeca), 0, 1);
    const turbo = carro.turbo.forca;
    seguirRumo(carro, gruda, isPresa, dt);
    altura += (carro.y - altura) * (isPresa ? 1 : 1 - Math.exp(-dt * 14));
    empurra += (limitar(carro.aceleracao.frente * 0.022, -0.32, 0.2) - empurra) * Math.min(1, dt * 5);
    const recuo = isPresa ? distancia : distancia + pressa * SENSACAO.recuoAMais + turbo * SENSACAO.recuoNoTurbo + empurra;
    const inclinacao = limitar(carro.rampa.frente, -0.2, 0.2);
    const [sen, cos] = [Math.sin(rumo), Math.cos(rumo)];
    camera.position.set(chassi.position.x - sen * recuo, altura + acima - inclinacao * recuo * 0.45, chassi.position.z + cos * recuo);
    mira.set(chassi.position.x + sen * 7, altura + alturaDaMira + inclinacao * 5, chassi.position.z - cos * 7);
    camera.lookAt(mira);
    tranco = Math.max(tranco * Math.exp(-dt * 6), carro.pancada);
    tremer(kmh, turbo, tempo);
    camera.fov = medirAbertura(camera.aspect, pressa, turbo);
    camera.updateProjectionMatrix();
    chassi.updateMatrixWorld(true);
    mundoPraCarro.copy(chassi.matrixWorld).invert();
  }

  /** No menu a câmera passeia devagar em volta do carro, com ele de lado na tela pro título caber. */
  function passear(carro, chassi, tempo) {
    const angulo = carro.rumo - 0.68 + Math.sin(tempo * 0.13) * 0.45;
    const isEmPe = camera.aspect < 1;
    const recuo = isEmPe ? 13 : 5.4;
    const { x, z } = chassi.position;
    camera.position.set(x + Math.sin(angulo) * recuo, carro.y + 1.05 + Math.sin(tempo * 0.21) * 0.35, z - Math.cos(angulo) * recuo);
    // Mirar ao lado do carro joga ele pro outro lado da tela.
    const deLado = isEmPe ? 0 : 1.3;
    mira.set(x + Math.cos(angulo) * deLado, carro.y + (isEmPe ? -0.9 : 0.42), z + Math.sin(angulo) * deLado);
    camera.lookAt(mira);
    camera.fov = 40;
    camera.updateProjectionMatrix();
    chassi.updateMatrixWorld(true);
    mundoPraCarro.copy(chassi.matrixWorld).invert();
    rumo = null;
  }

  /** Na derrapada a câmera olha entre o bico e o caminho: dá pra ver pra onde o carro está indo. */
  function seguirRumo(carro, gruda, isPresa, dt) {
    const olhaPraOCaminho = isPresa || carro.velocidade < 4 ? 0 : carro.derrapagem * 0.55;
    const alvo = carro.rumo + olhaPraOCaminho;
    if (rumo === null || isPresa) rumo = alvo;
    rumo += diferencaDeAngulo(alvo, rumo) * (1 - Math.exp(-dt * gruda));
  }

  function tremer(kmh, turbo, tempo) {
    const rapido = limitar((kmh - SENSACAO.tremeDepoisDe) / (SENSACAO.termina - SENSACAO.tremeDepoisDe), 0, 1);
    const graus = rapido * SENSACAO.tremidaEmGraus + turbo * SENSACAO.tremidaNoTurbo * 0.6 + tranco * 2.4;
    camera.rotateX(graus * RAD * ondular(tempo * 21));
    camera.rotateY(graus * RAD * ondular(tempo * 21 + 57.3));
    camera.rotateZ(graus * 0.5 * RAD * ondular(tempo * 21 + 31.7));
  }

  function trocarVista() {
    vista = (vista + 1) % VISTAS.length;
    rumo = null;
    return VISTAS[vista].nome;
  }

  return { camera, mundoPraCarro, acompanhar, passear, trocarVista, isPresa: () => Boolean(VISTAS[vista].isPresa), soltar: () => { rumo = null; } };
}

/** O original conta o ângulo de lado a lado numa tela 16:9; o three conta de cima a baixo. */
function medirAbertura(proporcao, pressa, turbo) {
  const deLado = (SENSACAO.abertura + pressa * SENSACAO.aberturaAMais + turbo * SENSACAO.aberturaNoTurbo) * RAD;
  const deCima = 2 * Math.atan((Math.tan(deLado / 2) * 9) / 16);
  const naTelaEmPe = limitar((1.3 - proporcao) / 0.8, 0, 1) * 14 * RAD;
  return (deCima + naTelaEmPe) / RAD;
}

/** Ruído macio de -1 a 1, sem pulo de um quadro pro outro. */
function ondular(t) {
  return Math.sin(t) * 0.5 + Math.sin(t * 2.17 + 1.3) * 0.3 + Math.sin(t * 4.31 + 0.7) * 0.2;
}
