const TECLAS = {
  ArrowLeft: 'esquerda', KeyA: 'esquerda', ArrowRight: 'direita', KeyD: 'direita',
  ArrowUp: 'acelera', KeyW: 'acelera', ArrowDown: 'freia', KeyS: 'freia',
  Space: 'freioDeMao', ShiftLeft: 'turbo', ShiftRight: 'turbo',
};
const FOLGA_DO_ANALOGICO = 0.12;
const BOTOES_DE_ACAO = { 9: 'pausar', 3: 'camera', 8: 'voltar' };

/**
 * Teclado, toque na tela e controle de videogame viram os mesmos comandos.
 * No controle, como no original: gatilho direito acelera, o esquerdo freia, A é o turbo e B o freio de mão.
 */
export function criarControles(botoesDeToque, { aoAcionar }) {
  const apertados = new Set();
  const isToque = matchMedia('(pointer: coarse)').matches;
  const seguros = new Set();

  addEventListener('keydown', (evento) => {
    const comando = TECLAS[evento.code];
    const isApertandoBotao = evento.code === 'Space' && evento.target.closest?.('button');
    if (!comando || isApertandoBotao) return;
    evento.preventDefault();
    apertados.add(comando);
  });
  addEventListener('keyup', (evento) => apertados.delete(TECLAS[evento.code]));
  addEventListener('blur', () => apertados.clear());
  botoesDeToque.forEach(ligarBotao);

  function ligarBotao(botao) {
    const { comando } = botao.dataset;
    botao.addEventListener('pointerdown', (evento) => {
      evento.preventDefault();
      botao.setPointerCapture(evento.pointerId);
      apertados.add(comando);
      botao.classList.add('apertado');
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((nome) => botao.addEventListener(nome, () => {
      apertados.delete(comando);
      botao.classList.remove('apertado');
    }));
    botao.addEventListener('contextmenu', (evento) => evento.preventDefault());
  }

  function ler() {
    const controle = acharControle();
    const doControle = lerControle(controle);
    avisarBotoesDeAcao(controle);
    const nasTeclas = (nome) => (apertados.has(nome) ? 1 : 0);
    const freia = Math.max(nasTeclas('freia'), doControle.freia);
    const freioDeMao = Math.max(nasTeclas('freioDeMao'), doControle.freioDeMao);
    return {
      direcao: nasTeclas('direita') - nasTeclas('esquerda') || doControle.direcao,
      // No celular o carro acelera sozinho: sobram os dedos pra virar, frear e soltar o turbo.
      acelera: Math.max(nasTeclas('acelera'), isToque && !freia && !controle ? 1 : 0, doControle.acelera),
      freia,
      freioDeMao,
      turbo: apertados.has('turbo') || doControle.turbo,
    };
  }

  function avisarBotoesDeAcao(controle) {
    Object.entries(BOTOES_DE_ACAO).forEach(([indice, acao]) => {
      const isApertado = Boolean(controle?.buttons[indice]?.pressed);
      if (isApertado && !seguros.has(acao)) aoAcionar(acao);
      if (isApertado) seguros.add(acao);
      else seguros.delete(acao);
    });
  }

  return { ler, isToque, soltarTudo: () => apertados.clear() };
}

function acharControle() {
  return navigator.getGamepads?.().find((item) => item?.connected && item.mapping === 'standard') ?? null;
}

function lerControle(controle) {
  if (!controle) return { direcao: 0, acelera: 0, freia: 0, freioDeMao: 0, turbo: false };
  const { axes, buttons } = controle;
  const cruz = (buttons[15].pressed ? 1 : 0) - (buttons[14].pressed ? 1 : 0);
  return {
    direcao: Math.abs(axes[0]) > FOLGA_DO_ANALOGICO ? suavizarAnalogico(axes[0]) : cruz,
    acelera: Math.max(buttons[7].value, buttons[2].value),
    freia: buttons[6].value,
    freioDeMao: buttons[1].value,
    turbo: buttons[0].pressed,
  };
}

/** Perto do meio o analógico responde devagar: dá pra corrigir pouquinho na reta. */
function suavizarAnalogico(valor) {
  const cheio = (Math.abs(valor) - FOLGA_DO_ANALOGICO) / (1 - FOLGA_DO_ANALOGICO);
  return Math.sign(valor) * cheio ** 1.4;
}
