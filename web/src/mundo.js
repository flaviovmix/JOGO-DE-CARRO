import { Scene } from 'three';
import { criarAmbienteDoCarro } from './carro/ambiente-do-carro.js';
import { criarCarroDesenhado } from './carro/carro.js';
import { criarFantasma } from './carro/fantasma.js';
import { PONTA_DA_FRENTE } from './carro/medidas.js';
import { criarCeu } from './ceu/ceu.js';
import { ligarNeblina } from './ceu/neblina.js';
import { criarLuzLarga } from './ceu/luz-larga.js';
import { criarSombraLarga } from './ceu/sombra-larga.js';
import { mostrarNoReflexo } from './imagem/espelho.js';
import { criarLampadasApagadas } from './imagem/luz-no-ar.js';
import { criarBorrifo } from './efeitos/borrifo.js';
import { criarChuva } from './efeitos/chuva.js';
import { criarFaiscas } from './efeitos/faiscas.js';
import { criarFogoDoTurbo } from './efeitos/fogo-do-turbo.js';
import { criarFumaca } from './efeitos/fumaca.js';
import { criarMarcasDePneu } from './efeitos/marcas-de-pneu.js';
import { criarRelevoDoAsfalto } from './pista/texturas.js';
import { criarNumerosComuns } from './realismo/lista.js';
import { criarNumerosDoMolhado } from './realismo/molhado.js';

const BORRIFO_DE_QUEM_ESTA_PERTO = 130; //  m

/**
 * O que todo lugar tem: céu, sol, carro, fantasma e efeitos. O resto (a pista, a avenida) é o cenário,
 * que cada lugar sabe montar (`lugar.criarCenario`).
 */
export function criarMundo(renderer, { lugar, clima, perfil, som }) {
  const cena = new Scene();
  ligarNeblina(cena, clima); // antes de qualquer material
  const ceu = criarCeu(renderer, cena, clima, perfil);
  const sombraLarga = criarSombraLarga(lugar.caixaDaSombra, clima.direcaoDoSol, perfil.sombraLarga);
  // Todo material vestido de sol lê estes números: é por eles que cada efeito liga e desliga.
  const numeros = Object.assign(sombraLarga.uniformes, criarNumerosComuns(clima), criarNumerosDoMolhado(clima));
  const luzLarga = criarLuzLarga(sombraLarga);
  const grao = criarRelevoDoAsfalto();
  const carro = criarCarroDesenhado(sombraLarga, clima);
  const fantasma = criarFantasma();
  const fogo = criarFogoDoTurbo();
  const fumaca = criarFumaca({ clima }, perfil);
  const marcas = criarMarcasDePneu();
  const faiscas = criarFaiscas(perfil);
  carro.corpo.add(fogo.grupo);
  cena.add(marcas.malha, carro.chassi, fantasma.grupo, fumaca.malha, faiscas.malha);
  const cenario = lugar.criarCenario({ cena, renderer, lugar, clima, perfil, grao, sombraLarga, luzLarga, som });
  const chuva = criarChuva(cenario.lampadasNoAr ?? criarLampadasApagadas(), clima, perfil);
  const borrifo = criarBorrifo(clima, perfil);
  const particulas = [fumaca, faiscas, marcas];
  cena.add(chuva.malha, borrifo.malha);
  mostrarNoReflexo(carro.chassi);
  carro.contato.layers.set(0);

  let ambiente = null;

  /** Só depois do céu pintado: é ele que o carro reflete. */
  function ligarAmbiente() {
    ambiente = criarAmbienteDoCarro(carro.chassi, { ceu: cena.environment, forcaDoCeu: clima.luzAmbiente, tunel: cenario.reflexoDoTunel });
  }

  function pousarCarro({ x, y, z, vx, vz, rumo, giro, rampa }, sobra) {
    carro.chassi.position.set(x + vx * sobra, y, z + vz * sobra);
    carro.chassi.rotation.set(Math.atan(rampa.frente), -(rumo + giro * sobra), Math.atan(rampa.lado), 'YXZ');
  }

  function animar({ carro: estado, molas, tempo, sobra }, lugarDoFantasma, dt) {
    pousarCarro(estado, sobra);
    carro.animar(estado, molas);
    fogo.animar(estado.turbo.forca, tempo);
    if (dt > 0) marcas.animar(estado);
    fumaca.animar(estado, tempo, dt);
    faiscas.animar(estado, tempo);
    fantasma.animar(lugarDoFantasma, estado);
    ceu.acompanhar(estado);
    numeros.uTempo.value = tempo;
    apontarFarol(estado);
    const escuro = cenario.lerEscuro?.() ?? 0;
    ambiente?.escurecer(escuro);
    chuva.animar(estado, tempo, escuro);
    if (clima.molhado > 0) borrifo.animar(juntarQuemEspirraAgua(estado), tempo, dt, escuro);
  }

  function apontarFarol({ x, y, z, rumo }) {
    const [sen, cos] = [Math.sin(rumo), Math.cos(rumo)];
    const { value: farol } = numeros.uFacho;
    farol.set(x - sen * PONTA_DA_FRENTE, z + cos * PONTA_DA_FRENTE, y, farol.w);
    numeros.uFachoRumo.value.set(sen, -cos);
  }

  function juntarQuemEspirraAgua(estado) {
    const { x, y, z, rumo, velocidade, isNoAr } = estado;
    const vizinhos = cenario.listarCarrosPertos?.(estado.lugar.s, BORRIFO_DE_QUEM_ESTA_PERTO) ?? [];
    return isNoAr ? vizinhos : [{ chave: 'jogador', x, y, z, rumo, velocidade, isJogador: true }, ...vizinhos];
  }

  /** `ligados`: { malha: true, materiais: false... }, um por efeito da lista em src/realismo/lista.js. */
  function aplicar(ligados) {
    numeros.uFisicos.value = ligados.materiais ? 1 : 0;
    numeros.uNormais.value = ligados.normais ? 1 : 0;
    [sombraLarga, ceu, carro, chuva, borrifo].forEach((peca) => peca.aplicar(ligados));
    ambiente?.aplicar(ligados);
    cenario.aplicar?.(ligados);
    particulas.forEach(({ malha }) => { malha.visible = ligados.particulas; });
  }

  /** Desenha uma vez com tudo à vista, até o que está atrás da câmera: a placa recebe tudo agora, não no meio da curva. */
  function aquecer(desenhar) {
    const mudadas = [];
    cena.traverse((peca) => {
      mudadas.push([peca, peca.visible, peca.frustumCulled]);
      Object.assign(peca, { visible: true, frustumCulled: false });
    });
    desenhar();
    mudadas.forEach(([peca, visible, frustumCulled]) => Object.assign(peca, { visible, frustumCulled }));
  }

  function limpar() {
    cenario.limpar();
    [fumaca, marcas, faiscas, borrifo].forEach((efeito) => efeito.limpar());
  }

  return { cena, ceu, carro, cenario, numeros, animar, aplicar, aquecer, limpar, ligarAmbiente };
}
