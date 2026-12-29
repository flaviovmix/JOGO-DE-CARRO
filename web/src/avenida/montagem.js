import { BufferAttribute, BufferGeometry } from 'three';

/**
 * Bancada pra montar uma malha ponto a ponto. `campos` diz quantos números cada ponto leva em cada atributo,
 * na ordem em que o `ponto` recebe: { position: 3, normal: 3, faixa: 4 }.
 */
export function criarMontagem(campos) {
  const nomes = Object.keys(campos);
  const listas = nomes.map(() => []);
  const indices = [];
  let quantos = 0;

  /** Um valor (lista de números) por campo. Devolve o número do ponto. */
  function ponto(...valores) {
    valores.forEach((valor, i) => listas[i].push(...valor));
    quantos += 1;
    return quantos - 1;
  }

  /** Dois triângulos: a e b são um lado, c e d o lado de frente (a-c e b-d são as beiras). */
  function quadro(a, b, c, d) {
    indices.push(a, b, c, b, d, c);
  }

  function triangulo(a, b, c) {
    indices.push(a, b, c);
  }

  /** Um retângulo solto no espaço, com a mesma normal nos quatro cantos; `extras` são os outros campos de cada canto. */
  function retangulo(cantos, normal, extras) {
    const [a, b, c, d] = cantos.map((canto, i) => ponto(canto, normal, ...(extras?.[i] ?? [])));
    quadro(a, b, c, d);
  }

  function terminar() {
    const geometria = new BufferGeometry();
    nomes.forEach((nome, i) => geometria.setAttribute(nome, new BufferAttribute(new Float32Array(listas[i]), campos[nome])));
    geometria.setIndex(quantos > 65535 ? new BufferAttribute(new Uint32Array(indices), 1) : new BufferAttribute(new Uint16Array(indices), 1));
    return geometria;
  }

  return { ponto, quadro, triangulo, retangulo, terminar, isVazia: () => indices.length === 0 };
}
