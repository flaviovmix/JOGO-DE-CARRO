import { EFEITOS } from '../realismo/lista.js';

/** O painel do lado: uma chave por efeito. O jogo fica parado e a rua à vista, pra ver o que cada um faz. */
export function criarPainelDosEfeitos(documento, ligados, { aoMudar }) {
  const chaves = EFEITOS.map((efeito) => criarChave(documento, efeito));
  documento.querySelector('.efeitos-lista').append(...chaves.map(({ item }) => item));
  mostrar();

  chaves.forEach(({ id, botao }) => aoClicar(botao, () => ({ [id]: !ligados[id] })));
  aoClicar(documento.querySelector('[data-efeitos="todos"]'), () => mudarTodos(true));
  aoClicar(documento.querySelector('[data-efeitos="nenhum"]'), () => mudarTodos(false));

  /** Solta o foco depois do clique: senão o espaço, que é o freio de mão, apertaria o botão de novo. */
  function aoClicar(botao, escolher) {
    botao.addEventListener('click', () => {
      aoMudar(escolher());
      botao.blur();
    });
  }

  function mostrar() {
    chaves.forEach(({ id, botao }) => botao.setAttribute('aria-checked', String(Boolean(ligados[id]))));
  }

  return { mostrar };
}

const mudarTodos = (isLigado) => Object.fromEntries(EFEITOS.map(({ id }) => [id, isLigado]));

function criarChave(documento, { id, nome, muda }) {
  const criar = (tipo, classe, texto = '') => Object.assign(documento.createElement(tipo), { className: classe, textContent: texto });
  const item = criar('li', '');
  const botao = Object.assign(criar('button', 'chave'), { type: 'button' });
  botao.setAttribute('role', 'switch');
  botao.append(criar('strong', 'chave-nome', nome), criar('span', 'chave-muda', muda), criar('span', 'chave-trilho'));
  item.append(botao);
  return { id, item, botao };
}
