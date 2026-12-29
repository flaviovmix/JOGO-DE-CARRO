import { NoToneMapping, PCFShadowMap, WebGLRenderer } from 'three';
import { FIM_DE_TARDE } from './ceu/climas.js';
import { criarCamera } from './direcao/camera.js';
import { criarControles } from './direcao/controles.js';
import { criarQuadro } from './imagem/quadro.js';
import { criarJogo } from './jogo.js';
import { criarMundo } from './mundo.js';
import { criarChao } from './pista/chao.js';
import { criarRelevo } from './pista/relevo.js';
import { criarTracado } from './pista/tracado.js';
import { PISTA_DE_TESTE } from './pistas/pista-de-teste.js';
import { criarVigiaDoRitmo, escolherPerfil } from './qualidade.js';
import { criarSom } from './som/som.js';
import { criarPainel } from './tela/painel.js';

const PASSO_MAXIMO = 0.05;

const perfil = escolherPerfil();
const clima = FIM_DE_TARDE;
const pista = PISTA_DE_TESTE;
await document.fonts.load('900 40px Nunito');
const renderer = criarRenderer();
const tracado = criarTracado(pista);
const relevo = criarRelevo(pista, tracado);
const chao = criarChao(pista, tracado, relevo);
const som = criarSom();
const mundo = criarMundo(renderer, { pista, tracado, relevo, clima, perfil, som });
const perseguicao = criarCamera();
const jogo = criarJogo({ pista, tracado, chao, obstaculos: mundo.obstaculos });
const quadro = criarQuadro(renderer, mundo.cena, perseguicao.camera, { clima, ...perfil });
const painel = criarPainel(document, tracado);
const ritmo = criarVigiaDoRitmo(perfil, ajustarTamanho);
const acoes = {
  correr: () => mudarDeTela('correndo'),
  pausar: () => mudarDeTela(document.body.dataset.tela === 'correndo' ? 'pausa' : 'correndo'),
  recomecar: () => { recomecar(false); mudarDeTela('correndo'); },
  sair: () => { recomecar(true); mudarDeTela('menu'); },
  voltar: () => { jogo.voltarPraPista(); perseguicao.soltar(); },
  camera: () => perseguicao.trocarVista(),
  som: () => {
    const isLigado = som.alternar();
    document.querySelector('[data-acao="som"]').textContent = isLigado ? 'Som ligado' : 'Som desligado';
  },
};
const controles = criarControles(document.querySelectorAll('[data-comando]'), { aoAcionar: (acao) => acionar(acao) });
let ultimoInstante = 0;

ligarBotoes();
addEventListener('resize', ajustarTamanho);
document.addEventListener('visibilitychange', () => { if (document.hidden && document.body.dataset.tela === 'correndo') acoes.pausar(); });
ajustarTamanho();
await carregar();
mudarDeTela('menu');
renderer.setAnimationLoop(girar);

function criarRenderer() {
  const novo = new WebGLRenderer({ canvas: document.querySelector('.pista'), antialias: false, powerPreference: 'high-performance' });
  novo.toneMapping = NoToneMapping;
  novo.shadowMap.enabled = true;
  novo.shadowMap.type = PCFShadowMap;
  novo.shadowMap.autoUpdate = false;
  novo.setPixelRatio(1);
  return novo;
}

function ajustarTamanho() {
  const nitidez = ritmo.lerNitidez();
  const [largura, altura] = [innerWidth, innerHeight].map((lado) => Math.max(2, Math.round(lado * nitidez)));
  renderer.setSize(largura, altura, false);
  quadro.ajustar(largura, altura);
  perseguicao.camera.aspect = largura / altura;
}

/** Pinta o céu e desenha um quadro, pra nada engasgar depois. */
async function carregar() {
  const barra = document.querySelector('.carregando-barra');
  const respirar = () => new Promise((pronto) => { setTimeout(pronto, 0); });
  await mundo.ceu.pintar((andamento) => { barra.value = andamento * 0.8; }, respirar);
  avancar(0);
  mundo.aquecer(() => desenhar(0));
  barra.value = 1;
  await respirar();
}

function girar(instante) {
  const dt = Math.max(0, Math.min(PASSO_MAXIMO, (instante - ultimoInstante) / 1000));
  ultimoInstante = instante;
  ritmo.medir(dt);
  const isParado = document.body.dataset.tela === 'pausa';
  avancar(isParado ? 0 : dt);
  desenhar(isParado ? 0 : dt);
}

/** Um passo do jogo. Com `dt` zero (pausa) o mundo congela. */
function avancar(dt) {
  const { estado } = jogo;
  const comandos = controles.ler();
  if (dt > 0) painel.avisar(jogo.avancar(comandos, dt));
  if (dt > 0 && !estado.isAssistindo) som.acompanhar(estado.carro, comandos.acelera);
  mundo.animar(estado, jogo.lerFantasma(), dt);
  if (document.body.dataset.tela === 'menu') perseguicao.passear(estado.carro, mundo.carro.chassi, estado.tempo);
  else perseguicao.acompanhar(estado.carro, mundo.carro.chassi, estado.tempo, dt);
  mundo.acompanharCamera(perseguicao.camera, estado.tempo);
  painel.mostrar(estado.carro, jogo.volta, jogo.lerMelhor());
}

function desenhar(dt) {
  const { carro, tempo } = jogo.estado;
  mundo.carro.chassi.visible = document.body.dataset.tela === 'menu' || !perseguicao.isPresa();
  quadro.desenhar({ tempo, dt, vento: carro.turbo.forca, mundoPraCarro: perseguicao.mundoPraCarro });
}

function recomecar(isAssistindo) {
  jogo.recomecar({ isAssistindo });
  mundo.limpar();
  perseguicao.soltar();
  controles.soltarTudo();
}

function mudarDeTela(tela) {
  if (tela === 'correndo' && jogo.estado.isAssistindo) recomecar(false);
  document.body.dataset.tela = tela;
  if (tela === 'correndo') som.acordar();
  else som.pausar();
}

function acionar(acao) {
  const isJogando = ['correndo', 'pausa'].includes(document.body.dataset.tela);
  if (isJogando) acoes[acao]();
  else if (acao === 'pausar') acoes.correr();
}

function ligarBotoes() {
  document.querySelectorAll('[data-acao]').forEach((botao) => botao.addEventListener('click', () => {
    botao.blur();
    acoes[botao.dataset.acao]();
  }));
  const atalhos = { Escape: 'pausar', KeyP: 'pausar', KeyC: 'camera', Tab: 'camera', KeyM: 'som', KeyR: 'recomecar', Backspace: 'voltar' };
  addEventListener('keydown', (evento) => {
    const acao = atalhos[evento.code];
    const isJogando = ['correndo', 'pausa'].includes(document.body.dataset.tela);
    if (!acao || !isJogando || (evento.code === 'Tab' && document.body.dataset.tela === 'pausa')) return;
    evento.preventDefault();
    if (!evento.repeat) acoes[acao]();
  });
}

// Porta de prova: a conferência em qa/ anda o jogo sem esperar o relógio.
globalThis.provaDoJogo = { jogo, som, mundo, tracado, ritmo, perseguicao, avancar, desenhar, girar, renderer };
