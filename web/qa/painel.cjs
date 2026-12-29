// O painel dos 12 efeitos pelo caminho de quem joga: dirige, abre no botão, desliga um, liga de novo, troca pra noite, volta.
//   node qa/painel.cjs <pasta> [dele|empe|celular]
const fs = require('node:fs');
const path = require('node:path');
const { abrirJogo, contarErros } = require('./navegador.cjs');

const [pasta, tela = 'dele'] = process.argv.slice(2);
if (!pasta) throw new Error('passe a pasta de saída');
// No celular o desfoque começa desligado, porque pesa, e a lista rola no dedo.
const isCelular = tela !== 'dele';
const LIGADAS = isCelular ? 11 : 12;
const falhas = [];
const conferir = (nome, isCerto) => { console.log(`${isCerto ? 'ok   ' : 'FALHA'} ${nome}`); if (!isCerto) falhas.push(nome); };

(async () => {
  fs.mkdirSync(pasta, { recursive: true });
  const { pagina, erros, segundos, fechar } = await abrirJogo({ tela });
  const fotografar = (nome) => pagina.screenshot({ path: path.join(pasta, `${tela}-${nome}.jpg`), type: 'jpeg', quality: 88 });
  const ler = () => pagina.evaluate(lerEstado);
  console.log(`menu em ${segundos.toFixed(1)} s`);
  await fotografar('1-menu');

  await pagina.click('.menu [data-acao="correr"]');
  await pagina.evaluate(pegarVelocidade, 100);
  await pagina.keyboard.down('ArrowUp');
  await pagina.waitForTimeout(1500);
  await pagina.keyboard.up('ArrowUp');
  await fotografar('2-dirigindo');
  await pagina.click('.atalhos [data-acao="efeitos"]');
  const parado = await ler();
  conferir('o botão abre o painel', parado.tela === 'efeitos' && parado.chaves === 12);
  conferir(`${LIGADAS} chegam ligados`, parado.ligadas === LIGADAS);
  conferir('o painel cabe na tela', parado.cabe);
  if (!isCelular) conferir('os 12 à vista sem rolar', !parado.precisaRolar);
  await pagina.waitForTimeout(300);
  conferir('o jogo fica parado', (await ler()).tempo === parado.tempo);
  await fotografar('3-painel');

  const lente = pagina.locator('.chave', { hasText: 'Gota na lente' });
  await lente.click();
  await pagina.waitForTimeout(430);
  await fotografar('4-faixa-no-meio');
  conferir('desligar um tira só ele', (await ler()).ligadas === LIGADAS - 1);
  await lente.click();
  await pagina.click('[data-efeitos="nenhum"]');
  await pagina.waitForTimeout(1000);
  conferir('desligar todos', (await ler()).ligadas === 0);
  await fotografar('5-nenhum');
  await pagina.click('[data-efeitos="todos"]');
  await pagina.click('.efeitos .horas [data-opcao="noite"]');
  await pagina.waitForTimeout(1000);
  const noite = await ler();
  conferir('ligar todos e ir pra noite no mesmo lugar', noite.ligadas === 12 && noite.hora === 'noite' && noite.s === parado.s && noite.marcadas.every((hora) => hora === 'noite'));
  await fotografar('6-noite');

  await pagina.keyboard.press('Escape');
  await pagina.waitForTimeout(400);
  const andando = await ler();
  conferir('Esc volta a dirigir', andando.tela === 'correndo' && andando.tempo > noite.tempo);
  await pagina.keyboard.press('n');
  conferir('N troca pra dia dirigindo', (await ler()).hora === 'dia');
  await pagina.keyboard.press('t');
  conferir('T abre o painel', (await ler()).tela === 'efeitos');
  await pagina.click('.efeitos-fechar');
  conferir('Voltar pra pista fecha', (await ler()).tela === 'correndo');
  contarErros(erros.filter((erro) => !erro.includes('X4122')));
  await fechar();
  process.exitCode = falhas.length ? 1 : 0;
})();

/** Roda na página. */
function pegarVelocidade(kmh) {
  const { carro } = globalThis.provaDoJogo.jogo.estado;
  const v = kmh / 3.6;
  Object.assign(carro, { vx: Math.sin(carro.rumo) * v, vz: -Math.cos(carro.rumo) * v, velocidade: v });
}

/** Roda na página: o que a tela diz agora. */
function lerEstado() {
  const { jogo, lugar } = globalThis.provaDoJogo;
  const chaves = [...document.querySelectorAll('.chave')];
  const painel = document.querySelector('.efeitos').getBoundingClientRect();
  return {
    tela: document.body.dataset.tela, hora: lugar.clima.id, tempo: jogo.estado.tempo, s: jogo.estado.carro.lugar.s,
    chaves: chaves.length, ligadas: chaves.filter((chave) => chave.getAttribute('aria-checked') === 'true').length,
    marcadas: [...document.querySelectorAll('.horas [aria-pressed="true"]')].map((botao) => botao.dataset.opcao),
    precisaRolar: ((lista) => lista.scrollHeight > lista.clientHeight + 1)(document.querySelector('.efeitos-lista')),
    cabe: painel.top >= 0 && painel.bottom <= innerHeight + 1 && painel.right <= innerWidth + 1,
  };
}
