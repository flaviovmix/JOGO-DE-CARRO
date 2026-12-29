import { Vector3 } from 'three';
import { criarGrama } from '../cenario/grama.js';
import { criarObstaculos } from '../pista/obstaculos.js';
import { mostrarNoReflexo, NO_REFLEXO } from '../imagem/espelho.js';
import { esconderAmostras } from './amostras.js';
import { criarBairro } from './bairro.js';
import { criarFrota } from './carro-de-rua.js';
import { criarEstacoes } from './brt.js';
import { criarChaoVistoDeCima } from './chao-visto-de-cima.js';
import { criarLampadas } from './lampadas.js';
import { criarLuzDoTunel, criarReflexoDoTunel } from './luz-do-tunel.js';
import { criarMarcos } from './marcos.js';
import { criarMobiliario } from './mobiliario.js';
import { criarMuros, criarTetoDoMetro } from './muros-e-metro.js';
import { criarPassarelas } from './passarelas.js';
import { criarPedacos } from './pedacos.js';
import { criarPedestres } from './pedestres.js';
import { criarPinturaDaRua } from './pintura-da-rua.js';
import { criarPlantio } from './plantio.js';
import { criarPostos } from './postos.js';
import { criarPredios } from './predios.js';
import { COR_DO_GRAMADO_DA_AVENIDA } from './cores-do-chao.js';
import { criarFabricaDeRua } from './rua.js';
import { criarTerrenoDaAvenida } from './terreno-da-avenida.js';
import { criarTransito } from './transito.js';
import { criarDetalhe } from './detalhe/detalhe.js';
import { listarParedes } from './detalhe/paredes.js';
import { criarTuneis } from './tuneis.js';

const SOMBRA_ANDA_A_CADA = 110; //  m
const LADO_DA_SOMBRA = 860;
const PREDIO_REFLETE_ATE = 800; //   m
const CHAO_DO_REFLEXO = [3, 26]; //   m à frente do carro: o pedaço de rua em que o espelho encosta

