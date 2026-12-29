import { FrontSide, Group, Mesh, ShaderMaterial } from 'three';
import { criarCarroceria } from './carroceria.js';

const PERTO_DEMAIS = 5; //    m: colado no carro, ele some pra não atrapalhar

/** O carro da melhor volta, transparente. Só mostra o caminho: não bate em ninguém. */
export function criarFantasma() {
  const grupo = new Group();
  const uniformes = { uForca: { value: 0 } };
  const vidro = new ShaderMaterial({ uniforms: uniformes, vertexShader: VERTICE, fragmentShader: FRAGMENTO, transparent: true, depthWrite: false, side: FrontSide });
  const malha = new Mesh(criarCarroceria(), vidro);
  malha.renderOrder = 18;
  grupo.add(malha);
  grupo.visible = false;

  function animar(lugar, carro) {
    grupo.visible = Boolean(lugar);
    if (!lugar) return;
    grupo.position.set(lugar.x, lugar.y, lugar.z);
    grupo.rotation.y = -lugar.rumo;
    const longe = Math.hypot(lugar.x - carro.x, lugar.z - carro.z);
    uniformes.uForca.value = Math.max(0, Math.min(1, (longe - PERTO_DEMAIS) / 6));
  }

  return { grupo, animar };
}

const VERTICE = /* glsl */`
varying float vRasante;
void main() {
  vec4 noOlho = modelViewMatrix * vec4(position, 1.0);
  vRasante = 1.0 - abs(dot(normalize(normalMatrix * normal), normalize(noOlho.xyz)));
  gl_Position = projectionMatrix * noOlho;
}
`;

const FRAGMENTO = /* glsl */`
varying float vRasante;
uniform float uForca;
void main() {
  gl_FragColor = vec4(vec3(0.55, 0.85, 1.0) * (0.35 + vRasante * 1.4), (0.14 + vRasante * vRasante * 0.6) * uForca);
}
`;
