import { AdditiveBlending, ConeGeometry, DoubleSide, Group, Mesh, PointLight, ShaderMaterial } from 'three';
import { ESCAPAMENTO } from '../carro/medidas.js';

const COMPRIMENTO = 0.95;

/** O fogo azul nas duas bocas do escapamento, só no turbo, e a luz que ele joga no asfalto. */
export function criarFogoDoTurbo() {
  const grupo = new Group();
  const uniformes = { uForca: { value: 0 }, uTempo: { value: 0 } };
  const material = new ShaderMaterial({ uniforms: uniformes, vertexShader: VERTICE, fragmentShader: FRAGMENTO, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending });
  const chama = new ConeGeometry(0.1, 1, 20, 14, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
  const chamas = [-1, 1].map((lado) => {
    const malha = new Mesh(chama, material);
    malha.position.set(lado * ESCAPAMENTO.x, ESCAPAMENTO.y, ESCAPAMENTO.z + 0.03);
    malha.renderOrder = 22;
    return malha;
  });
  const luz = new PointLight(0x4c9bff, 0, 8, 1.4);
  luz.position.set(0, 0.35, ESCAPAMENTO.z + 0.7);
  grupo.add(...chamas, luz);

  function animar(forca, tempo) {
    const treme = 0.8 + 0.2 * Math.sin(tempo * 61) * Math.sin(tempo * 37 + 1);
    uniformes.uForca.value = forca;
    uniformes.uTempo.value = tempo;
    chamas.forEach((malha, i) => {
      malha.visible = forca > 0.03;
      malha.scale.set(0.7 + forca * 0.6, 0.7 + forca * 0.6, COMPRIMENTO * forca * (treme + 0.12 * Math.sin(tempo * 83 + i * 2)));
    });
    luz.intensity = forca * treme * 8;
  }

  return { grupo, animar };
}

const VERTICE = /* glsl */`
varying float vLonge;
varying float vRasante;
void main() {
  vLonge = position.z;
  vec3 praCamera = normalize((modelViewMatrix * vec4(position, 1.0)).xyz);
  vRasante = abs(dot(normalize(normalMatrix * normal), praCamera));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENTO = /* glsl */`
varying float vLonge;
varying float vRasante;
uniform float uForca;
uniform float uTempo;
void main() {
  // Os nós de luz que se formam no jato, mais claros perto da boca.
  float nos = 0.72 + 0.28 * sin(vLonge * 26.0 - uTempo * 60.0);
  float some = pow(max(1.0 - vLonge, 0.0), 1.3);
  vec3 miolo = vec3(0.45, 0.75, 1.0) * 7.0;
  vec3 beira = vec3(0.02, 0.16, 1.0) * 5.0;
  vec3 cor = mix(beira, miolo, vRasante * vRasante * some);
  gl_FragColor = vec4(cor * nos * some * (0.25 + 0.75 * vRasante) * uForca, 1.0);
}
`;