/** Tudo o que se vê na avenida. A caixa da sombra larga e o tapete de grama andam junto com o carro. */
export function criarCenarioDaAvenida({ cena, renderer, lugar, clima, perfil, grao, sombraLarga, luzLarga }) {
  const { dados, regiao, corte } = lugar;
  const luzDoTunel = criarLuzDoTunel(dados);
  const rua = criarFabricaDeRua(corte, grao, sombraLarga, luzDoTunel);
  const pintura = criarPinturaDaRua(dados, corte, grao, sombraLarga);
  const terreno = criarTerrenoDaAvenida(dados, regiao, corte, grao, sombraLarga);
  const luz = { sombraLarga, clima };
  const frota = criarFrota(sombraLarga, clima);
  const transito = criarTransito(corte, luz, perfil, frota);
  const detalhe = criarDetalhe(dados, corte, { grao, sombraLarga, clima, perfil, rua, frota });
  const mobiliario = criarMobiliario(dados, corte, luz, detalhe.temAgulha);
  const lampadas = criarLampadas(mobiliario.listarPostes, corte);
  const estacoes = criarEstacoes(dados, corte, luz);
  const marcos = criarMarcos(dados, corte, mobiliario.materiais.abrigo, clima);
  const pedestres = criarPedestres(dados, corte, sombraLarga, { densidade: perfil.densidadeDaGente });
  const plantio = criarPlantio(dados, regiao, corte, sombraLarga, { densidade: perfil.densidadeDasPlantas, temAgulha: detalhe.temAgulha });
  const bairro = criarBairro(dados, corte, grao, sombraLarga, frota);
  const tuneis = criarTuneis(dados, regiao, corte, { terreno: terreno.material, concreto: rua.concreto, luzDoTunel, grao, sombraLarga });
  const [passarelas, postos, muros, metro] = [criarPassarelas(dados, corte, rua.concreto), criarPostos(dados, corte, luz), criarMuros(dados, corte, rua.concreto), criarTetoDoMetro(dados, corte, sombraLarga)];
  const predios = criarPredios(dados, corte, regiao, { grao, sombraLarga });
  const chaoDeCima = criarChaoVistoDeCima(perfil.alcanceDaGrama * 1.5);
  const grama = criarGrama({ clima, sombraLarga, grao, chao: chaoDeCima.uniformes, corDoGramado: COR_DO_GRAMADO_DA_AVENIDA }, perfil);
  const camadas = { terreno: [], duro: [], detalhe: [], rua: [], agulha: [] };
  const pedacos = criarPedacos(cena, corte.regua, [
    (pedaco) => guardar(rua.montar(pedaco), 'rua', 0), (pedaco) => pintura.montar(pedaco), (pedaco) => guardar([terreno.montarPerto(pedaco)], 'terreno', 0),
    (pedaco) => guardar(bairro.montar(pedaco) ?? [], 'duro', 0), (pedaco) => guardar(detalhe.chao(pedaco), 'detalhe', 0), (pedaco) => guardar(detalhe.agulhas(pedaco), 'agulha', 0), ...detalhe.oficinas, muros.montar, plantio.plantar,
    ...[tuneis, estacoes, marcos, mobiliario, passarelas, postos, metro, pedestres].map(({ montar: montarPeca }) => (pedaco) => [montarPeca(pedaco)].flat().filter(Boolean).map(mostrarNoReflexo)),
  ], perfil.avenida, perfil.plantaRefleteAte, dados.partes.isPronto);
  let sombraEm = null; // null: carimba de novo no próximo quadro
  clima.seguir(() => { sombraEm = null; });
  let temNovidade = false;
  let escuro = 0;

  cena.add(terreno.criarLonge(), terreno.criarAgua(), grama.malha, mostrarNoReflexo(transito.grupo), mostrarNoReflexo(detalhe.transito), ...detalhe.mostrarMateriais(), ...esconderAmostras([tuneis, metro, estacoes, mobiliario].flatMap(({ materiais }) => Object.values(materiais)), Object.values(postos.materiais)));

  /** Anota a malha na camada dela: a foto de cima, que diz onde nasce grama, precisa saber o que é rua. */
  function guardar(malhas, camada, qual) {
    if (malhas[qual]) camadas[camada].push(malhas[qual]);
    temNovidade = true;
    return malhas;
  }

  /** Os prédios de longe já estão na mão; os de perto chegam com a parte da avenida deles. */
  function lerObstaculos() {
    const obstaculos = criarObstaculos({ paredes: [...predios.paredes, ...detalhe.beirasDoViaduto] });
    dados.partes.aoChegar((parte) => obstaculos.acrescentar(listarParedes(parte)));
    return obstaculos;
  }

  async function montar(s, aoAvancar, respirar) {
    await dados.partes.garantir(s);
    let feitos = 0;
    for (const malha of predios.montarTodos()) {
      cena.add(malha);
      feitos += 1;
      if (feitos % 3 === 0) { aoAvancar((feitos / predios.quantosGrupos) * 0.4); await respirar(); }
    }
    await pedacos.montarTudo(s, (parte) => aoAvancar(0.4 + parte * 0.6), respirar);
  }

  function acompanhar(estado, camera, dt) {
    const { s } = estado.carro.lugar;
    pedacos.acompanhar(s);
    escuro = luzDoTunel.medirEscuro(s);
    transito.animar(s, dt);
    dados.partes.adiantar(s);
    detalhe.acompanhar(camera.position);
    detalhe.animar(s, dt);
    lampadas.acompanhar(s, camera, escuro);
    esconderPrediosLonge(s);
    limparCamadas();
    chaoDeCima.fotografar(renderer, camera.position, camadas, temNovidade);
    grama.acompanhar(camera, estado.tempo);
    andarSombra(estado.carro);
    temNovidade = false;
  }

  function esconderPrediosLonge(s) {
    cena.children.forEach((peca) => {
      if (peca.name !== 'predios') return;
      const longe = Math.abs(peca.userData.km * 1000 - s);
      peca.visible = longe < perfil.avenida.prediosAte;
      if (longe < PREDIO_REFLETE_ATE) peca.layers.enable(NO_REFLEXO);
      else peca.layers.disable(NO_REFLEXO);
    });
  }

  /** Malha de pedaço que já foi embora sai da lista. */
  function limparCamadas() {
    Object.keys(camadas).forEach((nome) => { camadas[nome] = camadas[nome].filter((malha) => malha.parent?.parent || !malha.parent); });
  }

  /** A caixa fica mais pra frente do carro do que pra trás, e só é carimbada de novo depois de andar um bom pedaço. */
  function andarSombra({ x, z, rumo, lugar: { s } }) {
    const centro = { x: x + Math.sin(rumo) * LADO_DA_SOMBRA * 0.28, z: z - Math.cos(rumo) * LADO_DA_SOMBRA * 0.28 };
    const isPerto = sombraEm && Math.hypot(centro.x - sombraEm.x, centro.z - sombraEm.z) < SOMBRA_ANDA_A_CADA;
    if (isPerto && !(sombraEm.faltavam && pedacos.quantosFaltam() === 0)) return;
    sombraEm = { ...centro, faltavam: pedacos.quantosFaltam() > 0 };
    sombraLarga.mudarCaixa({ x0: centro.x - LADO_DA_SOMBRA / 2, z0: centro.z - LADO_DA_SOMBRA / 2, largura: LADO_DA_SOMBRA, fundo: LADO_DA_SOMBRA });
    sombraLarga.carimbar(renderer, juntarQuemFazSombra(centro));
    luzLarga.carimbar(renderer, [...mobiliario.listarPostes(s - LADO_DA_SOMBRA, s + LADO_DA_SOMBRA), ...detalhe.listarPostes(centro, LADO_DA_SOMBRA * 0.6)]);
  }

  /** O plano que encosta na rua logo à frente do carro, com a ladeira dela: é nele que o molhado reflete. */
  function acharPlanoDaRua({ lugar: { s } }) {
    const [perto, longe] = CHAO_DO_REFLEXO.map((adiante) => corte.regua.amostrar(Math.min(corte.regua.comprimento - 1, s + adiante)));
    const andou = Math.hypot(longe.x - perto.x, longe.z - perto.z) || 1;
    const sobe = (longe.y - perto.y) / andou;
    const normal = new Vector3((-sobe * (longe.x - perto.x)) / andou, 1, (-sobe * (longe.z - perto.z)) / andou).normalize();
    return { ponto: new Vector3(perto.x, perto.y, perto.z), normal };
  }

  function aplicar(ligados) {
    [pedacos, transito, detalhe, grama].forEach((peca) => peca.aplicar(ligados));
  }

  function juntarQuemFazSombra(centro) {
    const malhas = cena.children.filter((peca) => peca.name === 'predios' && Math.hypot(peca.position.x - centro.x, peca.position.z - centro.z) < LADO_DA_SOMBRA);
    pedacos.lerGrupos().forEach((grupo) => {
      if (Math.hypot(grupo.position.x - centro.x, grupo.position.z - centro.z) > LADO_DA_SOMBRA * 0.85) return;
      grupo.traverse((peca) => { if (peca.name === 'obra' || (peca.name === 'planta' && peca.userData.versao === 'longe')) malhas.push(peca); });
    });
    return malhas;
  }

  return {
    montar, acompanhar, limpar: () => {}, lerObstaculos,
    aplicar, acharPlanoDaRua, lampadasNoAr: lampadas.noAr, listarCarrosPertos: transito.listarPertos,
    lerEscuro: () => escuro, reflexoDoTunel: criarReflexoDoTunel(renderer, perfil.larguraDoPanorama / 4),
  };
}

export const CAIXA_INICIAL_DA_SOMBRA = { x0: 0, z0: 0, largura: LADO_DA_SOMBRA, fundo: LADO_DA_SOMBRA };
