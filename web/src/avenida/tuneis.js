import { DoubleSide, Group, Mesh, MeshStandardMaterial, TorusGeometry } from 'three';
import { criarCaixa } from '../carro/formas.js';
import { juntar } from '../carro/roda.js';
import { criarMontagem } from './montagem.js';
import { repetir } from './repetir.js';

const RAIO = 7.6;
const PAREDE = 2.4; //            m: a parede sobe reta antes do arco
const TERRA_EM_CIMA = 1.6;
const ARCOS_DEPOIS_DA_BOCA = 130; // m: os arcos de metal na saída da Grota Funda
const ENTRE_ARCOS = 6;

/** O tubo, a luz no teto, a fachada da boca, a terra por cima e os arcos de metal da saída da Grota Funda. */
export function criarTuneis({ avenida }, regiao, corte, terreno, concreto) {
  const materiais = {
    tubo: new MeshStandardMaterial({ color: 0x8f8a80, roughness: 0.8, side: DoubleSide }),
    luz: new MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffdfa8, emissiveIntensity: 5 }),
    metal: new MeshStandardMaterial({ color: 0xc9ccc8, roughness: 0.5, metalness: 0.3 }),
  };
  const arco = juntar([new TorusGeometry(8.6, 0.24, 8, 14, Math.PI * 0.62).translate(0, 0, 0), criarCaixa(0.9, 1.1, 0.7, [8.6, 0.3, 0])]);
  const muro = criarCaixa(0.4, 1.9, ENTRE_ARCOS + 0.05, [8.7, 0.2, 0]);

  function montar({ de, ate, origem }) {
    return avenida.tuneis.flatMap((tunel) => {
      const [comeco, fim] = [Math.max(de, tunel.de), Math.min(ate, tunel.ate)];
      return [...(comeco < fim ? cobrir(comeco, fim, origem, tunel) : []), ...porBoca(tunel, de, ate, origem)];
    }).concat(porArcos(de, ate, origem));
  }

  function cobrir(comeco, fim, origem) {
    const tubo = criarMontagem({ position: 3, normal: 3 });
    const luz = criarMontagem({ position: 3, normal: 3 });
    const terra = criarMontagem({ position: 3, normal: 3 });
    const perfil = desenharPerfil();
    let antes = null;
    for (let i = comeco; i <= fim; i += 1) {
      const agora = {
        tubo: perfil.map(([d, alto, nx, ny]) => pousar(tubo, i, d, alto, nx, ny, origem)),
        luz: [-0.5, 0.5].map((d) => pousar(luz, i, d, PAREDE + RAIO * 0.72 - 0.12, 0, -1, origem)),
        terra: [-16, -7, 0, 7, 16].map((d) => porTerra(terra, i, d, origem)),
      };
      if (antes) {
        for (let k = 1; k < perfil.length; k += 1) tubo.quadro(antes.tubo[k - 1], antes.tubo[k], agora.tubo[k - 1], agora.tubo[k]);
        if (Math.floor(i / 4) % 3 !== 0) luz.quadro(antes.luz[1], antes.luz[0], agora.luz[1], agora.luz[0]);
        for (let k = 1; k < 5; k += 1) terra.quadro(antes.terra[k - 1], antes.terra[k], agora.terra[k - 1], agora.terra[k]);
      }
      antes = agora;
    }
    const morro = new Mesh(terra.terminar(), terreno);
    morro.geometry.computeVertexNormals();
    return [new Mesh(tubo.terminar(), materiais.tubo), new Mesh(luz.terminar(), materiais.luz), morro];
  }

  function pousar(montagem, i, d, alto, nx, ny, origem) {
    const { x, y, z, rumo } = corte.regua.pontos[i];
    const [cos, sen] = [Math.cos(rumo), Math.sin(rumo)];
    return montagem.ponto([x + cos * d - origem.x, y + alto - origem.y, z + sen * d - origem.z], [cos * nx, ny, sen * nx]);
  }

  /** O morro de verdade, mas nunca abaixo do teto do tubo. */
  function porTerra(montagem, i, d, origem) {
    const { x, y, z, rumo } = corte.regua.pontos[i];
    const [px, pz] = [x + Math.cos(rumo) * d, z + Math.sin(rumo) * d];
    const alto = Math.max(regiao.lerAltura(px, pz), y + PAREDE + RAIO * 0.75 + TERRA_EM_CIMA);
    return montagem.ponto([px - origem.x, alto - origem.y, pz - origem.z], [0, 1, 0]);
  }

  /** A fachada: um paredão de concreto com o buraco do túnel, na ponta que dá pra avenida. */
  function porBoca(tunel, de, ate, origem) {
    const boca = tunel.de === 0 ? tunel.ate : tunel.de;
    if (boca < de || boca >= ate) return [];
    const { x, y, z, rumo } = corte.regua.pontos[boca];
    const montagem = criarMontagem({ position: 3, normal: 3 });
    const pra = tunel.de === 0 ? 1 : -1;
    const alto = PAREDE + RAIO * 0.75 + 4;
    const contorno = desenharPerfil();
    contorno.slice(1).forEach(([d, h], k) => {
      const [d0, h0] = contorno[k];
      const cantos = [[d0, h0], [d, h], [d0 * 1.0 + Math.sign(d0) * (h0 < PAREDE ? 9 : 0), alto], [d + Math.sign(d) * (h < PAREDE ? 9 : 0), alto]].map(([dx, dy]) => [dx, dy, 0]);
      montagem.retangulo(cantos, [0, 0, pra]);
    });
    [-1, 1].forEach((lado) => montagem.retangulo([[lado * RAIO, 0, 0], [lado * (RAIO + 9), 0, 0], [lado * RAIO, alto, 0], [lado * (RAIO + 9), alto, 0]], [0, 0, pra]));
    const fachada = new Mesh(montagem.terminar(), materiais.tubo);
    const grupo = new Group();
    grupo.position.set(x - origem.x, y - origem.y, z - origem.z);
    grupo.rotation.y = -rumo;
    grupo.add(fachada);
    return [grupo];
  }

  function porArcos(de, ate, origem) {
    const saida = avenida.tuneis[0].ate;
    const lugares = [];
    for (let i = saida + 4; i < saida + ARCOS_DEPOIS_DA_BOCA / avenida.passo; i += ENTRE_ARCOS / avenida.passo) {
      if (i < de || i >= ate) continue;
      const { x, y, z, rumo } = corte.regua.pontos[i];
      lugares.push({ x: x - origem.x, y: y - origem.y, z: z - origem.z, giro: -rumo });
    }
    return [...repetir([[arco, materiais.metal]], lugares, { fazSombra: true }), ...repetir([[muro, concreto]], lugares)];
  }

  return { montar, materiais };
}

/** O corte do tubo, da parede esquerda até a direita: [lado, altura, normal]. */
function desenharPerfil() {
  const arco = Array.from({ length: 13 }, (_, i) => {
    const angulo = Math.PI - (i / 12) * Math.PI;
    return [Math.cos(angulo) * RAIO, PAREDE + Math.sin(angulo) * RAIO * 0.72, -Math.cos(angulo), -Math.sin(angulo)];
  });
  return [[-RAIO, -0.1, 1, 0], ...arco, [RAIO, -0.1, -1, 0]];
}
