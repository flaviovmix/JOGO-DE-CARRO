import { Color, ShapeUtils, Vector2 } from 'three';
import { criarMontagem } from '../montagem.js';

/** O desenho que o programa da placa faz por cima da cor (os números são os do material-da-obra.js). */
export const PADRAO = { reboco: 0, vidro: 1, telha: 2, chapa: 3, concreto: 4, folhagem: 5, pastilha: 6, luz: 7, vitrine: 8, brise: 9 };

const cor = new Color();

/** Uma tinta: a cor em número de tela, se brilha, se é metal, que desenho leva e quanto acende de noite. */
export function criarTinta(hexadecimal, { aspereza = 0.85, metal = 0, padrao = 'reboco', acende = 0 } = {}) {
  const { r, g, b } = cor.set(hexadecimal);
  return { cor: [r, g, b], acabamento: [aspereza, metal, PADRAO[padrao], acende] };
}

/** A mesma tinta com luz de noite: refletor no pé da parede. */
export function iluminar(tinta, quanto) {
  return { ...tinta, acabamento: [...tinta.acabamento.slice(0, 3), quanto] };
}

/**
 * A bancada das construções do trecho: caixas, paredes, lajes, colunas e tubos com cor e acabamento, tudo numa malha só.
 * As medidas entram no mundo do jogo, e a altura conta do chão do trecho (y = 0 é o chão).
 */
