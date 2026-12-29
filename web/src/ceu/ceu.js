import { BackSide, DirectionalLight, EquirectangularReflectionMapping, HalfFloatType, LinearFilter, Mesh, PMREMGenerator, RepeatWrapping, ShaderMaterial, SphereGeometry, WebGLRenderTarget } from 'three';
import { NO_REFLEXO } from '../imagem/espelho.js';
import { criarPasse } from '../imagem/passe.js';
import { CEU_EM_PANORAMA } from './nuvens.js';

const FATIAS = 16;
const ALCANCE_DA_SOMBRA = 26;
const RAIO_DA_CUPULA = 2700;

/**
 * Cada céu (dia, dia de chuva, noite) é pintado uma vez, no carregamento, e vira imagem parada: trocar de hora é trocar de
 * imagem. O sol, ou a lua, faz a sombra de perto, em volta do carro.
 */
export function criarCeu(renderer, cena, clima, { larguraDoPanorama, passosDaNuvem, tamanhoDaSombra }) {
  const panoramas = new Map(clima.listarCeus().map((ceu) => [ceu.ceu, { panorama: criarPanorama(larguraDoPanorama), pincel: criarPasse(CEU_EM_PANORAMA, criarUniformes(ceu, passosDaNuvem)), limpo: null, reflexo: null }]));
  const cupula = criarCupula();
  const sol = criarSol(tamanhoDaSombra);
  cena.add(cupula, sol, sol.target);
  [cupula, sol].forEach((peca) => peca.layers.enable(NO_REFLEXO));
  let temNuvens = true;
  let temSombras = true;

  // O programa das nuvens é o mais pesado de montar: começa logo, enquanto a avenida é erguida. Os céus dividem o mesmo.
  const ceus = [...panoramas.values()];
  const pincelPronto = ceus[0].pincel.montarPrograma(renderer, ceus[0].panorama);

  /** Pinta em fatias pra tela não travar; `aoAvancar` recebe de 0 a 1. */
  async function pintar(aoAvancar, respirar) {
    await pincelPronto;
    for (const [i, { panorama, pincel }] of ceus.entries()) {
      for (let fatia = 0; fatia < FATIAS; fatia += 1) {
        pintarFatia(renderer, pincel, panorama, fatia);
        aoAvancar((i + (fatia + 1) / FATIAS) / ceus.length);
        await respirar();
      }
    }
    // O que cada céu joga de luz nas coisas.
    const reflexos = new PMREMGenerator(renderer);
    panoramas.forEach((pronto) => { pronto.reflexo = reflexos.fromEquirectangular(pronto.panorama.texture).texture; });
    reflexos.dispose();
    clima.seguir(vestir);
  }

  function vestir() {
    const agora = panoramas.get(clima.ceu);
    if (!temNuvens) agora.limpo ??= pintarSemNuvens(agora.pincel);
    cupula.material.uniforms.uPanorama.value = (temNuvens ? agora.panorama : agora.limpo).texture;
    cena.environment = agora.reflexo;
    cena.environmentIntensity = clima.luzAmbiente;
    sol.color.copy(clima.corDoSol);
    sol.intensity = clima.luzDoSol;
    sol.shadow.intensity = temSombras && clima.temSombraDePerto ? 1 : 0;
  }

  /** O céu limpo só é pintado se alguém desligar as nuvens. O pincel fica guardado: montar outro travava o jogo por um segundo. */
  function aplicar({ nuvens, sombras }) {
    [temNuvens, temSombras] = [nuvens, sombras];
    vestir();
  }

  function pintarSemNuvens(pincel) {
    const limpo = criarPanorama(larguraDoPanorama);
    pincel.uniformes.uCobertura.value = 0;
    pincel.uniformes.uPassos.value = 1;
    pincel.pintar(renderer, limpo);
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

  return { pintar, acompanhar, aplicar };
}

function criarPanorama(largura) {
  const panorama = new WebGLRenderTarget(largura, largura / 2, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping });
  panorama.texture.mapping = EquirectangularReflectionMapping;
  return panorama;
}

function criarUniformes(ceu, passos) {
  return {
    uSol: { value: ceu.direcaoDoSol }, uCorDoSol: { value: ceu.corDoSol }, uAlto: { value: ceu.alto },
    uHorizonte: { value: ceu.horizonte }, uHorizonteOposto: { value: ceu.horizonteOposto },
    uSombraDaNuvem: { value: ceu.sombraDaNuvem }, uCobertura: { value: ceu.cobertura }, uDensidade: { value: ceu.densidade }, uPassos: { value: passos },
  };
}

function pintarFatia(renderer, pincel, panorama, fatia) {
  const largura = Math.ceil(panorama.width / FATIAS);
  panorama.scissorTest = true;
  panorama.scissor.set(fatia * largura, 0, largura, panorama.height);
  pincel.pintar(renderer, panorama);
}

function criarCupula() {
  const material = new ShaderMaterial({
    uniforms: { uPanorama: { value: null } },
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

function criarSol(tamanhoDaSombra) {
  const sol = new DirectionalLight();
  sol.castShadow = true;
  sol.shadow.mapSize.set(tamanhoDaSombra, tamanhoDaSombra);
  Object.assign(sol.shadow.camera, { left: -ALCANCE_DA_SOMBRA, right: ALCANCE_DA_SOMBRA, top: ALCANCE_DA_SOMBRA, bottom: -ALCANCE_DA_SOMBRA, near: 5, far: 140 });
  sol.shadow.normalBias = 0.025;
  sol.shadow.bias = -0.0004;
  sol.shadow.radius = 2.4;
  return sol;
}
