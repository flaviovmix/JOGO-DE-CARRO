import { criarArquibancadas } from '../cenario/arquibancadas.js';
import { criarArvores } from '../cenario/arvores.js';
import { criarBeiraDaPista } from '../cenario/beira-da-pista.js';
import { fotografarChaoDaPista } from '../cenario/chao-da-pista-em-imagem.js';
import { criarCones } from '../cenario/cones.js';
import { criarGrama } from '../cenario/grama.js';
import { criarTerreno } from '../cenario/terreno.js';
import { FIM_DE_TARDE } from '../ceu/climas.js';
import { criarTempo } from '../ceu/tempo.js';
import { criarChao } from '../pista/chao.js';
import { criarEstrada } from '../pista/estrada.js';
import { criarObstaculos } from '../pista/obstaculos.js';
import { criarRelevo, medirDistanciaAteAArea } from '../pista/relevo.js';
import { criarTracado } from '../pista/tracado.js';
import { criarCronometroDeVolta } from '../volta/cronometro.js';

/** Uma pista fechada, das descritas em src/pistas: a volta é contada, e os cones da área de derrapar são soltos. */
export function criarLugarDaPista(pista) {
  const tracado = criarTracado(pista);
  const relevo = criarRelevo(pista, tracado);
  const { grade } = relevo;
  return {
    id: pista.id, nome: pista.nome, pista, tracado, relevo, clima: criarTempo([FIM_DE_TARDE]),
    chao: criarChao(pista, tracado, relevo),
    largadas: [{ id: 'largada', nome: 'Largada', s: pista.largadaEm }],
    caixaDaSombra: { x0: grade.x0, z0: grade.z0, largura: (grade.colunas - 1) * grade.passo, fundo: (grade.linhas - 1) * grade.passo },
    criarCronometro: () => criarCronometroDeVolta(tracado, pista),
    criarCenario: criarCenarioDaPista,
  };
}

function criarCenarioDaPista({ cena, renderer, lugar, clima, perfil, grao, sombraLarga, som }) {
  const { pista, tracado, relevo } = lugar;
  const contexto = { pista, tracado, relevo, clima, sombraLarga, grao, medirDistanciaAteAArea };
  const arvores = criarArvores(contexto, perfil);
  const arquibancadas = criarArquibancadas(contexto, perfil);
  const beira = criarBeiraDaPista(contexto);
  const grama = criarGrama({ clima, sombraLarga, grao, chao: fotografarChaoDaPista(relevo.grade, pista), alturas: [0.13, 0.42] }, perfil);
  const cones = criarCones(pista.cones, tracado, { aoDerrubar: som.derrubarCone });
  cena.add(
    criarTerreno(relevo, grao, sombraLarga, { salto: perfil.saltoDoTerreno }), criarEstrada(pista, tracado, grao, sombraLarga),
    arvores.grupo, arquibancadas.grupo, beira.grupo, grama.malha, cones.grupo,
  );
  sombraLarga.carimbar(renderer, [...arvores.grupo.children, ...arquibancadas.sombras, ...beira.sombras]);

  function acompanhar(estado, camera, dt) {
    if (dt > 0) cones.avancar(estado.carro, dt);
    arquibancadas.animar(estado.tempo);
    grama.acompanhar(camera, estado.tempo);
  }

  return {
    montar: async () => {}, acompanhar, limpar: cones.arrumarTudo, troncos: arvores.obstaculos,
    lerObstaculos: () => criarObstaculos({ troncos: arvores.obstaculos, caixas: arquibancadas.obstaculos }),
  };
}
