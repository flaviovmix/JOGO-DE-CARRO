import { BufferAttribute, Group, Mesh, MeshStandardMaterial, PlaneGeometry } from 'three';
import { mergeGeometries } from '../../vendor/BufferGeometryUtils.js';
import { vestirDeSol } from '../ceu/material-com-sol.js';
import { criarAsfaltoDaArea, criarAsfaltoDaPista } from './asfalto.js';
import { acharCurvasFechadas, criarFita } from './fita.js';

/** Tudo o que é chão duro: a pista, as zebras das curvas fechadas e a área de derrapar. */
export function criarEstrada(pista, tracado, relevoDoAsfalto, sombraLarga) {
  const grupo = new Group();
  const { meiaLargura } = pista;
  const asfalto = new Mesh(criarFita(tracado, { esquerda: -meiaLargura, direita: meiaLargura }), criarAsfaltoDaPista(relevoDoAsfalto, sombraLarga, pista));
  grupo.add(asfalto, criarZebras(pista, tracado, sombraLarga));
  if (pista.area) grupo.add(criarArea(pista.area, relevoDoAsfalto, sombraLarga));
  grupo.children.forEach((malha) => { malha.receiveShadow = true; });
  return grupo;
}

function criarZebras(pista, tracado, sombraLarga) {
  const { meiaLargura, larguraDaZebra, zebraAteORaio } = pista;
  const pedacos = acharCurvasFechadas(tracado, zebraAteORaio).flatMap(({ de, ate }) => [
    criarFita(tracado, { de, ate, esquerda: -meiaLargura - larguraDaZebra, direita: -meiaLargura, acima: 0.012 }),
    criarFita(tracado, { de, ate, esquerda: meiaLargura, direita: meiaLargura + larguraDaZebra, acima: 0.012 }),
  ]);
  const material = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  return new Mesh(mergeGeometries(pedacos), vestirDeSol(material, sombraLarga, {
    nome: 'zebra',
    uniformes: { uMeiaLargura: { value: meiaLargura }, uLarguraDaZebra: { value: larguraDaZebra } },
    declaraNoVertice: 'attribute vec2 pista;\nvarying vec2 vPista;',
    vertice: [['#include <begin_vertex>', '#include <begin_vertex>\nvPista = pista;']],
    declaraNoFragmento: 'varying vec2 vPista;\nuniform float uMeiaLargura;\nuniform float uLarguraDaZebra;',
    fragmento: [['#include <map_fragment>', PINTURA_DA_ZEBRA], ['#include <normal_fragment_maps>', DENTES_DA_ZEBRA]],
  }));
}

const PINTURA_DA_ZEBRA = /* glsl */`
float metros = vPista.y / 1.5;
float borda = clamp(fwidth(metros), 0.001, 1.0);
float vermelho = smoothstep(0.5 - borda, 0.5, abs(fract(metros * 0.5) - 0.5) * 2.0);
float naZebra = (abs(vPista.x) - uMeiaLargura) / uLarguraDaZebra;
diffuseColor.rgb = mix(vec3(0.74, 0.72, 0.68), vec3(0.6, 0.025, 0.02), vermelho);
diffuseColor.rgb *= 0.8 + 0.2 * smoothstep(0.0, 0.25, naZebra);
`;

// O dente: cada meio metro inclina a luz, como a zebra de verdade.
const DENTES_DA_ZEBRA = /* glsl */`
float dente = sin(vPista.y * 12.566) * 0.35 / (1.0 + length(vMundo - cameraPosition) * 0.06);
normal = normalize(normal + (viewMatrix * vec4(dente, 0.0, dente, 0.0)).xyz * 0.5);
`;

/** O asfalto de 300 x 120 m colado na reta da largada. Ali `s` é -z e `d` é x. */
function criarArea(area, relevoDoAsfalto, sombraLarga) {
  const [comprimento, largura] = [area.s[1] - area.s[0], area.d[1] - area.d[0]];
  const placa = new PlaneGeometry(largura, comprimento, 12, 30).rotateX(-Math.PI / 2);
  placa.translate((area.d[0] + area.d[1]) / 2, -0.004, -(area.s[0] + area.s[1]) / 2);
  const { position } = placa.attributes;
  const lugares = Float32Array.from({ length: position.count * 2 }, (_, i) => (i % 2 ? -position.getZ(i >> 1) : position.getX(i >> 1)));
  placa.setAttribute('pista', new BufferAttribute(lugares, 2));
  return new Mesh(placa, criarAsfaltoDaArea(relevoDoAsfalto, sombraLarga, area));
}
