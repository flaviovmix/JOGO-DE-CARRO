import { criarGrama } from '../cenario/grama.js';
import { criarObstaculos } from '../pista/obstaculos.js';
import { criarBairro } from './bairro.js';
import { criarEstacoes } from './brt.js';
import { criarChaoVistoDeCima } from './chao-visto-de-cima.js';
import { criarLuzDoTunel, criarReflexoDoTunel } from './luz-do-tunel.js';
import { criarMarcos } from './marcos.js';
import { criarMobiliario } from './mobiliario.js';
import { criarMuros, criarTetoDoMetro } from './muros-e-metro.js';
import { criarPassarelas } from './passarelas.js';
import { criarPedacos } from './pedacos.js';
import { criarPinturaDaRua } from './pintura-da-rua.js';
import { criarPlantio } from './plantio.js';
import { criarPostos } from './postos.js';
import { criarPredios } from './predios.js';
import { COR_DO_GRAMADO_DA_AVENIDA, criarFabricaDeRua } from './rua.js';
import { criarTerrenoDaAvenida } from './terreno-da-avenida.js';
import { criarTransito } from './transito.js';
import { criarTuneis } from './tuneis.js';

const SOMBRA_ANDA_A_CADA = 110; //  m
const LADO_DA_SOMBRA = 860;

/** Tudo o que se vê na avenida. A caixa da sombra larga e o tapete de grama andam junto com o carro. */
export function criarCenarioDaAvenida({ cena, renderer, lugar, clima, perfil, grao, sombraLarga }) {
  const { dados, regiao, corte } = lugar;
  const luzDoTunel = criarLuzDoTunel(dados);
  const rua = criarFabricaDeRua(corte, grao, sombraLarga, luzDoTunel);
  const pintura = criarPinturaDaRua(dados, corte, grao, sombraLarga);
  const terreno = criarTerrenoDaAvenida(dados, regiao, corte, grao, sombraLarga);
  const mobiliario = criarMobiliario(dados, corte);
  const estacoes = criarEstacoes(dados, corte);
  const marcos = criarMarcos(dados, corte, mobiliario.materiais.abrigo);
  const plantio = criarPlantio(dados, regiao, corte, { densidade: perfil.densidadeDasPlantas });
  const transito = criarTransito(corte, perfil);
  const bairro = criarBairro(dados, corte, grao, sombraLarga, transito.carro);
  const tuneis = criarTuneis(dados, regiao, corte, { terreno: terreno.material, concreto: rua.concreto, luzDoTunel, grao, sombraLarga });
  const [passarelas, postos, muros, metro] = [criarPassarelas(dados, corte, rua.concreto), criarPostos(dados, corte), criarMuros(dados, corte, rua.concreto), criarTetoDoMetro(dados, corte)];
  const predios = criarPredios(dados, corte, regiao, grao, sombraLarga);
  const chaoDeCima = criarChaoVistoDeCima(perfil.alcanceDaGrama * 1.5);
  const grama = criarGrama({ clima, sombraLarga, grao, chao: chaoDeCima.uniformes, corDoGramado: COR_DO_GRAMADO_DA_AVENIDA }, perfil);
  const camadas = { terreno: [], duro: [], rua: [] };
  const pedacos = criarPedacos(cena, corte.regua, [
    (pedaco) => guardar(rua.montar(pedaco), 'rua', 0), (pedaco) => pintura.montar(pedaco), (pedaco) => guardar([terreno.montarPerto(pedaco)], 'terreno', 0),
    (pedaco) => guardar(bairro.montar(pedaco) ?? [], 'duro', 0), tuneis.montar, estacoes.montar, marcos.montar, mobiliario.montar,
    passarelas.montar, postos.montar, muros.montar, metro.montar, plantio.plantar,
  ], perfil.avenida);
  let sombraEm = null;
  let temNovidade = false;
  let escuro = 0;

  cena.add(terreno.criarLonge(), terreno.criarAgua(), grama.malha, transito.grupo);

  /** Anota a malha na camada dela: a foto de cima, que diz onde nasce grama, precisa saber o que é rua. */
  function guardar(malhas, camada, qual) {
    if (malhas[qual]) camadas[camada].push(malhas[qual]);
    temNovidade = true;
    return malhas;
  }

  async function montar(s, aoAvancar, respirar) {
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
    esconderPrediosLonge(s);
    limparCamadas();
    chaoDeCima.fotografar(renderer, camera.position, camadas, temNovidade);
    grama.acompanhar(camera, estado.tempo);
    andarSombra(estado.carro);
    temNovidade = false;
  }

  function esconderPrediosLonge(s) {
    cena.children.forEach((peca) => { if (peca.name === 'predios') peca.visible = Math.abs(peca.userData.km * 1000 - s) < perfil.avenida.prediosAte; });
  }

  /** Malha de pedaço que já foi embora sai da lista. */
  function limparCamadas() {
    Object.keys(camadas).forEach((nome) => { camadas[nome] = camadas[nome].filter((malha) => malha.parent?.parent || !malha.parent); });
  }

  /** A caixa fica mais pra frente do carro do que pra trás, e só é carimbada de novo depois de andar um bom pedaço. */
  function andarSombra({ x, z, rumo }) {
    const centro = { x: x + Math.sin(rumo) * LADO_DA_SOMBRA * 0.28, z: z - Math.cos(rumo) * LADO_DA_SOMBRA * 0.28 };
    const isPerto = sombraEm && Math.hypot(centro.x - sombraEm.x, centro.z - sombraEm.z) < SOMBRA_ANDA_A_CADA;
    if (isPerto && !(sombraEm.faltavam && pedacos.quantosFaltam() === 0)) return;
    sombraEm = { ...centro, faltavam: pedacos.quantosFaltam() > 0 };
    sombraLarga.mudarCaixa({ x0: centro.x - LADO_DA_SOMBRA / 2, z0: centro.z - LADO_DA_SOMBRA / 2, largura: LADO_DA_SOMBRA, fundo: LADO_DA_SOMBRA });
    sombraLarga.carimbar(renderer, juntarQuemFazSombra(centro));
  }

  function juntarQuemFazSombra(centro) {
    const malhas = cena.children.filter((peca) => peca.name === 'predios' && Math.hypot(peca.position.x - centro.x, peca.position.z - centro.z) < LADO_DA_SOMBRA);
    pedacos.lerGrupos().forEach((grupo) => {
      if (Math.hypot(grupo.position.x - centro.x, grupo.position.z - centro.z) > LADO_DA_SOMBRA * 0.85) return;
      grupo.traverse((peca) => { if (peca.name === 'planta' && peca.userData.versao === 'longe') malhas.push(peca); });
    });
    return malhas;
  }

  return {
    montar, acompanhar, limpar: () => {}, lerObstaculos: () => criarObstaculos({ paredes: predios.paredes }),
    lerEscuro: () => escuro, reflexoDoTunel: criarReflexoDoTunel(renderer, perfil.larguraDoPanorama / 4),
  };
}

export const CAIXA_INICIAL_DA_SOMBRA = { x0: 0, z0: 0, largura: LADO_DA_SOMBRA, fundo: LADO_DA_SOMBRA };
