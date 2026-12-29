import { montarEscolha } from './escolhas.js';

/** O título, de onde sair e o crédito do mapa: o que no menu depende do lugar. */
export function criarMenu(documento, { nome, largadas, credito = '' }, { aoEscolherLargada }) {
  documento.title = nome;
  documento.querySelector('.menu .menu-titulo').textContent = nome;
  documento.querySelector('.menu-credito').textContent = credito;
  montarEscolha(documento, documento.querySelector('.largadas'), largadas, largadas[0].id, aoEscolherLargada);
}
