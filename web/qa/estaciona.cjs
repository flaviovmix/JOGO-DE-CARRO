// Entra dirigindo no estacionamento do BarraShopping, pela cancela do km 17,51: prova que o pátio é asfalto, que a grade e
// a parede seguram o carro e que o chão não tem degrau. Os pés e o volante são os do jogador.
//   node qa/estaciona.cjs <pasta das fotos> [busca]
const path = require('node:path');
const { abrirJogo, contarErros } = require('./navegador.cjs');

const [pasta, busca = ''] = process.argv.slice(2);
if (!pasta) throw new Error('passe a pasta de saída');

const NA_LATERAL = { s: 17512, d: -57 };
/** Por onde o carro passa, em metros do percurso e de lado: a entrada, a cancela, a volta do canteiro e o corredor das vagas. */
const CAMINHO = [[17510.5, -72], [17510, -84], [17510, -98], [17513, -110], [17522, -114], [17536, -108], [17556, -100], [17600, -97], [17640, -96], [17668, -99], [17670, -130]];

(async () => {
  const { pagina, erros, isPronto, fechar } = await abrirJogo({ tela: 'dele', busca });
  if (isPronto) {
    await pagina.evaluate(() => { globalThis.provaDoJogo.renderer.setAnimationLoop(null); document.querySelector('[data-acao="correr"]').click(); });
    const dirigiu = await pagina.evaluate(dirigir, { NA_LATERAL, CAMINHO });
    console.log(`chegou em ${dirigiu.passou} de ${CAMINHO.length} pontos, em ${dirigiu.segundos.toFixed(1)} s, a ${dirigiu.maxima.toFixed(0)} km/h no máximo`);
    console.log(`chão: ${Object.entries(dirigiu.chaos).map(([tipo, quanto]) => `${tipo} ${(quanto * 100).toFixed(0)}%`).join(', ')}; maior degrau ${(dirigiu.degrau * 100).toFixed(1)} cm`);
    await pagina.screenshot({ path: path.join(pasta, 'estacionou.png') });
    const parede = await pagina.evaluate(bater, { s: 17560, d: -80 });
    console.log(`grade: bateu a ${parede.antes.toFixed(0)} km/h e parou a ${parede.passou.toFixed(1)} m dela (negativo é antes)`);
  }
  contarErros(erros.filter((erro) => !erro.includes('X4122')));
  await fechar();
})();

/** Roda na página: segue os pontos virando o volante pro próximo, a uns 30 km/h. */
async function dirigir({ NA_LATERAL, CAMINHO }) {
  const { jogo, mundo, tracado, desenhar, perseguicao } = globalThis.provaDoJogo;
  const andar = (comandos) => {
    const { estado } = jogo;
    jogo.avancar({ direcao: 0, acelera: 0, freia: 0, freioDeMao: 0, turbo: false, ...comandos }, 1 / 60);
    mundo.animar(estado, null, 1 / 60);
    perseguicao.acompanhar(estado.carro, mundo.carro.chassi, estado.tempo, 1 / 60);
    mundo.cenario.acompanhar(estado, perseguicao.camera, 1 / 60);
  };
  jogo.nascer(NA_LATERAL.s, NA_LATERAL.d);
  const { carro } = jogo.estado;
  const noMundo = ([s, d]) => tracado.posicionar(s, d);
  const primeiro = noMundo(CAMINHO[0]);
  carro.rumo = Math.atan2(primeiro.x - carro.x, -(primeiro.z - carro.z));
  await mundo.cenario.montar(NA_LATERAL.s, () => {}, () => Promise.resolve());
  const conta = { passou: 0, segundos: 0, maxima: 0, chaos: {}, degrau: 0 };
  let [quadros, alturaAntes] = [0, carro.y];
  while (conta.passou < CAMINHO.length && conta.segundos < 60) {
    const alvo = noMundo(CAMINHO[conta.passou]);
    const longe = Math.hypot(alvo.x - carro.x, alvo.z - carro.z);
    if (longe < 3.5) { conta.passou += 1; continue; }
    const quero = Math.atan2(alvo.x - carro.x, -(alvo.z - carro.z));
    const erro = Math.atan2(Math.sin(quero - carro.rumo), Math.cos(quero - carro.rumo));
    const kmh = Math.hypot(carro.vx, carro.vz) * 3.6;
    andar({ direcao: Math.max(-1, Math.min(1, erro * 2.6)), acelera: kmh < 26 ? 0.5 : 0, freia: kmh > 34 ? 0.4 : 0 });
    conta.segundos += 1 / 60;
    conta.maxima = Math.max(conta.maxima, kmh);
    conta.chaos[carro.chao] = (conta.chaos[carro.chao] ?? 0) + 1;
    conta.degrau = Math.max(conta.degrau, Math.abs(carro.y - alturaAntes));
    alturaAntes = carro.y;
    quadros += 1;
  }
  Object.keys(conta.chaos).forEach((tipo) => { conta.chaos[tipo] /= quadros; });
  for (let i = 0; i < 90; i += 1) andar({ freia: 1 });
  desenhar(1 / 60);
  desenhar(1 / 60);
  return conta;
}

/** Roda na página: joga o carro de frente contra a grade e mede onde ele parou. */
function bater({ s, d }) {
  const { jogo, tracado } = globalThis.provaDoJogo;
  jogo.nascer(s, d);
  const { carro } = jogo.estado;
  carro.rumo = tracado.posicionar(s, d).rumo - Math.PI / 2;
  carro.vx = Math.sin(carro.rumo) * 12;
  carro.vz = -Math.cos(carro.rumo) * 12;
  const antes = Math.hypot(carro.vx, carro.vz) * 3.6;
  for (let i = 0; i < 180; i += 1) jogo.avancar({ direcao: 0, acelera: 1, freia: 0, freioDeMao: 0, turbo: false }, 1 / 60);
  return { antes, passou: -87.5 - tracado.localizar(carro.x, carro.z).d };
}
