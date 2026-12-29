import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { criarCaixa, criarTorneado } from '../carro/formas.js';
import { juntar } from '../carro/roda.js';

const GRAVIDADE = 9.8;
const ALCANCE = { frente: 2.25, lado: 1.08 };
const ALTURA_DO_MEIO = 0.3;
const VOLTAM_DEPOIS_DE = 14; //        segundos deitado, com o carro longe
const LONGE = 60;

/** Os cones soltos da área de derrapar: o carro joga pra longe, eles rolam, param e depois voltam pro lugar. */
export function criarCones(lugares, tracado) {
  const grupo = new Group();
  const pecas = criarPecas();
  const cones = lugares.map(({ s, d }) => {
    const { x, y, z } = tracado.posicionar(s, d);
    const desenho = new Group();
    desenho.add(...pecas.map((peca) => peca.clone()));
    grupo.add(desenho);
    return arrumar({ casa: new Vector3(x, y, z), desenho, lugar: new Vector3(), pulo: new Vector3(), giro: new Vector3(), pose: new Quaternion() });
  });
  let derrubados = 0;

  function avancar(carro, dt) {
    cones.forEach((cone) => {
      if (isEncostando(carro, cone.lugar)) derrubados += chutar(cone, carro);
      if (!cone.isSolto) return;
      voar(cone, dt);
      cone.parado += dt;
      const isCarroLonge = Math.hypot(carro.x - cone.casa.x, carro.z - cone.casa.z) > LONGE;
      if (cone.parado > VOLTAM_DEPOIS_DE && isCarroLonge) arrumar(cone);
    });
  }

  return { grupo, avancar, lerDerrubados: () => derrubados, arrumarTudo: () => { derrubados = 0; cones.forEach(arrumar); } };
}

function arrumar(cone) {
  Object.assign(cone, { isSolto: false, parado: 0 });
  cone.lugar.copy(cone.casa);
  cone.pulo.set(0, 0, 0);
  cone.pose.identity();
  desenhar(cone);
  return cone;
}

/** O cone está dentro da caixa do carro, olhando do ponto de vista do carro? */
function isEncostando(carro, lugar) {
  const [dx, dz] = [lugar.x - carro.x, lugar.z - carro.z];
  const [sen, cos] = [Math.sin(carro.rumo), Math.cos(carro.rumo)];
  const praFrente = dx * sen - dz * cos;
  const praDireita = dx * cos + dz * sen;
  return Math.abs(praFrente) < ALCANCE.frente && Math.abs(praDireita) < ALCANCE.lado && lugar.y - carro.y < 1.2;
}

/** Devolve 1 na primeira pancada e 0 se o cone já estava caído. */
function chutar(cone, carro) {
  const pressa = Math.hypot(carro.vx, carro.vz);
  if (pressa < 0.5) return 0;
  const longe = Math.hypot(cone.lugar.x - carro.x, cone.lugar.z - carro.z) || 1;
  const [paraX, paraZ] = [(cone.lugar.x - carro.x) / longe, (cone.lugar.z - carro.z) / longe];
  const sorte = Math.random();
  cone.pulo.set(carro.vx * (0.7 + sorte * 0.35) + paraX * pressa * 0.25, 1.2 + pressa * (0.07 + sorte * 0.07), carro.vz * (0.7 + sorte * 0.35) + paraZ * pressa * 0.25);
  cone.giro.set(carro.vz, (sorte - 0.5) * 12, -carro.vx).multiplyScalar(0.55);
  cone.parado = 0;
  const isPrimeira = !cone.isSolto;
  cone.isSolto = true;
  return isPrimeira ? 1 : 0;
}

const pedaco = new Quaternion();
const eixo = new Vector3();

function voar(cone, dt) {
  const { lugar, pulo, giro } = cone;
  if (pulo.lengthSq() + giro.lengthSq() < 0.02 && lugar.y <= cone.casa.y + 0.01) return;
  pulo.y -= GRAVIDADE * dt;
  lugar.addScaledVector(pulo, dt);
  if (lugar.y <= cone.casa.y) quicar(cone, dt);
  const rapidez = giro.length();
  if (rapidez > 0.01) cone.pose.premultiply(pedaco.setFromAxisAngle(eixo.copy(giro).divideScalar(rapidez), rapidez * dt));
  desenhar(cone);
}

function quicar(cone, dt) {
  cone.lugar.y = cone.casa.y;
  cone.pulo.y = Math.abs(cone.pulo.y) > 1 ? -cone.pulo.y * 0.35 : 0;
  const raspa = Math.exp(-dt * 3.2);
  cone.pulo.x *= raspa;
  cone.pulo.z *= raspa;
  cone.giro.multiplyScalar(Math.exp(-dt * 3.6));
  // Quase parado e fora do prumo: cai deitado de vez.
  if (cone.pulo.lengthSq() < 0.6) deitar(cone, dt);
}

const deitado = new Quaternion();
const proAlto = new Vector3(0, 1, 0);

function deitar(cone, dt) {
  const ponta = eixo.copy(proAlto).applyQuaternion(cone.pose);
  const noChao = new Vector3(ponta.x, 0.12, ponta.z).normalize();
  deitado.setFromUnitVectors(ponta.normalize(), noChao).multiply(cone.pose);
  cone.pose.slerp(deitado, Math.min(1, dt * 6));
  cone.giro.multiplyScalar(0.9);
}

/** O cone gira em volta do meio dele, mas quem encosta no chão é a beira: deitado, ele fica mais baixo. */
function desenhar({ desenho, lugar, pose }) {
  const emPe = Math.abs(eixo.copy(proAlto).applyQuaternion(pose).y);
  const alturaDoMeio = ALTURA_DO_MEIO * emPe + 0.17 * Math.sqrt(1 - emPe * emPe);
  desenho.position.set(lugar.x, lugar.y + alturaDoMeio, lugar.z);
  desenho.quaternion.copy(pose);
}

function criarPecas() {
  const laranja = new MeshStandardMaterial({ color: 0xf04a08, roughness: 0.55 });
  const branco = new MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.4 });
  const corpo = juntar([
    criarCaixa(0.42, 0.035, 0.42, [0, 0.018 - ALTURA_DO_MEIO, 0]),
    new CylinderGeometry(0.032, 0.155, 0.66, 24).translate(0, 0.36 - ALTURA_DO_MEIO, 0),
  ]);
  // O torneado gira em volta de x; aqui a faixa fica em pé.
  const faixa = criarTorneado([[0.112, 0.27 - ALTURA_DO_MEIO], [0.084, 0.42 - ALTURA_DO_MEIO]], 24).rotateZ(Math.PI / 2);
  return [[corpo, laranja], [faixa, branco]].map(([geometria, material]) => {
    const peca = new Mesh(geometria, material);
    peca.castShadow = true;
    peca.receiveShadow = true;
    return peca;
  });
}
