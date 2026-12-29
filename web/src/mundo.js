import { Scene } from 'three';
import { criarCarroDesenhado } from './carro/carro.js';
import { criarFantasma } from './carro/fantasma.js';
import { criarArquibancadas } from './cenario/arquibancadas.js';
import { criarArvores } from './cenario/arvores.js';
import { criarBeiraDaPista } from './cenario/beira-da-pista.js';
import { criarCones } from './cenario/cones.js';
import { criarGrama } from './cenario/grama.js';
import { criarTerreno } from './cenario/terreno.js';
import { criarCeu } from './ceu/ceu.js';
import { ligarNeblina } from './ceu/neblina.js';
import { criarSombraLarga } from './ceu/sombra-larga.js';
import { criarFaiscas } from './efeitos/faiscas.js';
import { criarFogoDoTurbo } from './efeitos/fogo-do-turbo.js';
import { criarFumaca } from './efeitos/fumaca.js';
import { criarMarcasDePneu } from './efeitos/marcas-de-pneu.js';
import { criarEstrada } from './pista/estrada.js';
import { criarObstaculos } from './pista/obstaculos.js';
import { medirDistanciaAteAArea } from './pista/relevo.js';
import { criarRelevoDoAsfalto } from './pista/texturas.js';

/** Junta tudo o que aparece: céu, chão, pista, cenário, carro e efeitos. */
export function criarMundo(renderer, { pista, tracado, relevo, clima, perfil, som }) {
  const cena = new Scene();
  ligarNeblina(cena, clima); // antes de qualquer material
  const ceu = criarCeu(renderer, cena, clima, perfil);
  const sombraLarga = criarSombraLarga(relevo, clima.direcaoDoSol, perfil.sombraLarga);
  const grao = criarRelevoDoAsfalto();
  const lugar = { pista, tracado, relevo, clima, sombraLarga, grao, medirDistanciaAteAArea };

  const arvores = criarArvores(lugar, perfil);
  const arquibancadas = criarArquibancadas(lugar, perfil);
  const beira = criarBeiraDaPista(lugar);
  const grama = criarGrama(lugar, perfil);
  const cones = criarCones(pista.cones, tracado, { aoDerrubar: som.derrubarCone });
  const carro = criarCarroDesenhado(sombraLarga);
  const fantasma = criarFantasma();
  const fogo = criarFogoDoTurbo();
  const fumaca = criarFumaca(lugar, perfil);
  const marcas = criarMarcasDePneu();
  const faiscas = criarFaiscas(perfil);
  const obstaculos = criarObstaculos(arvores.obstaculos, arquibancadas.obstaculos);

  carro.corpo.add(fogo.grupo);
  cena.add(
    criarTerreno(relevo, grao, sombraLarga, { salto: perfil.saltoDoTerreno }), criarEstrada(pista, tracado, grao, sombraLarga),
    arvores.grupo, arquibancadas.grupo, beira.grupo, grama.malha, cones.grupo,
    marcas.malha, carro.chassi, fantasma.grupo, fumaca.malha, faiscas.malha,
  );
  sombraLarga.carimbar(renderer, [...arvores.grupo.children, ...arquibancadas.sombras, ...beira.sombras]);

  function pousarCarro({ x, y, z, vx, vz, rumo, giro, rampa }, sobra) {
    carro.chassi.position.set(x + vx * sobra, y, z + vz * sobra);
    carro.chassi.rotation.set(Math.atan(rampa.frente), -(rumo + giro * sobra), Math.atan(rampa.lado), 'YXZ');
  }

  function animar({ carro: estado, molas, tempo, sobra }, lugarDoFantasma, dt) {
    pousarCarro(estado, sobra);
    carro.animar(estado, molas);
    fogo.animar(estado.turbo.forca, tempo);
    if (dt > 0) {
      cones.avancar(estado, dt);
      marcas.animar(estado);
    }
    fumaca.animar(estado, tempo, dt);
    faiscas.animar(estado, tempo);
    fantasma.animar(lugarDoFantasma, estado);
    arquibancadas.animar(tempo);
    ceu.acompanhar(estado);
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
    cones.arrumarTudo();
    [fumaca, marcas, faiscas].forEach((efeito) => efeito.limpar());
  }

  return { cena, ceu, carro, cones, obstaculos, troncos: arvores.obstaculos, animar, acompanharCamera: grama.acompanhar, aquecer, limpar };
}
