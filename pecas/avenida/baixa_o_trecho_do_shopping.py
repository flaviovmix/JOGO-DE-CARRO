"""Baixa uma vez, do OpenStreetMap, TUDO o que o mapa tem do trecho do BarraShopping (do Promoinfo Barra à estação
Riviera do BRT) e guarda em dados-do-mapa/trecho-do-shopping.json, com todas as marcas de cada coisa.

O resto da avenida usa os recortes dos outros baixa_*.py; aqui o detalhe é maior: vaga, corredor de estacionamento,
mão da rua, viaduto, cancela, árvore, loja.

    python -I -X utf8 pecas/avenida/baixa_a_avenida.py              (antes, uma vez: a rota)
    python -I -X utf8 pecas/avenida/baixa_o_trecho_do_shopping.py

Mapa: © colaboradores do OpenStreetMap. Só usa a biblioteca padrão.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from baixa_a_avenida import PASTA, confere_ponto  # noqa: E402
from baixa_os_predios import guardada  # noqa: E402

SAIDA = PASTA / "trecho-do-shopping.json"
SUL, NORTE = -23.0062, -22.9945      # uns 650 m de cada lado da avenida
CAIXAS = tuple((SUL, oeste, NORTE, leste) for oeste, leste in ((-43.3835, -43.3720), (-43.3720, -43.3610), (-43.3610, -43.3500), (-43.3500, -43.3390)))
TAMANHO_DA_MARCA = 90               # letras: texto maior que isso não é nome de nada


def pergunta_da_caixa(caixa):
    lados = ",".join(f"{valor:.5f}" for valor in caixa)
    return f"[out:json][timeout:170];nwr({lados});out geom;"         # inteiro: cortado na caixa, o prédio da emenda perdia cantos


def ponto_conferido(ponto):
    if ponto is None:
        return None
    confere_ponto(ponto["lon"], ponto["lat"])
    return [round(ponto["lon"], 7), round(ponto["lat"], 7)]


def desenho_do(elemento):
    """O desenho de um caminho (ou do membro de uma relação); ponto sem lugar sai."""
    return [ponto for ponto in map(ponto_conferido, elemento.get("geometry") or []) if ponto]


def marcas_do(elemento):
    return {str(chave)[:60]: str(valor)[:TAMANHO_DA_MARCA] for chave, valor in elemento.get("tags", {}).items()}


def arruma(elemento):
    """Um elemento do Overpass no feitio curto daqui, ou None quando ele não diz nada."""
    marcas = marcas_do(elemento)
    if not marcas:
        return None
    curto = {"tipo": elemento["type"], "id": int(elemento["id"]), "marcas": marcas}
    if elemento["type"] == "node":
        return {**curto, "desenho": [ponto_conferido(elemento)]}
    if elemento["type"] == "way":
        desenho = desenho_do(elemento)
        return {**curto, "desenho": desenho} if desenho else None
    membros = [{"papel": str(membro.get("role", ""))[:20], "desenho": desenho_do(membro)} for membro in elemento.get("members", []) if membro.get("type") == "way"]
    membros = [membro for membro in membros if len(membro["desenho"]) > 1]
    return {**curto, "membros": membros} if membros else None


def main():
    achados = {}
    for numero, caixa in enumerate(CAIXAS, start=1):
        resposta = guardada(PASTA / "trecho-partes" / f"{numero:02d}.json", pergunta_da_caixa(caixa))
        for elemento in resposta.get("elements", []):
            curto = arruma(elemento)
            chave = (elemento["type"], elemento["id"])
            if curto:
                achados[chave] = curto
        print(f"  pedaço {numero} de {len(CAIXAS)}: {len(achados)} coisas até aqui", flush=True)
    SAIDA.write_text(json.dumps(list(achados.values()), ensure_ascii=False), encoding="utf-8")
    print(f"{SAIDA.name}: {SAIDA.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
