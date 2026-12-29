import { Color, CustomBlending, DoubleSide, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Mesh, OrthographicCamera, RGFormat, Scene, ShaderMaterial, SrcColorFactor, UnsignedByteType, Vector2, Vector4, WebGLRenderTarget, ZeroFactor } from 'three';

/**
 * A sombra comprida das árvores e dos prédios. O sol não anda (só troca de lugar com a lua): cada coisa é deitada no chão na direção contrária
 * dele e carimbada numa imagem vista de cima, que o asfalto, a grama e o carro leem depois. São duas camadas: a das
 * construções no vermelho e a do resto (planta, poste) no verde. O chão lê as duas; a parede precisa delas separadas.
 * `caixa` é o pedaço do mundo que a imagem cobre; na avenida ela anda com o carro (`mudarCaixa`).
 */
export function criarSombraLarga(caixa, clima, tamanho) {
  const alvo = new WebGLRenderTarget(tamanho, Math.round((tamanho * caixa.fundo) / caixa.largura), {
    format: RGFormat, type: UnsignedByteType, depthBuffer: false, samples: 4, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, anisotropy: 4,
  });
  const uniformes = {
    uSombraLarga: { value: alvo.texture },
    uCaixaDaSombra: { value: new Vector4() },
    uSolDeitado: { value: new Vector2() },
    uTemSombraLarga: { value: 0 },
  };
  clima.seguir(({ direcaoDoSol: { x, y, z } }) => uniformes.uSolDeitado.value.set(x, z).divideScalar(y));
  const cena = new Scene();
  // A câmera nem é usada pra projetar: o programa já devolve o lugar na imagem.
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const copias = new WeakMap();
  const materiais = new Map();
  let isLigada = true;
  mudarCaixa(caixa);

  function mudarCaixa({ x0, z0, largura, fundo }) {
    uniformes.uCaixaDaSombra.value.set(x0, z0, 1 / largura, 1 / fundo);
  }

  /** `malhas` são as que fazem sombra: InstancedMesh ou Mesh, ou a malha dos prédios (que traz a altura de cada canto). */
  function carimbar(renderer, malhas) {
    cena.clear();
    malhas.forEach((malha) => cena.add(pegarCopia(malha)));
    const [corDeAntes, alfaDeAntes] = [renderer.getClearColor(new Color()), renderer.getClearAlpha()];
    renderer.setClearColor(0xffffff, 1);
    renderer.setRenderTarget(alvo);
    renderer.clear();
    renderer.render(cena, camera);
    renderer.setRenderTarget(null);
    renderer.setClearColor(corDeAntes, alfaDeAntes);
    uniformes.uTemSombraLarga.value = isLigada ? 1 : 0;
  }

  function aplicar({ sombras }) {
    isLigada = sombras;
    uniformes.uTemSombraLarga.value = isLigada ? 1 : 0;
  }

  function pegarCopia(malha) {
    const pronta = copias.get(malha);
    if (pronta) return pronta;
    const copia = malha.isInstancedMesh ? new InstancedMesh(malha.geometry, pegarMaterial(malha), malha.count) : new Mesh(malha.geometry, pegarMaterial(malha));
    if (malha.isInstancedMesh) copia.instanceMatrix = malha.instanceMatrix;
    malha.updateWorldMatrix(true, false);
    copia.matrixAutoUpdate = false;
    copia.matrix.copy(malha.matrixWorld);
    copia.frustumCulled = false;
    copias.set(malha, copia);
    return copia;
  }

  /** Um programa por desenho de folha (e um pros prédios): copiar a malha não cria programa novo. */
  function pegarMaterial(malha) {
    const isPredio = malha.name === 'predios';
    const nivel = malha.name === 'obra' ? malha.userData.nivel : null;
    const desenho = malha.material.alphaTest > 0 ? malha.material.map : null;
    const chave = isPredio ? 'predios' : nivel !== null ? 'obra' : desenho?.uuid ?? 'cheia';
    if (!materiais.has(chave)) materiais.set(chave, new ShaderMaterial({
      uniforms: { ...uniformes, uDesenho: { value: desenho }, uNivel: { value: nivel } }, defines: { ...(isPredio && { IS_PREDIO: 1 }), ...(nivel !== null && { IS_OBRA: 1 }), ...(desenho && { TEM_DESENHO: 1 }) },
      vertexShader: VERTICE, fragmentShader: FRAGMENTO, side: DoubleSide, depthTest: false, depthWrite: false,
      blending: CustomBlending, blendSrc: ZeroFactor, blendDst: SrcColorFactor, // multiplica: cada um escurece só a camada dele
    }));
    return materiais.get(chave);
  }

  return { uniformes, carimbar, mudarCaixa, aplicar };
}

const VERTICE = /* glsl */`
uniform vec4 uCaixaDaSombra;
uniform vec2 uSolDeitado;
varying vec2 vDesenho;
#ifdef IS_PREDIO
attribute vec4 parede;
attribute vec4 jeito;
#endif
#ifdef IS_OBRA
uniform float uNivel;
#endif
void main() {
  vec4 lugar = vec4(position, 1.0);
  vec4 pe = vec4(0.0, 0.0, 0.0, 1.0);
  #ifdef USE_INSTANCING
  lugar = instanceMatrix * lugar;
  pe = instanceMatrix * pe;
  #endif
  vec3 mundo = (modelMatrix * lugar).xyz;
  float alto = max(mundo.y - (modelMatrix * pe).y, 0.0);
  vDesenho = vec2(0.0);
  #ifdef IS_PREDIO
  // Na parede a altura vem no segundo número; na laje, é a altura do prédio (a caixa d'água fica de fora).
  alto = parede.z > 0.01 ? min(max(parede.y, 0.0), 100.0) : jeito.z;
  #endif
  #ifdef IS_OBRA
  alto = max(mundo.y - uNivel, 0.0);
  #endif
  #ifdef TEM_DESENHO
  vDesenho = uv;
  #endif
  vec2 noChao = (mundo.xz - uSolDeitado * alto - uCaixaDaSombra.xy) * uCaixaDaSombra.zw;
  gl_Position = vec4(noChao * 2.0 - 1.0, 0.0, 1.0);
}
`;

const FRAGMENTO = /* glsl */`
varying vec2 vDesenho;
uniform sampler2D uDesenho;
void main() {
  #ifdef TEM_DESENHO
  if (texture2D(uDesenho, vDesenho).a < 0.4) discard;
  #endif
  #if defined(IS_PREDIO) || defined(IS_OBRA)
  gl_FragColor = vec4(0.0, 1.0, 1.0, 1.0);
  #else
  gl_FragColor = vec4(1.0, 0.0, 1.0, 1.0);
  #endif
}
`;
