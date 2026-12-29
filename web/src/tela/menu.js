/** O título, o clima, de onde sair e o crédito do mapa: tudo o que no menu depende do lugar. */
export function criarMenu(documento, { nome, largadas, clima, climas = [], credito = '' }, { aoEscolherLargada }) {
  documento.title = nome;
  documento.querySelector('.menu .menu-titulo').textContent = nome;
  documento.querySelector('.menu-credito').textContent = credito;
  montarEscolha(documento, '.largadas', largadas, largadas[0].id, aoEscolherLargada);
  montarEscolha(documento, '.climas', climas, clima.id, abrirComOClima);
}

/** O céu, a neblina e as luzes são montados no carregamento: outro clima é a página de novo, com ele no endereço. */
function abrirComOClima(id) {
  const endereco = new URL(location.href);
  endereco.searchParams.set('clima', id);
  location.assign(endereco);
}

function montarEscolha(documento, seletor, opcoes, escolhida, aoEscolher) {
  const lista = documento.querySelector(seletor);
  lista.hidden = opcoes.length < 2;
  if (lista.hidden) return;
  const botoes = opcoes.map((opcao) => criarBotao(documento, opcao, opcao.id === escolhida));
  lista.append(...botoes);
  botoes.forEach((botao) => botao.addEventListener('click', () => {
    botoes.forEach((outro) => outro.setAttribute('aria-pressed', String(outro === botao)));
    botao.blur();
    aoEscolher(botao.dataset.opcao);
  }));
}

function criarBotao(documento, { id, nome }, isEscolhida) {
  const botao = documento.createElement('button');
  botao.type = 'button';
  botao.className = 'escolha';
  botao.dataset.opcao = id;
  botao.setAttribute('aria-pressed', String(isEscolhida));
  botao.textContent = nome;
  return botao;
}
