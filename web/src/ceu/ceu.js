import { BackSide, DirectionalLight, EquirectangularReflectionMapping, HalfFloatType, LinearFilter, Mesh, PMREMGenerator, RepeatWrapping, ShaderMaterial, SphereGeometry, WebGLRenderTarget } from 'three';
import { NO_REFLEXO } from '../imagem/espelho.js';
import { criarPasse } from '../imagem/passe.js';
import { CEU_EM_PANORAMA } from './nuvens.js';

const FATIAS = 16;
const ALCANCE_DA_SOMBRA = 26;
const RAIO_DA_CUPULA = 2700;

/** O céu é pintado uma vez, no carregamento, e vira imagem parada. O sol faz a sombra de perto, em volta do carro. */
export function criarCeu(renderer, cena, clima, { larguraDoPanorama, passosDaNuvem, tamanhoDaSombra }) {
  const panorama = criarPanorama(larguraDoPanorama);
  const cupula = criarCupula(panorama.texture);
  const sol = criarSol(clima, tamanhoDaSombra);
  cena.add(cupula, sol, sol.target);
  [cupula, sol].forEach((peca) => peca.layers.enable(NO_REFLEXO));
  let semNuvens = null;

  // O programa das nuvens é o mais pesado de montar: começa logo, enquanto a avenida é erguida.
  const pincel = criarPasse(CEU_EM_PANORAMA, criarUniformes(clima, passosDaNuvem));
  const pincelPronto = pincel.montarPrograma(renderer, panorama);

  /** Pinta em fatias pra tela não travar; `aoAvancar` recebe de 0 a 1. */
  async function pintar(aoAvancar, respirar) {
    await pincelPronto;
    for (let fatia = 0; fatia < FATIAS; fatia += 1) {
      pintarFatia(renderer, pincel, panorama, fatia);
      aoAvancar((fatia + 1) / FATIAS);
      await respirar();
    }
    const reflexos = new PMREMGenerator(renderer);
    cena.environment = reflexos.fromEquirectangular(panorama.texture).texture;
    cena.environmentIntensity = clima.luzAmbiente;
    reflexos.dispose();
    pincel.dispose();
  }

  /** O céu limpo só é pintado se alguém desligar as nuvens. */
  function aplicar({ nuvens, sombras }) {
    if (!nuvens && !semNuvens) semNuvens = pintarSemNuvens();
    cupula.material.uniforms.uPanorama.value = (nuvens ? panorama : semNuvens).texture;
    sol.shadow.intensity = sombras && clima.temSombraDePerto ? 1 : 0;
  }

  function pintarSemNuvens() {
    const limpo = criarPanorama(larguraDoPanorama);
    const semNada = criarPasse(CEU_EM_PANORAMA, { ...criarUniformes(clima, 1), uCobertura: { value: 0 } });
    semNada.pintar(renderer, limpo);
    semNada.dispose();
    return limpo;
  }

  /** A sombra de perto anda de ponto em ponto pra borda não tremer. */
  function acompanhar({ x, y, z }) {
    cupula.position.set(x, 0, z);
    const passo = (ALCANCE_DA_SOMBRA * 2) / tamanhoDaSombra;
    const [px, pz] = [x, z].map((onde) => Math.round(onde / passo) * passo);
    sol.target.position.set(px, y, pz);
    sol.position.set(px, y, pz).addScaledVector(clima.direcaoDoSol, 60);
  }

  return { pintar, acompanhar, aplicar, panorama: panorama.texture };
}

function criarPanorama(largura) {
  const panorama = new WebGLRenderTarget(largura, largura / 2, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping });
  panorama.texture.mapping = EquirectangularReflectionMapping;
  return panorama;
}

function criarUniformes(clima, passos) {
  return {
    uSol: { value: clima.direcaoDoSol }, uCorDoSol: { value: clima.corDoSol }, uAlto: { value: clima.alto },
    uHorizonte: { value: clima.horizonte }, uHorizonteOposto: { value: clima.horizonteOposto },
    uSombraDaNuvem: { value: clima.sombraDaNuvem }, uCobertura: { value: clima.cobertura }, uDensidade: { value: clima.densidade }, uPassos: { value: passos },
  };
}

function pintarFatia(renderer, pincel, panorama, fatia) {
  const largura = Math.ceil(panorama.width / FATIAS);
  panorama.scissorTest = true;
  panorama.scissor.set(fatia * largura, 0, largura, panorama.height);
  pincel.pintar(renderer, panorama);
}

function criarCupula(panorama) {
  const material = new ShaderMaterial({
    uniforms: { uPanorama: { value: panorama } },
    side: BackSide,
    depthWrite: false,
    vertexShader: /* glsl */`
      varying vec3 vDirecao;
      void main() {
        vDirecao = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vDirecao;
      uniform sampler2D uPanorama;
      void main() {
        vec3 d = normalize(vDirecao);
        vec2 uv = vec2(atan(d.z, d.x) / 6.28318531 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.14159265 + 0.5);
        // textureLod evita a costura onde o ângulo dá a volta.
        gl_FragColor = vec4(textureLod(uPanorama, uv, 0.0).rgb, 1.0);
      }`,
  });
  const cupula = new Mesh(new SphereGeometry(RAIO_DA_CUPULA, 48, 32), material);
  cupula.frustumCulled = false;
  cupula.renderOrder = -10;
  return cupula;
}

function criarSol(clima, tamanhoDaSombra) {
  const sol = new DirectionalLight(clima.corDoSol, clima.luzDoSol);
  sol.castShadow = true;
  sol.shadow.mapSize.set(tamanhoDaSombra, tamanhoDaSombra);
  Object.assign(sol.shadow.camera, { left: -ALCANCE_DA_SOMBRA, right: ALCANCE_DA_SOMBRA, top: ALCANCE_DA_SOMBRA, bottom: -ALCANCE_DA_SOMBRA, near: 5, far: 140 });
  sol.shadow.normalBias = 0.025;
  sol.shadow.bias = -0.0004;
  sol.shadow.radius = 2.4;
  return sol;
}
