import { DataTexture, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, PlaneGeometry, RGBAFormat, SRGBColorSpace, Vector2, Vector4 } from 'three';
import { vestirDeSol } from '../ceu/material-com-sol.js';
import { subirSuave } from '../pista/relevo.js';
import { criarMontagem } from './montagem.js';

const COLUNAS_DE_PERTO = [0, 1.6, 5, 12, 22, 36, 52, 70, 92, 120, 155, 195, 240]; //  m depois da calçada
const DEGRAU_DA_CALCADA = 0.6; //      m: até aqui a terra sobe rente à calçada; mais alto que isso é viaduto, e embaixo passa rua
const COLUNAS_NA_PLANICIE = [300, 370, 440, 500, 570]; // na planície o chão de perto vai até onde vai o mapa detalhado
const NIVEL_DA_AGUA = 0.3;
const LADRILHO = 64; //                pontos da grade de longe por ladrilho
const ESCONDIDO_ABAIXO = 14;
const FORA_DO_TUBO = 8.2; //            m do meio do túnel: dali pra dentro é o tubo
const TETO_DO_TUBO = 9.7;
const PERTO_DO_TUNEL = 90; //           m: ali a terra de longe afunda pra baixo da rua, senão aparece dentro do tubo
const COBERTO_POR_PERTO = 200; //      m do meio da avenida: ali o chão de perto cobre o de longe
const COBERTO_NA_PLANICIE = 520;
const CORES = { //                      em cor de tela; o programa da placa mistura com o grão
  nada: [128, 124, 98], grama: [104, 124, 62], restinga: [98, 112, 60], mangue: [66, 88, 48], mata: [52, 76, 38], areia: [212, 196, 158], pedra: [122, 114, 104],
  agua: [96, 104, 88], predio: [140, 134, 120], rua: [124, 120, 108],
};

/** O chão fora da rua: a faixa que acompanha a avenida, o relevo de verdade até o horizonte, as lagoas e o mar. */
export function criarTerrenoDaAvenida({ avenida, cobertura }, regiao, corte, grao, sombraLarga) {
  const material = criarMaterial(avenida, cobertura, grao, sombraLarga);

  /** A faixa dos dois lados da rua, num pedaço do percurso. */
  function montarPerto({ de, ate, origem }) {
    const montagem = criarMontagem({ position: 3, normal: 3 });
    const isPlanicie = [de, ate].some((i) => corte.medirPlanicie(corte.regua.pontos[i].s) > 0);
    const colunas = isPlanicie ? [...COLUNAS_DE_PERTO, ...COLUNAS_NA_PLANICIE] : COLUNAS_DE_PERTO;
    [-1, 1].forEach((lado) => {
      let anterior = null;
      for (let i = de; i <= ate; i += 2) {
        const fileira = porFileira(montagem, i, lado, origem, colunas);
        if (anterior) for (let c = 1; c < fileira.length; c += 1) montagem.quadro(...(lado > 0 ? [anterior[c - 1], anterior[c], fileira[c - 1], fileira[c]] : [anterior[c], anterior[c - 1], fileira[c], fileira[c - 1]]));
        anterior = fileira;
      }
    });
    const chao = new Mesh(montagem.terminar(), material);
    chao.geometry.computeVertexNormals();
    chao.receiveShadow = true;
    return chao;
  }

  function porFileira(montagem, i, lado, origem, colunas) {
    const { s, rumo, x, z } = corte.regua.pontos[i];
    const beiras = corte.medirBeiras(s);
    const beira = corte.tunel[i] ? lado * FORA_DO_TUBO : lado < 0 ? beiras.esquerda : beiras.direita;
    const limite = medirFolgaDaCurva(corte.regua.pontos, i, lado);
    let ultima = 0;
    const encosta = encostarNaCalcada(montagem, i, lado, beira, origem);
    return [encosta, ...colunas.map((longe, coluna) => {
      ultima = Math.max(ultima + (coluna ? 0.4 : 0), Math.min(longe, Math.max(limite - Math.abs(beira), 3)));
      const d = beira + lado * ultima;
      const [px, pz] = [x + Math.cos(rumo) * d, z + Math.sin(rumo) * d];
      const y = corte.tunel[i] ? cobrirTubo(regiao.lerAltura(px, pz), corte.regua.pontos[i].y, Math.abs(d)) : corte.lerAlturaDeFora(px, pz, s, d);
      return montagem.ponto([px - origem.x, y - origem.y, pz - origem.z], [0, 1, 0]);
    })];
  }

  /** A calçada é uma lâmina: sem esta beirada, quem olha do gramado vê por baixo dela. */
  function encostarNaCalcada(montagem, i, lado, beira, origem) {
    const { s, x, y, z, rumo } = corte.regua.pontos[i];
    const [px, pz] = [x + Math.cos(rumo) * beira, z + Math.sin(rumo) * beira];
    const terra = corte.tunel[i] ? y : corte.lerAlturaDeFora(px, pz, s, beira);
    const calcada = y + (corte.acharTira(s, beira - lado * 0.1)?.altura ?? 0);
    const topo = calcada > terra && calcada - terra < DEGRAU_DA_CALCADA ? calcada - 0.01 : terra;
    return montagem.ponto([px - origem.x, topo - origem.y, pz - origem.z], [0, 1, 0]);
  }

  return { material, montarPerto, criarLonge: () => criarLonge(regiao, corte, material), criarAgua: () => criarAgua(regiao, grao, sombraLarga) };
}

