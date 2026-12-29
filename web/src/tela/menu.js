/** O título, de onde sair e o crédito do mapa: tudo o que no menu depende do lugar. */
export function criarMenu(documento, { nome, largadas, credito = '' }, { aoEscolherLargada }) {
  documento.title = nome;
  documento.querySelector('.menu .menu-titulo').textContent = nome;
  documento.querySelector('.menu-credito').textContent = credito;
  const lista = documento.querySelector('.largadas');
  lista.hidden = largadas.length < 2;
  if (lista.hidden) return;
  const botoes = largadas.map((largada, i) => criarBotao(documento, largada, i === 0));
  lista.append(...botoes);
  botoes.forEach((botao) => botao.addEventListener('click', () => {
    botoes.forEach((outro) => outro.setAttribute('aria-pressed', String(outro === botao)));
    botao.blur();
    aoEscolherLargada(botao.dataset.largada);
  }));
}

function criarBotao(documento, { id, nome }, isEscolhida) {
  const botao = documento.createElement('button');
  botao.type = 'button';
  botao.className = 'largada';
  botao.dataset.largada = id;
  botao.setAttribute('aria-pressed', String(isEscolhida));
  botao.textContent = nome;
  return botao;
}
