"""Grava um arquivo .glb (glTF num arquivo so) com varias malhas, cada uma com uma parte por material.
Os materiais vao so com o nome: quem veste as malhas e o Unreal, pelo nome do encaixe.

So usa numpy.
"""
import json
import struct

import numpy as np

FLOAT, INTEIRO_DE_32 = 5126, 5125
PONTAS_DA_LISTA, PONTAS_DOS_INDICES = 34962, 34963


def cantos_sem_repetir(cantos):
    """Os cantos de triangulo iguais (mesmo ponto, normal e textura) viram um ponto so, e os triangulos apontam
    pra ele. Ate 25/11/2026 cada canto ia como ponto proprio e a avenida passou de 170 MB."""
    numeros = np.ascontiguousarray(cantos, dtype=np.float32)
    chave = numeros.view(np.dtype((np.void, numeros.itemsize * numeros.shape[1]))).ravel()
    _, primeiro, indices = np.unique(chave, return_index=True, return_inverse=True)
    return numeros[primeiro], indices.ravel()


class Gravador:
    """Junta os numeros de todas as malhas num bloco so e anota onde cada lista comeca."""

    def __init__(self):
        self.bloco = bytearray()
        self.texto = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": []}], "nodes": [], "meshes": [],
                      "materials": [], "accessors": [], "bufferViews": [], "buffers": []}
        self.numero_do_material = {}

    def guarda_a_lista(self, numeros, tipo, forma, alvo, com_limites=False):
        dados = np.ascontiguousarray(numeros, dtype=np.float32 if tipo == FLOAT else np.uint32)
        self.texto["bufferViews"].append({"buffer": 0, "byteOffset": len(self.bloco), "byteLength": dados.nbytes, "target": alvo})
        self.bloco += dados.tobytes()
        ficha = {"bufferView": len(self.texto["bufferViews"]) - 1, "componentType": tipo, "count": len(dados), "type": forma}
        if com_limites:
            ficha["min"], ficha["max"] = dados.min(axis=0).tolist(), dados.max(axis=0).tolist()
        self.texto["accessors"].append(ficha)
        return len(self.texto["accessors"]) - 1

    def material(self, nome):
        if nome not in self.numero_do_material:
            self.numero_do_material[nome] = len(self.texto["materials"])
            self.texto["materials"].append({"name": nome, "doubleSided": True})
        return self.numero_do_material[nome]

    def pedaco(self, parte):
        """Uma parte (um material so) como pedaco de malha, com os cantos iguais juntados num ponto so."""
        pontos, indices = cantos_sem_repetir(parte.cantos)
        return {"material": self.material(parte.material),
                "attributes": {"POSITION": self.guarda_a_lista(pontos[:, 0:3], FLOAT, "VEC3", PONTAS_DA_LISTA, com_limites=True),
                               "NORMAL": self.guarda_a_lista(pontos[:, 3:6], FLOAT, "VEC3", PONTAS_DA_LISTA),
                               "TEXCOORD_0": self.guarda_a_lista(pontos[:, 6:8], FLOAT, "VEC2", PONTAS_DA_LISTA)},
                "indices": self.guarda_a_lista(indices, INTEIRO_DE_32, "SCALAR", PONTAS_DOS_INDICES)}

    def poe_a_malha(self, nome, partes):
        self.texto["meshes"].append({"name": nome, "primitives": [self.pedaco(parte) for parte in partes]})
        self.texto["nodes"].append({"name": nome, "mesh": len(self.texto["meshes"]) - 1})
        self.texto["scenes"][0]["nodes"].append(len(self.texto["nodes"]) - 1)

    def grava(self, arquivo):
        self.texto["buffers"] = [{"byteLength": len(self.bloco)}]
        texto = json.dumps(self.texto, separators=(",", ":")).encode("utf-8")
        texto += b" " * (-len(texto) % 4)
        numeros = bytes(self.bloco) + b"\0" * (-len(self.bloco) % 4)
        tamanho = 12 + 8 + len(texto) + 8 + len(numeros)
        with open(arquivo, "wb") as saida:
            saida.write(struct.pack("<4sII", b"glTF", 2, tamanho))
            saida.write(struct.pack("<I4s", len(texto), b"JSON") + texto)
            saida.write(struct.pack("<I4s", len(numeros), b"BIN\0") + numeros)


def grava_as_malhas(arquivo, malhas):
    """malhas e {nome da malha: [partes]}; malha sem parte nenhuma fica de fora."""
    gravador = Gravador()
    for nome, partes in malhas.items():
        if partes:
            gravador.poe_a_malha(nome, partes)
    gravador.grava(arquivo)
    return len(gravador.texto["meshes"])


def le_os_pontos(arquivo):
    """Todos os pontos de um .glb, em metros nos eixos do glTF (pra medir uma peca que ja existe)."""
    with open(arquivo, "rb") as entrada:
        dados = entrada.read()
    tamanho_do_texto = struct.unpack_from("<I", dados, 12)[0]
    texto = json.loads(dados[20:20 + tamanho_do_texto])
    numeros = dados[20 + tamanho_do_texto + 8:]
    pontos = []
    for malha in texto["meshes"]:
        for pedaco in malha["primitives"]:
            ficha = texto["accessors"][pedaco["attributes"]["POSITION"]]
            trecho = texto["bufferViews"][ficha["bufferView"]]
            comeco = trecho.get("byteOffset", 0) + ficha.get("byteOffset", 0)
            pontos.append(np.frombuffer(numeros, np.float32, ficha["count"] * 3, comeco).reshape(-1, 3))
    return np.vstack(pontos).astype(np.float64)