/** Onde o morro do mapa é mais baixo que o túnel, ele sobe até cobrir o tubo e desce de volta aos poucos. */
function cobrirTubo(altura, rua, longe) {
  return Math.max(altura, rua + TETO_DO_TUBO - Math.max(0, longe - 16) * 0.45);
}

/** Do lado de dentro de uma curva o chão não pode passar do centro dela, senão dobra por cima de si mesmo. */
function medirFolgaDaCurva(pontos, i, lado) {
  let folga = Infinity;
  for (let k = Math.max(0, i - 120); k <= Math.min(pontos.length - 1, i + 120); k += 12) {
    if (pontos[k].lado === lado) folga = Math.min(folga, pontos[k].raio * 0.92);
  }
  return folga;
}

/** O relevo da região em ladrilhos. Perto da avenida ele afunda um pouco: quem aparece ali é o chão de perto. */
function criarLonge(regiao, corte, material) {
  const grupo = new Group();
  const coberto = marcarOQueFicaCoberto(regiao, corte);
  for (let c = 0; c < regiao.colunas - 1; c += LADRILHO) {
    for (let l = 0; l < regiao.linhas - 1; l += LADRILHO) {
      const malha = criarLadrilho(regiao, coberto, c, l, material);
      if (malha) grupo.add(malha);
    }
  }
  return grupo;
}

/** Pra cada ponto da grade: a distância até a avenida, até 6 casas, e o teto da terra onde passa um túnel por baixo. */
function marcarOQueFicaCoberto({ colunas, linhas, x0, z0, passo }, { regua: { pontos }, tunel, medirPlanicie }) {
  const longes = new Float32Array(colunas * linhas).fill(1e6);
  const tetos = new Float32Array(colunas * linhas).fill(1e6);
  for (let i = 0; i < pontos.length; i += 8) {
    const { x, y, z, s } = pontos[i];
    const isPlanicie = medirPlanicie(s) > 0;
    const alcance = isPlanicie ? 15 : 7;
    const encolhe = isPlanicie ? COBERTO_POR_PERTO / COBERTO_NA_PLANICIE : 1;
    const [c0, l0] = [Math.round((x - x0) / passo), Math.round((z - z0) / passo)];
    for (let c = c0 - alcance; c <= c0 + alcance; c += 1) {
      for (let l = l0 - alcance; l <= l0 + alcance; l += 1) {
        if (c < 0 || l < 0 || c >= colunas || l >= linhas) continue;
        const longe = Math.hypot(x0 + c * passo - x, z0 + l * passo - z);
        longes[l * colunas + c] = Math.min(longes[l * colunas + c], longe * encolhe);
        if (tunel[i] && longe < PERTO_DO_TUNEL) tetos[l * colunas + c] = Math.min(tetos[l * colunas + c], y - 3);
      }
    }
  }
  return { longes, tetos };
}

