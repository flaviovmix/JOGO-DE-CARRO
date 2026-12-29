import { NoToneMapping, PCFShadowMap, WebGLRenderer } from 'three';
import { criarCamera } from './direcao/camera.js';
import { criarControles } from './direcao/controles.js';
import { criarQuadro } from './imagem/quadro.js';
import { criarJogo } from './jogo.js';
import { escolherLugar } from './lugares.js';
import { criarMundo } from './mundo.js';
import { criarVigiaDoRitmo, escolherPerfil } from './qualidade.js';
import { EFEITOS, ligarTodos } from './realismo/lista.js';
import { criarSom } from './som/som.js';
import { montarEscolhaDaHora } from './tela/escolhas.js';
import { criarMenu } from './tela/menu.js';
import { criarPainelDosEfeitos } from './tela/painel-dos-efeitos.js';
import { criarPainel } from './tela/painel.js';

const PASSO_MAXIMO = 0.05;
const TELAS_DO_JOGO = ['correndo', 'pausa', 'efeitos'];
const ENXERGA_ATE = 26000; //   m: da Barra se vê a Pedra Branca e a Tijuca

const barra = document.querySelector('.carregando-barra');
const respirar = () => new Promise((pronto) => { setTimeout(pronto, 0); });
const perfil = escolherPerfil();
await document.fonts.load('900 40px Nunito');
const lugar = await escolherLugar((parte) => { barra.value = parte * 0.15; });
const { clima } = lugar;
const renderer = criarRenderer();
const som = criarSom();
const mundo = criarMundo(renderer, { lugar, clima, perfil, som });
const perseguicao = criarCamera(lugar.tracado.isFechado ? {} : { longe: ENXERGA_ATE });
const quadro = criarQuadro(renderer, mundo.cena, perseguicao.camera, { clima, ...perfil, numeros: mundo.numeros, lampadas: mundo.cenario.lampadasNoAr });
const ritmo = criarVigiaDoRitmo(perfil, clima, { aoMudarNitidez: ajustarTamanho, aoNaoAguentar: () => aliviar() });
const painel = criarPainel(document, lugar);
const obstaculos = { bater: () => 0 };
const jogo = criarJogo({ lugar, obstaculos });
const acoes = {
  correr: () => mudarDeTela('correndo'),
  pausar: () => mudarDeTela(document.body.dataset.tela === 'correndo' ? 'pausa' : 'correndo'),
  recomecar: () => { recomecar({ isAssistindo: false }); mudarDeTela('correndo'); },
  sair: () => { recomecar({ isAssistindo: true }); mudarDeTela('menu'); },
  voltar: () => { jogo.voltarPraPista(); perseguicao.soltar(); },
  camera: () => perseguicao.trocarVista(),
  efeitos: () => mudarDeTela(document.body.dataset.tela === 'efeitos' ? 'correndo' : 'efeitos'),
  hora: () => trocarHora(clima.horas.find(({ id }) => id !== clima.id)?.id),
  som: () => {
    const isLigado = som.alternar();
    document.querySelector('[data-acao="som"]').textContent = isLigado ? 'Som ligado' : 'Som desligado';
  },
};
const controles = criarControles(document.querySelectorAll('[data-comando]'), { aoAcionar: (acao) => acionar(acao) });
// O celular começa sem o desfoque, que é o que mais pesa nele; no painel dá pra ligar.
const ligados = { ...ligarTodos(), desfoque: perfil.temDesfoque };
criarMenu(document, lugar, { aoEscolherLargada: (largadaPedida) => mudarDeLugar(largadaPedida) });
montarEscolhaDaHora(document, clima, trocarHora);
const painelDosEfeitos = criarPainelDosEfeitos(document, ligados, { aoMudar: (novos) => mostrarADiferenca(() => aplicarEfeitos(novos)) });
let ultimoInstante = 0;
let isMudandoDeLugar = false;
let isSemCarro = false; // só as fotos de prova escondem o carro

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

/** Monta o cenário em volta da largada, pinta o céu e desenha um quadro com tudo, pra nada engasgar depois. */
async function carregar() {
  await mundo.cenario.montar(jogo.estado.carro.lugar.s, (parte) => { barra.value = 0.15 + parte * 0.35; }, respirar);
  await mundo.ceu.pintar((parte) => { barra.value = 0.5 + parte * 0.2; }, respirar);
  mundo.ligarAmbiente();
  aplicarEfeitos(ligados);
  Object.assign(obstaculos, mundo.cenario.lerObstaculos());
  avancar(0);
  await quadro.montarProgramas();
  mundo.aquecer(() => desenhar(0));
  barra.value = 1;
  await respirar();
}

/** Troca os efeitos ligados. Tudo muda por número: nenhum programa novo no meio do jogo. */
function aplicarEfeitos(novos) {
  Object.assign(ligados, novos);
  clima.mudar({ ligados });
  mundo.aplicar(ligados);
  quadro.aplicar(ligados);
  painelDosEfeitos.mostrar();
}

