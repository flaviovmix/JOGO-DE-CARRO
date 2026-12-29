import { Color, DoubleSide, HalfFloatType, LinearFilter, Mesh, OrthographicCamera, RGFormat, Scene, ShaderMaterial, Vector4, WebGLRenderTarget } from 'three';

const NITIDEZ = 512;
const ANDA_A_CADA = 9; //    m: de quanto em quanto a imagem é refeita

/**
 * Uma foto do chão vista de cima, em volta da câmera, pros fios de grama saberem onde nascer: no vermelho a
 * altura, no verde quantos metros faltam pra beira do gramado (negativo no asfalto e na calçada).
 */
export function criarChaoVistoDeCima(lado) {
  const alvo = new WebGLRenderTarget(NITIDEZ, NITIDEZ, { format: RGFormat, type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter });
  const uniformes = { uChao: { value: alvo.texture }, uCaixaDoChao: { value: new Vector4(0, 0, 1 / lado, 1 / lado) }, uBaseDoChao: { value: 0 } };
  const cena = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const materiais = Object.fromEntries(['rua', 'terreno', 'duro', 'detalhe', 'agulha'].map((nome) => [nome, new ShaderMaterial({
    uniforms: uniformes, defines: { [`IS_${nome.toUpperCase()}`]: 1 }, vertexShader: VERTICE, fragmentShader: FRAGMENTO, side: DoubleSide, depthTest: false, depthWrite: false,
  })]));
  const copias = new WeakMap();
  let centro = null;

  /** `camadas`: { terreno, duro, detalhe, rua, agulha }, listas de malhas; a de depois cobre a de antes. */
  function fotografar(renderer, { x, y, z }, camadas, temNovidade) {
    if (centro && !temNovidade && Math.hypot(x - centro.x, z - centro.z) < ANDA_A_CADA) return;
    centro = { x, z };
    uniformes.uCaixaDoChao.value.set(x - lado / 2, z - lado / 2, 1 / lado, 1 / lado);
    uniformes.uBaseDoChao.value = y;
    cena.clear();
    ['terreno', 'duro', 'detalhe', 'rua', 'agulha'].forEach((nome, ordem) => (camadas[nome] ?? []).forEach((malha) => cena.add(pegarCopia(malha, nome, ordem))));
    const [corDeAntes, alfaDeAntes] = [renderer.getClearColor(new Color()), renderer.getClearAlpha()];
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(alvo);
    renderer.clear();
    renderer.render(cena, camera);
    renderer.setRenderTarget(null);
    renderer.setClearColor(corDeAntes, alfaDeAntes);
  }

  function pegarCopia(malha, nome, ordem) {
    if (!copias.has(malha)) {
      const copia = new Mesh(malha.geometry, materiais[nome]);
      malha.updateWorldMatrix(true, false);
      copia.matrixAutoUpdate = false;
      copia.matrix.copy(malha.matrixWorld);
      copia.frustumCulled = false;
      copia.renderOrder = ordem;
      copias.set(malha, copia);
    }
    return copias.get(malha);
  }

  return { uniformes, fotografar };
}

const VERTICE = /* glsl */`
uniform vec4 uCaixaDoChao;
uniform float uBaseDoChao;
varying float vAltura;
#ifdef IS_RUA
attribute vec4 faixa;
attribute vec2 jeito;
varying vec4 vFaixa;
varying vec2 vJeito;
#endif
#ifdef IS_DETALHE
attribute vec4 chao;
varying float vChao;
#endif
void main() {
  vec3 mundo = (modelMatrix * vec4(position, 1.0)).xyz;
  vAltura = mundo.y - uBaseDoChao;
  #ifdef IS_RUA
  vFaixa = faixa;
  vJeito = jeito;
  #endif
  #ifdef IS_DETALHE
  vChao = chao.w;
  #endif
  vec2 naFoto = (mundo.xz - uCaixaDoChao.xy) * uCaixaDoChao.zw;
  // A textura é lida com o z crescendo pra cima: a face que olha pro céu fica de costas, por isso os dois lados valem.
  gl_Position = vec4(naFoto * 2.0 - 1.0, 0.0, 1.0);
}
`;

const FRAGMENTO = /* glsl */`
varying float vAltura;
#ifdef IS_RUA
varying vec4 vFaixa;
varying vec2 vJeito;
#endif
#ifdef IS_DETALHE
varying float vChao;
#endif
void main() {
  float ateABeira = 0.45; // no terreno solto a grama nasce rala; cheia, só no canteiro
  #if defined(IS_DURO) || defined(IS_AGULHA)
  ateABeira = -3.0;
  #endif
  #ifdef IS_DETALHE
  ateABeira = abs(vChao - 3.0) < 0.5 ? 1.2 : abs(vChao - 4.0) < 0.5 ? 0.5 : -3.0;
  #endif
  #ifdef IS_RUA
  bool isGramado = floor(vJeito.x + 0.5) == 2.0 && vJeito.y < 0.4;
  ateABeira = isGramado ? min(vFaixa.x, vFaixa.y - vFaixa.x) - 0.3 : -3.0;
  #endif
  gl_FragColor = vec4(vAltura, ateABeira, 0.0, 1.0);
}
`;
