"""Roda DENTRO do editor (python -I editor.py run faz-os-materiais.py): os quatro materiais da pista, vestidos
nas malhas.

  M_Estrada         asfalto lido pelo lugar no mundo (6 m por textura), faixa branca nas bordas e a largada
                    quadriculada no começo da volta (a malha guarda u = metros andados e v = de borda a borda)
  M_Zebra           listras vermelhas e brancas de 2 m
  M_Grama           grama em dois tamanhos misturados e a mancha grande por cima, pra não virar xadrez de longe
  M_AreaDeDerrapar  asfalto mais claro, dois círculos pintados pra girar em volta e a linha amarela do zigue-zague

A pintura (faixa, quadriculado, listra, círculo) vai em código de sombreador dentro do material: lê como
uma lista de "se está aqui, pinta assim".
"""
import unreal

from pista_de_teste import PASTA_DAS_TEXTURAS, PASTA_DOS_MATERIAIS, malha
from material_builder import add_node, connect, connect_to_material, finish_material, fresh_material

PROPRIEDADE = unreal.MaterialProperty

PINTA_A_ESTRADA = """
float3 cor = Base;
float borda = min(UV.y, 1.0 - UV.y);
if (borda > 0.006 && borda < 0.024) cor = float3(0.80, 0.80, 0.77);
if (UV.x < 1.6) {
    float casa = floor(UV.x / 0.4) + floor(UV.y * 35.0);
    cor = (fmod(casa, 2.0) < 1.0) ? float3(0.85, 0.85, 0.85) : float3(0.03, 0.03, 0.03);
}
return cor;
"""

PINTA_A_ZEBRA = """
return (fmod(floor(UV.x / 2.0), 2.0) < 1.0) ? float3(0.55, 0.04, 0.03) : float3(0.82, 0.82, 0.80);
"""

PINTA_A_GRAMA = """
return lerp(Perto, Longe, 0.35) * (0.75 + 0.5 * Mancha.r);
"""

# Lugares em centímetros. A linha amarela passa embaixo dos cones do zigue-zague (CONES_EM_FILA do
# pecas/faz_a_pista.py); os dois círculos ficam num canto livre da área, longe da roda de cones.
PINTA_A_AREA = """
float3 cor = Base * 1.1;
float2 p = Lugar.xy;
float meio_dos_circulos = length(p - float2(22000.0, -9500.0));
if (abs(meio_dos_circulos - 1500.0) < 12.0 || abs(meio_dos_circulos - 3000.0) < 12.0) cor = float3(0.85, 0.85, 0.80);
bool na_linha_dos_cones = abs(p.y + 4500.0) < 10.0 && p.x > 18000.0 && p.x < 42000.0;
if (na_linha_dos_cones && fmod(p.x, 400.0) < 250.0) cor = float3(0.80, 0.62, 0.05);
return cor;
"""


def codigo(material, nome, texto, entradas, coluna, linha):
    """Um nó de código de sombreador que devolve uma cor (três números), com as entradas pelo nome."""
    no = add_node(material, unreal.MaterialExpressionCustom, coluna, linha, code=texto, description=nome,
                  output_type=unreal.CustomMaterialOutputType.CMOT_FLOAT3)
    pinos = []
    for nome_da_entrada in entradas:
        pino = unreal.CustomInput()
        pino.set_editor_property("input_name", nome_da_entrada)
        pinos.append(pino)
    no.set_editor_property("inputs", pinos)
    return no


def lugar_no_mundo(material, coluna, linha):
    return add_node(material, unreal.MaterialExpressionWorldPosition, coluna, linha)


def textura_pelo_mundo(material, nome_da_textura, centimetros_por_textura, coluna, linha):
    """A textura repetida pelo chão a cada tantos centímetros, sem depender da malha."""
    lugar = lugar_no_mundo(material, coluna + 3, linha)
    plano = add_node(material, unreal.MaterialExpressionComponentMask, coluna + 2, linha, r=True, g=True, b=False, a=False)
    escala = add_node(material, unreal.MaterialExpressionDivide, coluna + 1, linha, const_b=centimetros_por_textura)
    leitura = add_node(material, unreal.MaterialExpressionTextureSample, coluna, linha,
                       texture=unreal.load_asset(f"{PASTA_DAS_TEXTURAS}/{nome_da_textura}"))
    connect(lugar, "", plano, "")
    connect(plano, "", escala, "A")
    connect(escala, "", leitura, "UVs")
    return leitura


def numero(material, valor, coluna, linha):
    return add_node(material, unreal.MaterialExpressionConstant, coluna, linha, r=valor)


def termina(material, cor, aspereza, nome_da_malha):
    connect_to_material(cor, "", PROPRIEDADE.MP_BASE_COLOR)
    connect_to_material(numero(material, aspereza, 1, 2), "", PROPRIEDADE.MP_ROUGHNESS)
    finish_material(material)
    peca = malha(nome_da_malha)
    peca.set_material(0, material)
    unreal.EditorAssetLibrary.save_loaded_asset(peca, only_if_is_dirty=False)
    print(f"{material.get_name()} vestido em {nome_da_malha}")


def faz_a_estrada():
    material = fresh_material(PASTA_DOS_MATERIAIS, "M_Estrada")
    asfalto = textura_pelo_mundo(material, "asfalto", 600.0, 2, 0)
    na_malha = add_node(material, unreal.MaterialExpressionTextureCoordinate, 2, 1)
    pinta = codigo(material, "PintaAEstrada", PINTA_A_ESTRADA, ("Base", "UV"), 1, 0)
    connect(asfalto, "RGB", pinta, "Base")
    connect(na_malha, "", pinta, "UV")
    termina(material, pinta, 0.72, "estrada")


def faz_a_zebra():
    material = fresh_material(PASTA_DOS_MATERIAIS, "M_Zebra")
    na_malha = add_node(material, unreal.MaterialExpressionTextureCoordinate, 2, 0)
    pinta = codigo(material, "PintaAZebra", PINTA_A_ZEBRA, ("UV",), 1, 0)
    connect(na_malha, "", pinta, "UV")
    termina(material, pinta, 0.5, "zebra")


def faz_a_grama():
    material = fresh_material(PASTA_DOS_MATERIAIS, "M_Grama")
    perto = textura_pelo_mundo(material, "grama", 500.0, 2, 0)
    longe = textura_pelo_mundo(material, "grama", 2300.0, 2, 1)
    mancha = textura_pelo_mundo(material, "mancha-grande", 40000.0, 2, 2)
    pinta = codigo(material, "PintaAGrama", PINTA_A_GRAMA, ("Perto", "Longe", "Mancha"), 1, 0)
    connect(perto, "RGB", pinta, "Perto")
    connect(longe, "RGB", pinta, "Longe")
    connect(mancha, "RGB", pinta, "Mancha")
    termina(material, pinta, 0.95, "chao")


def faz_a_area_de_derrapar():
    material = fresh_material(PASTA_DOS_MATERIAIS, "M_AreaDeDerrapar")
    asfalto = textura_pelo_mundo(material, "asfalto", 600.0, 2, 0)
    lugar = lugar_no_mundo(material, 2, 1)
    pinta = codigo(material, "PintaAArea", PINTA_A_AREA, ("Base", "Lugar"), 1, 0)
    connect(asfalto, "RGB", pinta, "Base")
    connect(lugar, "", pinta, "Lugar")
    termina(material, pinta, 0.68, "area-de-derrapar")


def main():
    faz_a_estrada()
    faz_a_zebra()
    faz_a_grama()
    faz_a_area_de_derrapar()


main()
