import { MeshStandardMaterial } from 'three';
import { criarCaixa } from '../carro/formas.js';
import { juntar } from '../carro/roda.js';
import { vestirTodosDeSol } from '../ceu/material-com-sol.js';
import { acharMeio, emMetros, repartirPorPedaco } from './coisas-do-mapa.js';
import { repetir } from './repetir.js';

const COBERTURA = { largura: 17, fundo: 10, alto: 5.2 };
const CORES_DA_FAIXA = [0x0f7a3c, 0xd8a400, 0xb5121b, 0x1650a8]; // cor de posto, sem marca de ninguém
const PERTO_DEMAIS = 13; //   m do meio da calçada até o meio do posto: mais perto que isso a cobertura cobriria a rua

/** Os postos de gasolina do mapa: a cobertura com a faixa colorida, as bombas e a loja no fundo. */
export function criarPostos({ coisas }, corte, { sombraLarga, clima }) {
  const porPedaco = repartirPorPedaco(coisas.postos.map(({ pontos }, i) => ({ pontos: emMetros(pontos), numero: i })), corte.regua);
  const materiais = {
    branco: new MeshStandardMaterial({ color: 0xe4e4df, roughness: 0.55 }),
    faixa: new MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }),
    escuro: new MeshStandardMaterial({ color: 0x15191c, roughness: 0.25 }),
    luz: new MeshStandardMaterial({ color: 0xffffff, emissive: 0xf2f7ff }),
  };
  clima.seguir(({ janelas }) => { materiais.luz.emissiveIntensity = 0.6 + janelas * 9; });
  vestirTodosDeSol(materiais, sombraLarga);
  // A cor de cada posto tinge a primeira peça da lista.
  const pecas = [
    [criarFaixa(), materiais.faixa], [criarEstrutura(), materiais.branco], [criarBombasEVidros(), materiais.escuro], [criarLuzes(), materiais.luz],
  ];

  function montar({ numero, origem }) {
    const lugares = (porPedaco.get(numero) ?? []).map((posto) => pousar(posto, origem)).filter(Boolean);
    return repetir(pecas, lugares, { fazSombra: true });
  }

  function pousar({ pontos, numero }, origem) {
    const meio = acharMeio(pontos);
    const { s, d, rumo } = corte.regua.localizar(meio.x, meio.y);
    const beiras = corte.medirBeiras(s);
    const beira = d < 0 ? beiras.esquerda : beiras.direita;
    const longe = Math.sign(d) * Math.max(Math.abs(d), Math.abs(beira) + PERTO_DEMAIS);
    const { x, z } = corte.regua.posicionar(s, longe);
    const y = corte.lerAlturaDeFora(x, z, s, longe);
    return { x: x - origem.x, y: y - origem.y, z: z - origem.z, giro: -rumo + (d < 0 ? Math.PI / 2 : -Math.PI / 2), cor: CORES_DA_FAIXA[numero % CORES_DA_FAIXA.length] };
  }

  return { montar, materiais };
}

/** A frente do posto é o -z; a loja fica no fundo. */
function criarEstrutura() {
  const { largura, fundo, alto } = COBERTURA;
  return juntar([
    criarCaixa(largura, 0.3, fundo, [0, alto + 0.35, 0]),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => criarCaixa(0.42, alto + 0.2, 0.42, [x * (largura / 2 - 3.2), (alto + 0.2) / 2, z * 2.4]))),
    ...[-1, 1].map((x) => criarCaixa(1.2, 0.2, 6.6, [x * (largura / 2 - 3.2), 0.1, 0])),
    criarCaixa(12, 3.6, 6, [0, 1.8, fundo / 2 + 7]),
    criarCaixa(1.9, 6.6, 0.4, [-largura / 2 - 3, 3.3, -fundo / 2 - 1]),
  ]);
}

function criarFaixa() {
  const { largura, fundo, alto } = COBERTURA;
  return juntar([
    ...[-1, 1].map((z) => criarCaixa(largura + 0.1, 0.62, 0.12, [0, alto + 0.42, z * (fundo / 2)])),
    ...[-1, 1].map((x) => criarCaixa(0.12, 0.62, fundo + 0.1, [x * (largura / 2), alto + 0.42, 0])),
    criarCaixa(12.1, 0.8, 0.12, [0, 3.3, fundo / 2 + 3.98]),
    criarCaixa(1.96, 1.5, 0.46, [-largura / 2 - 3, 5.8, -fundo / 2 - 1]),
  ]);
}

function criarBombasEVidros() {
  const { largura, fundo } = COBERTURA;
  return juntar([
    ...[-1, 1].flatMap((x) => [-1.1, 1.1].map((z) => criarCaixa(0.75, 1.75, 0.5, [x * (largura / 2 - 3.2), 1.05, z]))),
    criarCaixa(10.8, 2.3, 0.1, [0, 1.5, fundo / 2 + 3.97]),
    criarCaixa(1.6, 3.4, 0.46, [-largura / 2 - 3, 3.1, -fundo / 2 - 1]),
  ]);
}

function criarLuzes() {
  return juntar([-5, 0, 5].flatMap((x) => [-2.4, 2.4].map((z) => criarCaixa(1.2, 0.05, 0.6, [x, COBERTURA.alto + 0.18, z]))));
}
