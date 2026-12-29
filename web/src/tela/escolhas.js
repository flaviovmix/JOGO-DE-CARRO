/** Uma fileira de botões em que só um fica escolhido. Devolve quem marca o escolhido de fora. */
export function montarEscolha(documento, lista, opcoes, escolhida, aoEscolher) {
  lista.hidden = opcoes.length < 2;
  const botoes = opcoes.map((opcao) => criarBotao(documento, opcao));
  lista.append(...botoes);
  botoes.forEach((botao) => botao.addEventListener('click', () => {
    marcar(botao.dataset.opcao);
    botao.blur();
    aoEscolher(botao.dataset.opcao);
  }));
  marcar(escolhida);

  function marcar(id) {
    botoes.forEach((botao) => botao.setAttribute('aria-pressed', String(botao.dataset.opcao === id)));
  }

  return { marcar };
}

/** Dia ou noite, no menu e no painel dos efeitos: trocou num, o outro acompanha. */
export function montarEscolhaDaHora(documento, clima, aoEscolher) {
  const fileiras = [...documento.querySelectorAll('.horas')].map((lista) => montarEscolha(documento, lista, clima.horas, clima.id, aoEscolher));
  clima.seguir(({ id }) => fileiras.forEach((fileira) => fileira.marcar(id)));
}

function criarBotao(documento, { id, nome }) {
  const botao = documento.createElement('button');
  botao.type = 'button';
  botao.className = 'escolha';
  botao.dataset.opcao = id;
  botao.textContent = nome;
  return botao;
}