function criarLadrilho(regiao, { longes, tetos }, c0, l0, material) {
  const { x0, z0, passo, colunas, linhas, lerPonto } = regiao;
  const [c1, l1] = [Math.min(c0 + LADRILHO, colunas - 1), Math.min(l0 + LADRILHO, linhas - 1)];
  const montagem = criarMontagem({ position: 3, normal: 3 });
  const origem = { x: x0 + c0 * passo, z: z0 + l0 * passo };
  let temTerra = false;
  let maisPerto = Infinity;
  for (let l = l0; l <= l1; l += 1) for (let c = c0; c <= c1; c += 1) {
    temTerra ||= lerPonto(c, l) > NIVEL_DA_AGUA;
    maisPerto = Math.min(maisPerto, longes[l * colunas + c]);
  }
  if (!temTerra) return null;
  const salto = maisPerto < 400 ? 1 : 2;
  const [passosC, passosL] = [marcarPassos(c0, c1, salto), marcarPassos(l0, l1, salto)];
  passosL.forEach((l, i) => passosC.forEach((c, k) => {
    const afunda = ESCONDIDO_ABAIXO * (1 - subirSuave(COBERTO_POR_PERTO - 60, COBERTO_POR_PERTO, longes[l * colunas + c]));
    const n = montagem.ponto([(c - c0) * passo, Math.min(lerPonto(c, l) - afunda, tetos[l * colunas + c]), (l - l0) * passo], medirNormal(regiao, c, l));
    if (i > 0 && k > 0) montagem.quadro(n - passosC.length - 1, n - 1, n - passosC.length, n);
  }));
  const malha = new Mesh(montagem.terminar(), material);
  malha.position.set(origem.x, 0, origem.z);
  return malha;
}

function marcarPassos(de, ate, salto) {
  const passos = [];
  for (let i = de; i < ate; i += salto) passos.push(i);
  return [...passos, ate];
}

function medirNormal({ lerPonto, passo }, c, l) {
  const emX = (lerPonto(c - 1, l) - lerPonto(c + 1, l)) / (2 * passo);
  const emZ = (lerPonto(c, l - 1) - lerPonto(c, l + 1)) / (2 * passo);
  const tamanho = Math.hypot(emX, 1, emZ);
  return [emX / tamanho, 1 / tamanho, emZ / tamanho];
}

