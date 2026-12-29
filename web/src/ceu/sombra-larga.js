import { Color, DoubleSide, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Mesh, OrthographicCamera, RedFormat, Scene, ShaderMaterial, UnsignedByteType, Vector2, Vector4, WebGLRenderTarget } from 'three';

/**
 * A sombra comprida do fim de tarde na pista inteira. O sol não anda, então ela é desenhada uma vez só:
 * cada árvore é deitada no chão na direção contrária do sol e carimbada numa imagem vista de cima.
 */
export function criarSombraLarga({ grade }, direcaoDoSol, tamanho) {
  const largura = (grade.colunas - 1) * grade.passo;
  const fundo = (grade.linhas - 1) * grade.passo;
  const alvo = new WebGLRenderTarget(tamanho, Math.round((tamanho * fundo) / largura), {
    format: RedFormat, type: UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, anisotropy: 4,
  });
  const solDeitado = new Vector2(direcaoDoSol.x, direcaoDoSol.z).divideScalar(direcaoDoSol.y).multiplyScalar(1);
  const uniformes = {
    uSombraLarga: { value: alvo.texture },
    uCaixaDaSombra: { value: new Vector4(grade.x0, grade.z0, 1 / largura, 1 / fundo) },
    uSolDeitado: { value: solDeitado },
    uTemSombraLarga: { value: 0 },
  };

  /** `malhas` são as que fazem sombra: InstancedMesh ou Mesh. */
  function carimbar(renderer, malhas) {
    const cena = new Scene();
    malhas.forEach((malha) => cena.add(copiarPraSombra(malha, uniformes)));
    // A câmera nem é usada pra projetar: o programa já devolve o lugar na imagem.
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const [corDeAntes, alfaDeAntes] = [renderer.getClearColor(new Color()), renderer.getClearAlpha()];
    renderer.setClearColor(0xffffff, 1);
    renderer.setRenderTarget(alvo);
    renderer.clear();
    renderer.render(cena, camera);
    renderer.setRenderTarget(null);
    renderer.setClearColor(corDeAntes, alfaDeAntes);
    uniformes.uTemSombraLarga.value = 1;
  }

  return { uniformes, carimbar };
}

function copiarPraSombra(malha, uniformes) {
  const material = new ShaderMaterial({
    uniforms: { ...uniformes, uDesenho: { value: malha.material.map ?? null }, uTemDesenho: { value: malha.material.alphaTest > 0 ? 1 : 0 } },
    vertexShader: VERTICE, fragmentShader: FRAGMENTO, side: DoubleSide, depthTest: false, depthWrite: false,
  });
  const copia = malha.isInstancedMesh ? new InstancedMesh(malha.geometry, material, malha.count) : new Mesh(malha.geometry, material);
  if (malha.isInstancedMesh) copia.instanceMatrix = malha.instanceMatrix;
  malha.updateWorldMatrix(true, false);
  copia.matrixAutoUpdate = false;
  copia.matrix.copy(malha.matrixWorld);
  copia.frustumCulled = false;
  return copia;
}

const VERTICE = /* glsl */`
uniform vec4 uCaixaDaSombra;
uniform vec2 uSolDeitado;
varying vec2 vDesenho;
void main() {
  vDesenho = uv;
  vec4 lugar = vec4(position, 1.0);
  vec4 pe = vec4(0.0, 0.0, 0.0, 1.0);
  #ifdef USE_INSTANCING
  lugar = instanceMatrix * lugar;
  pe = instanceMatrix * pe;
  #endif
  vec3 mundo = (modelMatrix * lugar).xyz;
  float alto = max(mundo.y - (modelMatrix * pe).y, 0.0);
  vec2 noChao = (mundo.xz - uSolDeitado * alto - uCaixaDaSombra.xy) * uCaixaDaSombra.zw;
  gl_Position = vec4(noChao * 2.0 - 1.0, 0.0, 1.0);
}
`;

const FRAGMENTO = /* glsl */`
varying vec2 vDesenho;
uniform sampler2D uDesenho;
uniform float uTemDesenho;
void main() {
  if (uTemDesenho > 0.5 && texture2D(uDesenho, vDesenho).a < 0.4) discard;
  gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
}
`;
