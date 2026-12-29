// O piloto de teste dá duas voltas valendo dentro do jogo, sem esperar o relógio: confere o cronômetro, o recorde,
// o fantasma, o corte de caminho e a batida. Fotografa o fantasma na segunda volta.
//   node qa/volta.cjs <pasta de saída>
const path = require('node:path');
const { abrirJogo, contarErros } = require('./navegador.cjs');

const [pasta] = process.argv.slice(2);
if (!pasta) throw new Error('passe a pasta de saída');
const conferir = (nome, isCerto, medida) => console.log(`${isCerto ? 'certo ' : 'FALHOU'} ${nome}: ${medida}`);

(async () => {
  const { pagina, erros, isPronto, fechar } = await abrirJogo({ busca: '?lugar=pista' });
  if (isPronto) await provar(pagina);
  contarErros(erros);
  await fechar();
})();

async function provar(pagina) {
  await pagina.evaluate(() => {
    globalThis.provaDoJogo.renderer.setAnimationLoop(null);
    localStorage.clear();
    document.querySelector('[data-acao="correr"]').click();
  });
  const primeira = await pagina.evaluate(darVolta, 1);
  conferir('primeira volta fecha', primeira.fechou, `${primeira.tempo?.toFixed(2)} s, máxima ${primeira.maxima} km/h, ${primeira.longe} m do meio no pior`);
  conferir('vira recorde', primeira.isRecorde && primeira.guardado, 'guardado no navegador');
  const segunda = await pagina.evaluate(darVolta, 0.35);
  conferir('fantasma aparece', segunda.temFantasma, `${segunda.longeDoFantasma} m do carro`);
  await pagina.screenshot({ path: path.join(pasta, 'volta-fantasma.png') });
  const corte = await pagina.evaluate(cortarCaminho);
  conferir('cortar pela grama não vale', corte.isCortada, `portão ${corte.portao}`);
  const batida = await pagina.evaluate(baterNaArvore);
  conferir('árvore segura o carro', batida.menorDistancia > 1, `chegou a ${batida.menorDistancia.toFixed(2)} m do tronco, de ${batida.antes} pra ${batida.depois} km/h`);
}

/** Roda dentro da página: `quanto` da volta, com os comandos do piloto passando pelo jogo como se fossem do teclado. */
function darVolta(quanto) {
  const { jogo, mundo, tracado, perseguicao, desenhar } = globalThis.provaDoJogo;
  const { estado } = jogo;
  const resumo = { fechou: false, maxima: 0, longe: 0 };
  let andou = 0;
  let antes = estado.carro.lugar.s;
  for (let i = 0; i < 60 * 200 && andou < tracado.comprimento * quanto + 30; i += 1) {
    const evento = jogo.avancar(jogo.piloto.dirigir(estado.carro), 1 / 60);
    mundo.animar(estado, jogo.lerFantasma(), 1 / 60);
    perseguicao.acompanhar(estado.carro, mundo.carro.chassi, estado.tempo, 1 / 60);
    const { s, d } = estado.carro.lugar;
    andou += ((s - antes + tracado.comprimento * 1.5) % tracado.comprimento) - tracado.comprimento / 2;
    antes = s;
    resumo.maxima = Math.max(resumo.maxima, Math.round(estado.carro.velocidade * 3.6));
    resumo.longe = Math.max(resumo.longe, Math.round(Math.abs(d) * 10) / 10);
    if (evento?.evento === 'fechou') Object.assign(resumo, evento, { fechou: true });
  }
  const fantasma = jogo.lerFantasma();
  mundo.cenario.acompanhar(estado, perseguicao.camera, 1 / 60);
  desenhar(0);
  desenhar(1 / 60);
  return {
    ...resumo,
    guardado: Object.keys(localStorage).length > 0,
    temFantasma: Boolean(fantasma),
    longeDoFantasma: fantasma && Math.round(Math.hypot(fantasma.x - estado.carro.x, fantasma.z - estado.carro.z) * 10) / 10,
  };
}

/** Põe o carro do outro lado da pista no meio da volta, como quem atravessou o gramado. */
function cortarCaminho() {
  const { jogo, tracado } = globalThis.provaDoJogo;
  jogo.recomecar({ isAssistindo: false });
  for (let i = 0; i < 60 * 6; i += 1) jogo.avancar(jogo.piloto.dirigir(jogo.estado.carro), 1 / 60);
  const longe = tracado.posicionar(1500, 0);
  Object.assign(jogo.estado.carro, { x: longe.x, z: longe.z, vx: 0, vz: 0, lugar: tracado.localizar(longe.x, longe.z) });
  jogo.avancar({ direcao: 0, acelera: 1, freia: 0, freioDeMao: 0, turbo: false }, 1 / 60);
  return { isCortada: jogo.volta.isCortada, portao: jogo.volta.portao };
}

/** Mira numa árvore da alameda e acelera em cima dela. */
function baterNaArvore() {
  const { jogo, mundo } = globalThis.provaDoJogo;
  const tronco = mundo.cenario.troncos.find(({ longe }) => longe < 20);
  jogo.recomecar({ isAssistindo: false });
  const { carro } = jogo.estado;
  Object.assign(carro, { x: tronco.x + 16, z: tronco.z, rumo: -Math.PI / 2, vx: -18, vz: 0 });
  Object.assign(carro, { lugar: globalThis.provaDoJogo.tracado.localizar(carro.x, carro.z) });
  const antes = Math.round(Math.hypot(carro.vx, carro.vz) * 3.6);
  let menorDistancia = Infinity;
  let depois = antes;
  for (let i = 0; i < 90; i += 1) {
    jogo.avancar({ direcao: 0, acelera: 1, freia: 0, freioDeMao: 0, turbo: false }, 1 / 60);
    menorDistancia = Math.min(menorDistancia, Math.hypot(carro.x - tronco.x, carro.z - tronco.z));
    depois = Math.min(depois, Math.round(Math.hypot(carro.vx, carro.vz) * 3.6));
  }
  return { menorDistancia, antes, depois };
}