/** A imagem da cor do chão vista de cima, metade do tamanho da cobertura: a placa mistura as beiras. */
function pintarCobertura({ cobertura: { tomPorTipo, tipos } }, { colunas, linhas, tons }) {
  const [largura, altura] = [colunas >> 1, linhas >> 1];
  const pontos = new Uint8Array(largura * altura * 4);
  const cores = tipos.map((tipo) => CORES[tipo] ?? CORES.nada);
  for (let l = 0; l < altura; l += 1) for (let c = 0; c < largura; c += 1) {
    const tipo = Math.round(tons[l * 2 * colunas + c * 2] / tomPorTipo);
    pontos.set([...(cores[tipo] ?? CORES.nada), tipos[tipo] === 'mata' ? 255 : 0], (l * largura + c) * 4);
  }
  const imagem = new DataTexture(pontos, largura, altura, RGBAFormat);
  Object.assign(imagem, { colorSpace: SRGBColorSpace, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
  return imagem;
}

function criarMaterial(avenida, cobertura, grao, sombraLarga) {
  const { x0, z0, passo } = avenida.cobertura;
  return vestirDeSol(new MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), sombraLarga, {
    nome: 'terreno-da-avenida',
    uniformes: {
      uRelevo: { value: grao }, uCobertura: { value: pintarCobertura(avenida, cobertura) },
      uCaixaDaCobertura: { value: new Vector4(x0, z0, 1 / (cobertura.colunas * passo), 1 / (cobertura.linhas * passo)) },
    },
    declaraNoVertice: 'varying vec3 vParaCima;',
    vertice: [['#include <begin_vertex>', '#include <begin_vertex>\nvParaCima = normal;']],
    declaraNoFragmento: 'varying vec3 vParaCima;\nuniform sampler2D uRelevo;\nuniform sampler2D uCobertura;\nuniform vec4 uCaixaDaCobertura;',
    fragmento: [['#include <map_fragment>', COR_DO_CHAO], ['#include <normal_fragment_maps>', RELEVO_DAS_COPAS]],
  });
}

const COR_DO_CHAO = /* glsl */`
vec2 lugar = vMundo.xz;
vec2 torto = (texture2D(uRelevo, lugar * 0.0117).ra - 0.5) * 26.0;
vec4 cobertura = texture2D(uCobertura, (lugar + torto - uCaixaDaCobertura.xy) * uCaixaDaCobertura.zw);
float largo = texture2D(uRelevo, lugar * 0.0043).a;
float medio = texture2D(uRelevo, lugar * 0.031).a;
float fino = texture2D(uRelevo, lugar * 0.23).b;
vec3 cor = cobertura.rgb * (0.62 + 0.55 * medio) * (0.72 + 0.5 * fino);
if (vMundo.y > 60.0) cor *= 0.72;
cor = mix(cor, cor * vec3(0.72, 0.92, 0.58), smoothstep(0.42, 0.66, largo) * 0.7);
// Mata vista de longe: copa por copa, clara em cima e escura embaixo.
float copas = texture2D(uRelevo, lugar * 0.057).b * 0.5 + texture2D(uRelevo, lugar * 0.019).b * 0.5;
float emPe = 1.0 - normalize(vParaCima).y;
// No Rio encosta é mata, mesmo quando o mapa não diz: só a rocha nua escapa.
float mata = max(cobertura.a, smoothstep(0.012, 0.05, emPe + (medio - 0.5) * 0.03) * smoothstep(9.0, 22.0, vMundo.y));
cor = mix(cor, mix(vec3(0.028, 0.05, 0.016), vec3(0.085, 0.125, 0.034), copas) * (0.7 + 0.6 * medio), mata);
// Encosta em pé é pedra: é o que faz a Pedra da Gávea.
vec3 pedra = mix(vec3(0.085, 0.077, 0.068), vec3(0.2, 0.18, 0.155), texture2D(uRelevo, vec2(lugar.x + lugar.y, vMundo.y * 2.2) * 0.004).a) * (0.75 + 0.5 * medio);
cor = mix(cor, pedra, smoothstep(0.2, 0.34, emPe + (medio - 0.5) * 0.1) * step(30.0, vMundo.y));
float quantoDeCopa = mata * (1.0 - smoothstep(0.2, 0.34, emPe));
diffuseColor.rgb = cor;
`;

/** Cada copa pega o sol de um lado: sem isso a mata de longe parece um pano liso. */
const RELEVO_DAS_COPAS = /* glsl */`
vec2 tombo = (texture2D(uRelevo, lugar * 0.019).rg - 0.5) * 1.5 + (texture2D(uRelevo, lugar * 0.057).rg - 0.5) * 1.1;
normal = normalize(normal + (viewMatrix * vec4(tombo.x, 0.0, tombo.y, 0.0)).xyz * quantoDeCopa * 1.6 * uNormais);
`;

function criarAgua(regiao, grao, sombraLarga) {
  const material = vestirDeSol(new MeshStandardMaterial({ color: 0x1d3a3c, roughness: 0.12, metalness: 0 }), sombraLarga, {
    nome: 'agua-da-avenida',
    uniformes: { uRelevo: { value: grao }, uCorrente: { value: new Vector2() } },
    declaraNoFragmento: 'uniform sampler2D uRelevo;\nuniform vec2 uCorrente;',
    fragmento: [['#include <normal_fragment_maps>', ONDAS]],
  });
  const agua = new Mesh(new PlaneGeometry(90000, 90000).rotateX(-Math.PI / 2), material);
  agua.position.set(regiao.x0 + (regiao.colunas * regiao.passo) / 2, NIVEL_DA_AGUA, regiao.z0 + (regiao.linhas * regiao.passo) / 2);
  return agua;
}

const ONDAS = /* glsl */`
float daCamera = length(vMundo - cameraPosition);
vec2 onda = texture2D(uRelevo, vMundo.xz * 0.013 + uCorrente).rg + texture2D(uRelevo, vMundo.xz * 0.031 - uCorrente * 1.7).rg - 1.0;
normal = normalize(normal + (viewMatrix * vec4(onda.x * 0.5, 0.0, onda.y * 0.5, 0.0)).xyz * uNormais / (1.0 + daCamera * 0.002));
`;
