import { Scene } from 'three';
import { criarCarroDesenhado } from './carro/carro.js';
import { criarCones } from './cenario/cones.js';
import { criarTerreno } from './cenario/terreno.js';
import { criarCeu } from './ceu/ceu.js';
import { ligarNeblina } from './ceu/neblina.js';
import { criarSombraLarga } from './ceu/sombra-larga.js';
import { criarEstrada } from './pista/estrada.js';
import { criarRelevoDoAsfalto } from './pista/texturas.js';

/** Junta tudo o que aparece: céu, chão, pista, cenário e carro. */
export function criarMundo(renderer, { pista, tracado, relevo, clima, perfil }) {
  const cena = new Scene();
  ligarNeblina(cena, clima); // antes de qualquer material
  const ceu = criarCeu(renderer, cena, clima, perfil);
  const sombraLarga = criarSombraLarga(relevo, clima.direcaoDoSol, perfil.sombraLarga);
  const grao = criarRelevoDoAsfalto();
  const carro = criarCarroDesenhado(sombraLarga);
  const cones = criarCones(pista.cones, tracado);
  cena.add(criarTerreno(relevo, grao, sombraLarga, { salto: perfil.saltoDoTerreno }), criarEstrada(pista, tracado, grao, sombraLarga), cones.grupo, carro.chassi);

  function pousarCarro({ x, y, z, vx, vz, rumo, giro, rampa }, sobra) {
    carro.chassi.position.set(x + vx * sobra, y, z + vz * sobra);
    carro.chassi.rotation.set(Math.atan(rampa.frente), -(rumo + giro * sobra), Math.atan(rampa.lado), 'YXZ');
  }

  function animar(estado, dt) {
    pousarCarro(estado.carro, estado.sobra);
    carro.animar(estado.carro, estado.molas);
    if (dt > 0) cones.avancar(estado.carro, dt);
    ceu.acompanhar(estado.carro);
  }

  return { cena, ceu, carro, cones, animar };
}