/** Dia ou noite, com o carro no mesmo lugar. */
function trocarHora(hora) {
  mostrarADiferenca(() => clima.mudar({ hora }));
}

/** Com o jogo parado, a faixa de luz atravessa a tela: de um lado como estava, do outro como ficou. */
function mostrarADiferenca(mudar) {
  if (isParado()) {
    desenhar(0);
    quadro.cortina.guardar(renderer);
  }
  mudar();
}

/** O aparelho não acompanha nem com a tela menos nítida: sai o espelho da rua, que desenha a cena duas vezes. */
function aliviar() {
  if (clima.molhado === 0) return;
  aplicarEfeitos({ reflexo: false });
}

/** Outra largada: monta o pedaço novo da avenida com o carro parado lá. */
async function mudarDeLugar(largadaPedida) {
  if (isMudandoDeLugar) return;
  isMudandoDeLugar = true;
  recomecar({ isAssistindo: true, largadaPedida });
  await mundo.cenario.montar(jogo.estado.carro.lugar.s, () => {}, respirar);
  isMudandoDeLugar = false;
}

function girar(instante) {
  const dt = Math.max(0, Math.min(PASSO_MAXIMO, (instante - ultimoInstante) / 1000));
  ultimoInstante = instante;
  ritmo.medir(dt);
  const passo = isParado() || isMudandoDeLugar ? 0 : dt;
  avancar(passo);
  quadro.cortina.avancar(dt);
  desenhar(passo);
}

function isParado() {
  return ['pausa', 'efeitos'].includes(document.body.dataset.tela);
}

/** Um passo do jogo. Com `dt` zero (pausa, painel dos efeitos) o mundo congela. */
function avancar(dt) {
  const { estado } = jogo;
  const comandos = controles.ler();
  if (dt > 0) painel.avisar(jogo.avancar(comandos, dt));
  if (dt > 0 && !estado.isAssistindo) som.acompanhar(estado.carro, comandos.acelera, lerAr());
  mundo.animar(estado, jogo.lerFantasma(), dt);
  if (document.body.dataset.tela === 'menu') perseguicao.passear(estado.carro, mundo.carro.chassi, estado.tempo);
  else perseguicao.acompanhar(estado.carro, mundo.carro.chassi, estado.tempo, dt);
  mundo.cenario.acompanhar(estado, perseguicao.camera, dt);
  painel.mostrar(estado.carro, jogo.volta, jogo.lerMelhor());
}

/** Quanto chove e quanto a rua está molhada onde o carro está: no túnel, nada. */
function lerAr() {
  const aoArLivre = 1 - (mundo.cenario.lerEscuro?.() ?? 0);
  return { chuva: clima.chuva * aoArLivre, molhado: clima.molhado * aoArLivre };
}

function desenhar(dt) {
  const { carro, tempo } = jogo.estado;
  mundo.carro.chassi.visible = !isSemCarro && (document.body.dataset.tela === 'menu' || !perseguicao.isPresa());
  quadro.desenhar({ tempo, dt, vento: carro.turbo.forca, mundoPraCarro: perseguicao.mundoPraCarro, escuro: mundo.cenario.lerEscuro?.() ?? 0, plano: mundo.cenario.acharPlanoDaRua?.(carro) });
}

function recomecar(jeito) {
  jogo.recomecar(jeito);
  mundo.limpar();
  perseguicao.soltar();
  controles.soltarTudo();
}

function mudarDeTela(tela) {
  if (tela === 'correndo' && jogo.estado.isAssistindo) recomecar({ isAssistindo: false });
  document.body.dataset.tela = tela;
  if (tela === 'correndo') som.acordar();
  else som.pausar();
}

function acionar(acao) {
  const isJogando = TELAS_DO_JOGO.includes(document.body.dataset.tela);
  if (isJogando) acoes[acao]();
  else if (acao === 'pausar') acoes.correr();
}

function ligarBotoes() {
  document.querySelectorAll('[data-acao]').forEach((botao) => botao.addEventListener('click', () => {
    botao.blur();
    acoes[botao.dataset.acao]();
  }));
  const atalhos = { Escape: 'pausar', KeyP: 'pausar', KeyC: 'camera', Tab: 'camera', KeyT: 'efeitos', KeyN: 'hora', KeyM: 'som', KeyR: 'recomecar', Backspace: 'voltar' };
  addEventListener('keydown', (evento) => {
    const acao = atalhos[evento.code];
    const isJogando = TELAS_DO_JOGO.includes(document.body.dataset.tela);
    if (!acao || !isJogando || (evento.code === 'Tab' && isParado())) return;
    evento.preventDefault();
    if (!evento.repeat) acoes[acao]();
  });
}

// Porta de prova: a conferência em qa/ anda o jogo sem esperar o relógio.
globalThis.provaDoJogo = { jogo, som, lugar, mundo, tracado: lugar.tracado, ritmo, perseguicao, avancar, desenhar, girar, renderer, mudarDeLugar, aplicarEfeitos, trocarHora, efeitos: EFEITOS, esconderCarro: () => { isSemCarro = true; } };
