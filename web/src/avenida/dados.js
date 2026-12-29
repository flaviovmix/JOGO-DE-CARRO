import { criarPartes } from './detalhe/partes.js';

const PASTA = './dados/avenida/';
const TIPOS = { float32: Float32Array, int16: Int16Array, uint8: Uint8Array };
const PONTOS_DE_BORDA = 40000; //   nenhuma tabela do percurso passa disso: mais que isso é arquivo estragado

/** Tudo o que pecas/avenida/exporta_pra_web.py gravou, já em metros e nos eixos do three.js. */
export async function carregarDadosDaAvenida(aoAvancar) {
  const pedidos = {
    avenida: buscarJson('avenida.json'), predios: buscarJson('predios.json'), ruas: buscarJson('ruas.json'), coisas: buscarJson('coisas.json'), planicie: buscarJson('detalhe.json'),
    percurso: buscarBytes('percurso.bin'), relevo: buscarBytes('relevo.bin'), cobertura: buscarImagem('cobertura.png'),
  };
  let prontos = 0;
  const nomes = Object.keys(pedidos);
  const respostas = await Promise.all(nomes.map((nome) => pedidos[nome].then((resposta) => {
    prontos += 1;
    aoAvancar(prontos / nomes.length);
    return resposta;
  })));
  const dados = Object.fromEntries(nomes.map((nome, i) => [nome, respostas[i]]));
  return { ...dados, relevo: new Int16Array(dados.relevo), lerTabela: (nome) => lerTabela(dados, nome), partes: criarPartes(dados.planicie, buscarParte) };
}

/** Uma parte do detalhe: o que há nela e a imagem do tipo de chão. */
async function buscarParte(numero) {
  const nome = `detalhe/${String(numero).padStart(2, '0')}`;
  const [conteudo, imagem] = await Promise.all([buscarJson(`${nome}.json`), buscarImagem(`${nome}.png`)]);
  return { conteudo, imagem };
}

function lerTabela({ avenida, percurso }, nome) {
  const { comeco, quantos, tipo } = avenida.tabelas[nome];
  if (!Object.hasOwn(TIPOS, tipo) || quantos > PONTOS_DE_BORDA) throw new Error(`tabela estranha no percurso: ${nome}`);
  return new TIPOS[tipo](percurso, comeco, quantos);
}

async function buscar(nome) {
  const resposta = await fetch(PASTA + nome);
  if (!resposta.ok) throw new Error(`não veio ${nome}: ${resposta.status}`);
  return resposta;
}

async function buscarJson(nome) {
  return (await buscar(nome)).json();
}

async function buscarBytes(nome) {
  return (await buscar(nome)).arrayBuffer();
}

/** A imagem vira uma grade de bytes: só o vermelho interessa, porque ela é em tons de cinza. */
async function buscarImagem(nome) {
  const imagem = await createImageBitmap(await (await buscar(nome)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const tela = new OffscreenCanvas(imagem.width, imagem.height);
  const pincel = tela.getContext('2d', { willReadFrequently: true });
  pincel.drawImage(imagem, 0, 0);
  const { data } = pincel.getImageData(0, 0, imagem.width, imagem.height);
  const tons = new Uint8Array(imagem.width * imagem.height);
  for (let i = 0; i < tons.length; i += 1) tons[i] = data[i * 4];
  return { colunas: imagem.width, linhas: imagem.height, tons };
}
