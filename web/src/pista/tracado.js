const PONTOS_POR_SALTO = 8;
const JANELA_DE_BUSCA = 12;

/** O traçado de uma pista desenhada por trechos (a pista de teste): volta fechada, um ponto por metro. */
export function criarTracado(pista) {
  const pontos = pista.trechos.reduce(andarUmTrecho, [{ x: 0, y: 0, z: 0, rumo: 0, raio: Infinity, lado: 0, s: 0 }]);
  const comprimento = pontos.pop().s; // o último ponto é a largada de novo
  return criarRegua(pontos, comprimento, { isFechado: true });
}

/**
 * A pista vira uma régua: `s` são os metros andados e `d` os metros pro lado (direita positiva).
 * Eixos do three.js: rumo 0 olha pra -z, virar pra direita aumenta o rumo, y é a altura.
 * Fechada, depois do último ponto vem o primeiro; aberta (a avenida), ela para nas pontas.
 */
export function criarRegua(pontos, comprimento, { isFechado }) {
  const total = pontos.length;
  const passo = comprimento / (isFechado ? total : total - 1);
  const ultimo = isFechado ? total - 1 : total - 2; // o último ponto de onde ainda se anda pra frente

  function normalizar(s) {
    if (!isFechado) return Math.max(0, Math.min(comprimento, s));
    return ((s % comprimento) + comprimento) % comprimento;
  }

  function vizinho(indice) {
    return isFechado ? (indice + total) % total : Math.max(0, Math.min(total - 1, indice));
  }

  function amostrar(s) {
    const andado = normalizar(s);
    let i = Math.min(ultimo, Math.floor(andado / passo));
    while (i > 0 && pontos[i].s > andado) i -= 1;
    while (i < ultimo && pontos[i + 1].s <= andado) i += 1;
    const a = pontos[i];
    const b = pontos[vizinho(i + 1)];
    const fim = isFechado && i === total - 1 ? comprimento : b.s;
    const f = Math.min(1, (andado - a.s) / (fim - a.s));
    return {
      x: misturar(a.x, b.x, f),
      y: misturar(a.y, b.y, f),
      z: misturar(a.z, b.z, f),
      rumo: a.rumo + diferencaDeAngulo(b.rumo, a.rumo) * f,
      curvatura: b.lado / b.raio,
      raio: b.raio,
    };
  }

  function posicionar(s, d) {
    const ponto = amostrar(s);
    return { ...ponto, x: ponto.x + Math.cos(ponto.rumo) * d, z: ponto.z + Math.sin(ponto.rumo) * d };
  }

  /** Onde (x, z) cai na régua. Com `dica` (o último ponto achado) procura só ali perto. */
  function localizar(x, z, dica = null) {
    const indice = dica === null ? acharNaPistaToda(x, z) : acharPerto(x, z, dica, JANELA_DE_BUSCA);
    const { x: px, z: pz, s, rumo } = pontos[indice];
    // Longe da pista e no miolo de uma curva, a projeção dispara: o ponto certo nunca passa de um passo do achado.
    const adiante = Math.max(-passo, Math.min(passo, (x - px) * Math.sin(rumo) - (z - pz) * Math.cos(rumo)));
    const noTrecho = amostrar(s + adiante);
    const ate = { x: x - noTrecho.x, z: z - noTrecho.z };
    return {
      indice,
      s: normalizar(s + adiante),
      d: ate.x * Math.cos(noTrecho.rumo) + ate.z * Math.sin(noTrecho.rumo),
      distancia: Math.hypot(ate.x, ate.z),
      y: noTrecho.y,
      rumo: noTrecho.rumo,
    };
  }

  function acharNaPistaToda(x, z) {
    let melhor = 0;
    let menor = Infinity;
    for (let i = 0; i < total; i += PONTOS_POR_SALTO) {
      const distancia = (pontos[i].x - x) ** 2 + (pontos[i].z - z) ** 2;
      if (distancia < menor) [menor, melhor] = [distancia, i];
    }
    return acharPerto(x, z, melhor, PONTOS_POR_SALTO);
  }

  function acharPerto(x, z, centro, alcance) {
    let melhor = centro;
    let menor = Infinity;
    for (let k = -alcance; k <= alcance; k += 1) {
      const i = vizinho(centro + k);
      const distancia = (pontos[i].x - x) ** 2 + (pontos[i].z - z) ** 2;
      if (distancia < menor) [menor, melhor] = [distancia, i];
    }
    return melhor;
  }

  return { pontos, comprimento, passo, isFechado, normalizar, amostrar, posicionar, localizar };
}

/** Acrescenta os pontos de um trecho, de metro em metro. A altura sai e chega plana: a pista não quebra na emenda. */
function andarUmTrecho(pontos, trecho) {
  const comeco = pontos.at(-1);
  const quantos = Math.max(trecho.tipo === 'reta' ? 1 : 2, Math.round(trecho.metros));
  for (let i = 1; i <= quantos; i += 1) {
    const f = i / quantos;
    const suave = 0.5 - 0.5 * Math.cos(Math.PI * f);
    pontos.push({
      ...(trecho.tipo === 'reta' ? andarReto(comeco, trecho.metros * f) : andarNaCurva(comeco, trecho, f)),
      y: comeco.y + (trecho.alturaNoFim - comeco.y) * suave,
      s: comeco.s + trecho.metros * f,
    });
  }
  return pontos;
}

function andarReto({ x, z, rumo }, metros) {
  return { x: x + Math.sin(rumo) * metros, z: z - Math.cos(rumo) * metros, rumo, raio: Infinity, lado: 0 };
}

function andarNaCurva({ x, z, rumo }, { raio, graus }, f) {
  const lado = Math.sign(graus);
  const novoRumo = rumo + graus * (Math.PI / 180) * f;
  const centro = { x: x + lado * raio * Math.cos(rumo), z: z + lado * raio * Math.sin(rumo) };
  return { x: centro.x - lado * raio * Math.cos(novoRumo), z: centro.z - lado * raio * Math.sin(novoRumo), rumo: novoRumo, raio, lado };
}

export function diferencaDeAngulo(a, b) {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b));
}

function misturar(a, b, f) {
  return a + (b - a) * f;
}