export function criarObra(origem, nivel) {
  const montagem = criarMontagem({ position: 3, normal: 3, uv: 2, cor: 3, acabamento: 4 });
  const base = nivel - origem.y;

  /** Quatro cantos em ordem (a e b embaixo, c e d em cima), com o desenho medido em metros. */
  function quadro(cantos, normal, tinta, medidas) {
    montagem.retangulo(cantos.map(([x, y, z]) => [x - origem.x, y + base, z - origem.z]), normal, medidas.map((uv) => [uv, tinta.cor, tinta.acabamento]));
  }

  /** Um pedaço de parede: `face` vem do medirFace; u corre na parede, y sobe, `salto` é quanto sai pra fora. */
  function naFace(face, [u0, u1], [y0, y1], salto, tinta) {
    if (u1 - u0 < 0.01 || y1 - y0 < 0.01) return;
    const em = (u, y) => { const p = face.em(u, salto); return [p.x, y, p.y]; };
    quadro([em(u1, y0), em(u0, y0), em(u1, y1), em(u0, y1)], [face.normal.x, 0, face.normal.y], tinta, [[u1, y0], [u0, y0], [u1, y1], [u0, y1]]);
  }

  /** Um bloco que sai da parede de `de` até `ate` metros: frente, tampo, fundo e os dois lados. */
  function blocoNaFace(face, [u0, u1], [y0, y1], [de, ate], tinta) {
    naFace(face, [u0, u1], [y0, y1], ate, tinta);
    const em = (u, y, salto) => { const p = face.em(u, salto); return [p.x, y, p.y]; };
    const largura = u1 - u0;
    const sai = ate - de;
    quadro([em(u1, y1, ate), em(u0, y1, ate), em(u1, y1, de), em(u0, y1, de)], [0, 1, 0], tinta, [[u1, 0], [u0, 0], [u1, sai], [u0, sai]]);
    quadro([em(u1, y0, de), em(u0, y0, de), em(u1, y0, ate), em(u0, y0, ate)], [0, -1, 0], tinta, [[largura, 0], [0, 0], [largura, sai], [0, sai]]);
    const lado = [face.aoLongo.x, 0, face.aoLongo.y];
    quadro([em(u0, y0, ate), em(u0, y0, de), em(u0, y1, ate), em(u0, y1, de)], lado.map((valor) => -valor), tinta, [[sai, y0], [0, y0], [sai, y1], [0, y1]]);
    quadro([em(u1, y0, de), em(u1, y0, ate), em(u1, y1, de), em(u1, y1, ate)], lado, tinta, [[0, y0], [sai, y0], [0, y1], [sai, y1]]);
  }

  /** As paredes lisas de um contorno e, se pedir, o tampo e o fundo. */
  function prisma(contorno, y0, y1, tinta, { tampo = tinta, fundo = null } = {}) {
    const cantos = emOrdem(contorno);
    medirFaces(cantos).forEach((face) => naFace(face, [0, face.largura], [y0, y1], 0, tinta));
    if (tampo) laje(cantos, y1, tampo, 1);
    if (fundo) laje(cantos, y0, fundo, -1);
  }

  function laje(contorno, y, tinta, lado = 1) {
    const cantos = emOrdem(contorno);
    const primeiro = cantos.map(({ x, y: z }) => montagem.ponto([x - origem.x, y + base, z - origem.z], [0, lado, 0], [x, z], tinta.cor, tinta.acabamento))[0];
    ShapeUtils.triangulateShape(cantos, []).forEach(([a, b, c]) => {
      if (lado > 0) montagem.triangulo(primeiro + a, primeiro + c, primeiro + b);
      else montagem.triangulo(primeiro + a, primeiro + b, primeiro + c);
    });
  }

  /** Caixa em pé: (x, z) é o meio dela, `rumo` é pra onde a largura fica atravessada (0 olha pra -z). */
  function caixa({ x, z, y = 0, largura, altura, fundura, rumo = 0 }, tinta, tampas = {}) {
    prisma(fazerRetangulo(x, z, largura, fundura, rumo), y, y + altura, tinta, { tampo: tinta, fundo: y > 0.05 ? tinta : null, ...tampas });
  }

  /** Coluna redonda, ou cone quando os dois raios mudam. */
  function cilindro({ x, z, y = 0, altura, raio, raioEmCima = raio, lados = 10 }, tinta) {
    const roda = (r, k) => { const angulo = (k / lados) * Math.PI * 2; return [x + Math.cos(angulo) * r, z + Math.sin(angulo) * r]; };
    for (let k = 0; k < lados; k += 1) {
      const [[ax, az], [bx, bz], [cx, cz], [dx, dz]] = [roda(raio, k + 1), roda(raio, k), roda(raioEmCima, k + 1), roda(raioEmCima, k)];
      const meio = ((k + 0.5) / lados) * Math.PI * 2;
      const u = (k / lados) * Math.PI * 2 * raio;
      quadro([[bx, y, bz], [ax, y, az], [dx, y + altura, dz], [cx, y + altura, cz]].map((canto) => canto), [Math.cos(meio), 0, Math.sin(meio)], tinta, [[u, y], [u + 1, y], [u, y + altura], [u + 1, y + altura]]);
    }
  }

  /** Um tubo quadrado entre dois pontos quaisquer do espaço: cabo, braço, mão-francesa. */
  function barra([ax, ay, az], [bx, by, bz], grossura, tinta) {
    const comprimento = Math.hypot(bx - ax, by - ay, bz - az) || 1;
    const direcao = [(bx - ax) / comprimento, (by - ay) / comprimento, (bz - az) / comprimento];
    const cima = Math.abs(direcao[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const lado = normalizar(cruzar(direcao, cima));
    const topo = cruzar(lado, direcao);
    [lado, topo, lado.map((v) => -v), topo.map((v) => -v)].forEach((normal, i, todos) => {
      const vizinho = todos[(i + 1) % 4];
      const canto = ([x, y, z], sinal) => [0, 1, 2].map((eixo) => [x, y, z][eixo] + (normal[eixo] + vizinho[eixo] * sinal) * (grossura / 2));
      quadro([canto([ax, ay, az], 1), canto([ax, ay, az], -1), canto([bx, by, bz], 1), canto([bx, by, bz], -1)], normal, tinta, [[0, 0], [grossura, 0], [0, comprimento], [grossura, comprimento]]);
    });
  }

  /** Uma casca feita de fileiras de pontos: telhado curvo, toldo, abóbada. Cada fileira é [[x, y, z], ...]. */
  function casca(fileiras, tinta, { isDosDoisLados = false } = {}) {
    let v = 0;
    fileiras.slice(1).forEach((fileira, i) => {
      const antes = fileiras[i];
      const andou = Math.hypot(fileira[0][0] - antes[0][0], fileira[0][1] - antes[0][1], fileira[0][2] - antes[0][2]);
      let u = 0;
      for (let k = 1; k < fileira.length; k += 1) {
        const [a, b, c, d] = [antes[k - 1], antes[k], fileira[k - 1], fileira[k]];
        const normal = normalizar(cruzar(tirar(b, a), tirar(c, a)));
        const passo = Math.hypot(...tirar(b, a));
        const medidas = [[u, v], [u + passo, v], [u, v + andou], [u + passo, v + andou]];
        quadro([a, b, c, d], normal, tinta, medidas);
        if (isDosDoisLados) quadro([b, a, d, c], normal.map((valor) => -valor), tinta, [medidas[1], medidas[0], medidas[3], medidas[2]]);
        u += passo;
      }
      v += andou;
    });
  }

  /** Como a casca, mas de superfície lisa: cada ponto tem a normal da curva, e a luz corre sem quina (estátua, lona). */
  function cascaLisa(fileiras, tinta) {
    const colunas = fileiras[0].length;
    const isFechada = distanciar(fileiras.at(-1)[0], fileiras.at(-1)[colunas - 1]) < 0.01;
    const pegar = (i, k) => fileiras[Math.max(0, Math.min(fileiras.length - 1, i))][isFechada ? (k + colunas - 1) % (colunas - 1) : Math.max(0, Math.min(colunas - 1, k))];
    let anterior = null;
    fileiras.forEach((fileira, i) => {
      const pontos = fileira.map(([x, y, z], k) => {
        const normal = normalizar(cruzar(tirar(pegar(i, k + 1), pegar(i, k - 1)), tirar(pegar(i + 1, k), pegar(i - 1, k))));
        return montagem.ponto([x - origem.x, y + base, z - origem.z], normal, [k * 0.5, i * 0.5], tinta.cor, tinta.acabamento);
      });
      if (anterior) for (let k = 1; k < colunas; k += 1) montagem.quadro(anterior[k - 1], anterior[k], pontos[k - 1], pontos[k]);
      anterior = pontos;
    });
  }

  return { quadro, naFace, blocoNaFace, prisma, laje, caixa, cilindro, barra, casca, cascaLisa, montagem };
}

/** O contorno sempre no mesmo sentido de giro: a frente da parede olha pra fora. */
export function emOrdem(contorno) {
  return ShapeUtils.isClockWise(contorno) ? [...contorno].reverse() : contorno;
}

/** Cada parede de um contorno em ordem, com a régua dela: `em(u, salto)` dá o ponto no chão. */
export function medirFaces(contorno) {
  return contorno.map((a, i) => medirFace(a, contorno[(i + 1) % contorno.length])).filter(({ largura }) => largura > 0.05);
}

export function medirFace(a, b) {
  const largura = a.distanceTo(b);
  const aoLongo = b.clone().sub(a).divideScalar(largura || 1);
  const normal = new Vector2(aoLongo.y, -aoLongo.x);
  return { a, b, largura, aoLongo, normal, em: (u, salto = 0) => a.clone().addScaledVector(aoLongo, u).addScaledVector(normal, salto) };
}

export function fazerRetangulo(x, z, largura, fundura, rumo) {
  const [lado, frente] = [new Vector2(Math.cos(rumo), Math.sin(rumo)), new Vector2(Math.sin(rumo), -Math.cos(rumo))];
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new Vector2(x, z).addScaledVector(lado, (a * largura) / 2).addScaledVector(frente, (b * fundura) / 2));
}

function distanciar(a, b) {
  return Math.hypot(...tirar(a, b));
}

function tirar(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cruzar(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function normalizar(v) {
  const tamanho = Math.hypot(...v) || 1;
  return v.map((valor) => valor / tamanho);
}
