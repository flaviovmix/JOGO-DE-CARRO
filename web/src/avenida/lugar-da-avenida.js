import { CLIMAS_DA_AVENIDA, escolherClima } from '../ceu/climas.js';
import { criarCronometroDeTravessia } from '../volta/cronometro.js';
import { CAIXA_INICIAL_DA_SOMBRA, criarCenarioDaAvenida } from './cenario-da-avenida.js';
import { criarChaoDaAvenida } from './chao-da-avenida.js';
import { criarCorte } from './corte.js';
import { carregarDadosDaAvenida } from './dados.js';
import { criarRegiao } from './regiao.js';

/** De onde dá pra sair. A primeira é a que o menu mostra escolhida. */
const LARGADAS = [
  { id: 'barrashopping', nome: 'BarraShopping', km: 15.92 },
  { id: 'info-barra', nome: 'Info Barra', km: 15.2 },
  { id: 'grota-funda', nome: 'Grota Funda', km: null }, //      dentro do túnel: a avenida inteira
  { id: 'recreio', nome: 'Recreio Shopping', km: 3.1 },
  { id: 'americas', nome: 'Américas Shopping', km: 6.2 },
  { id: 'rio-design', nome: 'Rio Design', km: 14.0 },
  { id: 'oceanico', nome: 'Jardim Oceânico', km: 21.0 },
];

/** A Avenida das Américas inteira, da Grota Funda ao Joá, com os dados do mapa. */
export async function criarLugarDaAvenida(aoAvancar) {
  const dados = await carregarDadosDaAvenida(aoAvancar);
  const { avenida } = dados;
  const regiao = criarRegiao(dados);
  const corte = criarCorte(dados, regiao);
  const largadas = LARGADAS.map(({ id, nome, km }) => ({ id, nome, s: km === null ? avenida.largada * avenida.passo : km * 1000 }));
  const chegada = avenida.chegada * avenida.passo;
  return {
    id: 'avenida', nome: 'Avenida das Américas', credito: avenida.credito, dados, regiao, corte, clima: escolherClima(CLIMAS_DA_AVENIDA), climas: CLIMAS_DA_AVENIDA, largadas, chegada,
    tracado: corte.regua,
    chao: criarChaoDaAvenida(corte),
    caixaDaSombra: CAIXA_INICIAL_DA_SOMBRA,
    criarCronometro: () => criarCronometroDeTravessia({ chegada }),
    criarCenario: criarCenarioDaAvenida,
  };
}
