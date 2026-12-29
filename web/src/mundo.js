import { Scene } from 'three';
import { criarAmbienteDoCarro } from './carro/ambiente-do-carro.js';
import { criarCarroDesenhado } from './carro/carro.js';
import { criarFantasma } from './carro/fantasma.js';
import { criarCeu } from './ceu/ceu.js';
import { ligarNeblina } from './ceu/neblina.js';
import { criarSombraLarga } from './ceu/sombra-larga.js';
import { criarFaiscas } from './efeitos/faiscas.js';
import { criarFogoDoTurbo } from './efeitos/fogo-do-turbo.js';
import { criarFumaca } from './efeitos/fumaca.js';
import { criarMarcasDePneu } from './efeitos/marcas-de-pneu.js';
import { criarRelevoDoAsfalto } from './pista/texturas.js';

/**
 * O que todo lugar tem: céu, sol, carro, fantasma e efeitos. O resto (a pista, a avenida) é o cenário,
 * que cada lugar sabe montar (`lugar.criarCenario`).
 */
export function criarMundo(renderer, { lugar, clima, perfil, som }) {
  const cena = new Scene();
  ligarNeblina(cena, clima); // antes de qualquer material
  const ceu = criarCeu(renderer, cena, clima, perfil);
  const sombraLarga = criarSombraLarga(lugar.caixaDaSombra, clima.direcaoDoSol, perfil.sombraLarga);
  const grao = criarRelevoDoAsfalto();
  const carro = criarCarroDesenhado(sombraLarga);
  const fantasma = criarFantasma();
  const fogo = criarFogoDoTurbo();
  const fumaca = criarFumaca({ clima }, perfil);
  const marcas = criarMarcasDePneu();
  const faiscas = criarFaiscas(perfil);
  carro.corpo.add(fogo.grupo);
  cena.add(marcas.malha, carro.chassi, fantasma.grupo, fumaca.malha, faiscas.malha);
  const cenario = lugar.criarCenario({ cena, renderer, lugar, clima, perfil, grao, sombraLarga, som });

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
    ambiente?.escurecer(cenario.lerEscuro?.() ?? 0);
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
    [fumaca, marcas, faiscas].forEach((efeito) => efeito.limpar());
  }

  return { cena, ceu, carro, cenario, animar, aquecer, limpar, ligarAmbiente };
}
