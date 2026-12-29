import { BufferAttribute, BufferGeometry } from 'three';

/**
 * Faixa colada na pista entre dois lados. O atributo `pista` leva (d, s) pro programa da placa saber onde está.
 * Com `altura`, a faixa fica em pé (barreira) em vez de deitada (asfalto, zebra).
 */
export function criarFita(tracado, { de = 0, ate = tracado.comprimento, esquerda, direita, acima = 0, altura = 0, passo = 1 }) {
  const fatias = Math.max(1, Math.ceil((ate - de) / passo));
  const posicoes = new Float32Array((fatias + 1) * 6);
  const lugares = new Float32Array((fatias + 1) * 4);
  const indices = [];
  for (let i = 0; i <= fatias; i += 1) {
    // No fim da volta inteira o metro é o comprimento, não zero: a pintura não pula.
    const s = de + ((ate - de) * i) / fatias;
    [[esquerda, 0], [direita, altura]].forEach(([d, sobe], lado) => {
      const { x, y, z } = tracado.posicionar(s, d);
      posicoes.set([x, y + acima + sobe, z], i * 6 + lado * 3);
      lugares.set([d, s], i * 4 + lado * 2);
    });
    if (i > 0) indices.push(...ligarFatia(i));
  }
  const geometria = new BufferGeometry();
  geometria.setAttribute('position', new BufferAttribute(posicoes, 3));
  geometria.setAttribute('pista', new BufferAttribute(lugares, 2));
  geometria.setIndex(indices);
  geometria.computeVertexNormals();
  return geometria;
}

function ligarFatia(i) {
  const [a, b, c, d] = [(i - 1) * 2, (i - 1) * 2 + 1, i * 2, i * 2 + 1];
  return [a, b, c, b, d, c];
}

/** Cada curva com raio até `raioMaximo`, em metros da régua: onde a zebra aparece. */
export function acharCurvasFechadas({ pontos }, raioMaximo) {
  const curvas = [];
  pontos.forEach(({ raio, lado, s }) => {
    if (raio > raioMaximo) return;
    const ultima = curvas.at(-1);
    if (ultima && s - ultima.ate < 1.6 && ultima.lado === lado) ultima.ate = s;
    else curvas.push({ de: s, ate: s, lado, raio });
  });
  return curvas;
}
