import { BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, PMREMGenerator, Scene, Vector2 } from 'three';

const ESCURECE_EM = 55; //         m da boca pra dentro
const LAMPADAS_A_CADA = 24; //     m: dezesseis acesos e oito apagados, o mesmo compasso da fileira do teto

/**
 * A luz de dentro do túnel. Lá não chega sol nem céu: quem ilumina é a fileira de lâmpadas do teto. A rua e o tubo
 * leem isso no programa deles, e `medirEscuro` diz quanto está escuro num ponto do percurso.
 */
export function criarLuzDoTunel({ avenida }) {
  const [primeiro, ultimo] = [avenida.tuneis[0], avenida.tuneis.at(-1)];
  const [acaba, comeca] = [primeiro.ate * avenida.passo, ultimo.de * avenida.passo];
  const uniformes = { uTuneis: { value: new Vector2(acaba, comeca) } };

  function medirEscuro(s) {
    const [noPrimeiro, noUltimo] = [(acaba - s) / ESCURECE_EM, (s - comeca) / ESCURECE_EM];
    return Math.max(0, Math.min(1, Math.max(noPrimeiro, noUltimo)));
  }

  return { uniformes, medirEscuro };
}

/** O que a lataria reflete lá dentro: paredes escuras e a fileira de luz no teto. `tamanho` igual ao do céu não cria programa novo. */
export function criarReflexoDoTunel(renderer, tamanho) {
  const cena = new Scene();
  const parede = new Mesh(new BoxGeometry(14, 9, 60), new MeshBasicMaterial({ color: new Color(0.05, 0.042, 0.03), side: BackSide }));
  const lampadas = [-22, -11, 0, 11, 22].map((z) => {
    const lampada = new Mesh(new BoxGeometry(1.3, 0.1, 7), new MeshBasicMaterial({ color: new Color(9, 6.8, 4) }));
    lampada.position.set(0, 3.9, z);
    return lampada;
  });
  cena.add(parede, ...lampadas);
  const gerador = new PMREMGenerator(renderer);
  const { texture } = gerador.fromScene(cena, 0.01, 0.1, 100, { size: tamanho });
  gerador.dispose();
  return texture;
}

/** Quem usa precisa ter `metros` (do percurso), `ladoNoTunel` e `alturaNoTunel` no meio do programa. */
export const LUZ_DO_TUNEL = /* glsl */`
uniform vec2 uTuneis;
float medirEscuro(float metros) {
  float noPrimeiro = 1.0 - smoothstep(uTuneis.x - ${ESCURECE_EM.toFixed(1)}, uTuneis.x + 1.0, metros);
  float noUltimo = smoothstep(uTuneis.y - 1.0, uTuneis.y + ${ESCURECE_EM.toFixed(1)}, metros);
  return max(noPrimeiro, noUltimo);
}
vec3 acenderLampadas(float metros, float lado, float altura) {
  float compasso = 0.5 - 0.5 * cos((metros / ${LAMPADAS_A_CADA.toFixed(1)} - 0.1667) * 6.28318531);
  float ateALampada = length(vec2(lado * 0.8, altura - 7.7));
  return vec3(1.0, 0.76, 0.44) * (0.3 + 0.8 * compasso) * 14.0 / (6.0 + ateALampada * ateALampada);
}
`;

export const CLAREAR_NO_TUNEL = /* glsl */`
outgoingLight = mix(outgoingLight, diffuseColor.rgb * acenderLampadas(metros, ladoNoTunel, alturaNoTunel), medirEscuro(metros));
#include <opaque_fragment>
`;
