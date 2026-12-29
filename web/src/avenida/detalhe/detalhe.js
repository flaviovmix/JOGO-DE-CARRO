import { CylinderGeometry, MeshStandardMaterial } from 'three';
import { juntar } from '../../carro/roda.js';
import { criarCaixa } from '../../carro/formas.js';
import { esconderAmostras } from '../amostras.js';
import { vestirTodosDeSol } from '../../ceu/material-com-sol.js';
import { repetir } from '../repetir.js';
import { criarAgulhas } from './agulhas.js';
import { criarCarrosParados } from './carros-parados.js';
import { criarChaoDoDetalhe } from './chao-do-detalhe.js';
import { criarConstrucoes } from './construcoes.js';
import { criarGradesECancelas } from './grades-e-cancelas.js';
import { criarOnibusParados } from './marcos/alvorada.js';
import { criarMaterialDaObra } from './material-da-obra.js';
import { criarTransitoDasRuas } from './transito-das-ruas.js';
import { listarBeirasDoViaduto } from './viadutos.js';

const ABAIXO_DA_RUA = 0.06; // o mesmo do corte.js

/**
 * O que há em volta da avenida na planície, do Recreio ao Jardim Oceânico, com o detalhe todo. Quem sabe onde cada coisa
 * fica são as partes do mapa (partes.js); aqui se junta quem monta cada uma. Fora da planície nada disto aparece.
 */
export function criarDetalhe(dados, corte, { grao, sombraLarga, clima, perfil, rua, frota }) {
  const { planicie, partes } = dados;
  const nivel = corte.lerChao((planicie.de + planicie.ate) / 2) - ABAIXO_DA_RUA;
  const material = criarMaterialDaObra(grao, sombraLarga, nivel);
  const chao = criarChaoDoDetalhe(dados, nivel, grao, sombraLarga);
  const agulhas = criarAgulhas(dados, corte, rua.material);
  const construcoes = criarConstrucoes(dados, corte, nivel, material, sombraLarga, clima);
  const grades = criarGradesECancelas(dados, nivel, material);
  const carros = criarCarrosParados(dados, nivel, frota, perfil);
  const transito = criarTransitoDasRuas(dados, nivel, frota, perfil);
  const montarOnibus = criarOnibusParados(nivel, material, corte);
  const poste = criarPosteDePatio(sombraLarga, clima);

  const todosOsPostes = [];
  partes.aoChegar(({ pedacos }) => todosOsPostes.push(...Object.values(pedacos).flatMap(({ postes = [] }) => postes.map(([x, z]) => ({ x: x / 10, z: z / 10 })))));

  const temNoPedaco = ({ numero }) => partes.pegarPedaco(numero) !== undefined;
  const soAqui = (montar) => (pedaco) => (temNoPedaco(pedaco) ? montar(pedaco) : []);

  function montarPostes({ numero, origem }) {
    const lugares = (partes.pegarPedaco(numero).postes ?? []).map(([x, z], i) => ({ x: x / 10 - origem.x, y: nivel - origem.y, z: z / 10 - origem.z, giro: i }));
    return repetir(poste, lugares, { fazSombra: true });
  }

  /** Os postes de pátio perto de um lugar, os mais próximos primeiro. Cada um vai duas vezes: tem quatro refletores, o da rua tem dois. */
  function listarPostes({ x, z }, alcance) {
    return todosOsPostes.map((lugar) => ({ ...lugar, longe: Math.hypot(lugar.x - x, lugar.z - z) })).filter(({ longe }) => longe < alcance).sort((a, b) => a.longe - b.longe).flatMap((poste) => [poste, poste]);
  }

  /** Uma amostra de cada material, pra placa montar os programas no carregamento e não no meio da avenida. */
  function mostrarMateriais() {
    const cisco = criarCaixa(0.01, 0.01, 0.01, [0, -400, 0]);
    return [...esconderAmostras([material, chao.material, construcoes.material]), ...repetir([[cisco, material]], [{ x: 0, y: 0, z: 0 }]), ...repetir([[frota.modelos[0].longe, frota.material]], [{ x: 0, y: -400, z: 0, cor: 0xffffff }])];
  }

  return {
    nivel, chao: soAqui(chao.montar), agulhas: soAqui(agulhas.montar),
    oficinas: [construcoes.montar, ...[grades.montar, carros.montar, montarOnibus, montarPostes].map(soAqui)], // construção solta há até depois do mapa detalhado
    acompanhar: carros.acompanhar, animar: transito.animar, aplicar: transito.aplicar, transito: transito.grupo, mostrarMateriais, listarPostes, beirasDoViaduto: listarBeirasDoViaduto(dados, corte), temAgulha: agulhas.temAgulha,
  };
}

/** Poste alto de pátio, com quatro refletores. */
function criarPosteDePatio(sombraLarga, clima) {
  const materiais = {
    metal: new MeshStandardMaterial({ color: 0x9aa1a5, roughness: 0.5, metalness: 0.4 }),
    luz: new MeshStandardMaterial({ color: 0xe8ecee, emissive: 0xf4f7ff }),
  };
  clima.seguir(({ lampadas }) => { materiais.luz.emissiveIntensity = lampadas * 22; });
  vestirTodosDeSol(materiais, sombraLarga);
  const bracos = [0, 1, 2, 3].map((i) => (i * Math.PI) / 2);
  return [
    [juntar([new CylinderGeometry(0.1, 0.2, 15, 10).translate(0, 7.5, 0), ...bracos.map((giro) => criarCaixa(0.5, 0.18, 1.3, [0, 0, 0.9]).rotateY(giro).translate(0, 15, 0))]), materiais.metal],
    [juntar(bracos.map((giro) => criarCaixa(0.4, 0.04, 0.7, [0, -0.11, 1.1]).rotateY(giro).translate(0, 15, 0))), materiais.luz],
  ];
}
