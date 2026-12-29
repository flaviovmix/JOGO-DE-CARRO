import { EFEITOS } from '../realismo/lista.js';

/** A lista dos 12 efeitos na pausa: um botão por efeito, pra ligar e desligar olhando a rua. */
export function criarPainelDosEfeitos(documento, clima, ligados, aoMudar) {
  const lista = documento.querySelector('.efeitos-lista');
  const botoes = EFEITOS.map((efeito) => criarBotao(documento, efeito, clima));
  lista.append(...botoes);
  mostrar();

  botoes.forEach((botao, i) => botao.addEventListener('click', () => {
    aoMudar({ [EFEITOS[i].id]: !ligados[EFEITOS[i].id] });
    mostrar();
    botao.blur();
  }));
  documento.querySelector('[data-efeitos="todos"]').addEventListener('click', () => mudarTodos(true));
  documento.querySelector('[data-efeitos="nenhum"]').addEventListener('click', () => mudarTodos(false));

  function mudarTodos(isLigado) {
    aoMudar(Object.fromEntries(EFEITOS.map(({ id }) => [id, isLigado])));
    mostrar();
  }

  function mostrar() {
    botoes.forEach((botao, i) => botao.setAttribute('aria-pressed', String(Boolean(ligados[EFEITOS[i].id]))));
  }

  return { mostrar };
}

/** Efeito que depende da água avisa em que clima ele aparece. */
function criarBotao(documento, { nome, muda, precisa }, clima) {
  const botao = documento.createElement('button');
  botao.type = 'button';
  botao.className = 'efeito';
  const titulo = documento.createElement('strong');
  titulo.textContent = nome;
  const explica = documento.createElement('span');
  const falta = precisa && !clima[precisa];
  explica.textContent = falta ? `só aparece ${precisa === 'chuva' ? 'na chuva' : 'na chuva e à noite'}` : muda;
  botao.append(titulo, explica);
  return botao;
}
