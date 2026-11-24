"""Roda DENTRO do editor, com o jogo ligado (foto.py start): um piloto de teste dá a volta na pista sozinho,
seguindo o meio dela, freando antes das curvas pela medida de cada uma. Prova que a pista inteira dá pra
andar com o carro esportivo e mede como ele andou.

    python -I editor.py run piloto.py <nome> [aderência = 0.9]

'aderência' é quanto o piloto confia no pneu: a velocidade de cada curva é a raiz de aderência x g x raio.
Volta pro terminal na hora; o piloto segue sozinho e, quando a volta fecha (ou passam 240 s), grava em
D:/UNREAL/pista-de-teste-do-carro/saida:
  volta-<nome>.txt    o resumo (tempo, velocidade, quanto saiu do meio, rodas no ar, quadros por segundo)
  volta-<nome>.json   uma anotação a cada quarto de segundo
  volta-<nome>-N.png  seis fotos da câmera do carro ao longo da volta

Molde: o piloto da pista do Kaco (MUNDO-DO-KACO/unreal/pista-do-curso/da_a_volta.py).
"""
import json
import math
import re
import sys
from pathlib import Path

import unreal

from pista_de_teste import descricao_da_pista

SAIDA = Path("D:/UNREAL/pista-de-teste-do-carro/saida")
NOME_SEGURO = re.compile(r"^[a-z0-9-]{1,40}$")
GRAVIDADE = 9.8
VELOCIDADE_MAXIMA = 70.0            # m/s (252 km/h): na reta o carro vai até onde ele aguentar
FREIO_QUE_O_PILOTO_CONTA = 6.0      # m/s² na conta de onde começar a frear
VOLANTE_TODO_EM_GRAUS = 30.0
OLHA_A_FRENTE_POR_SEGUNDO = 0.7     # quanto mais rápido, mais longe ele mira (em segundos de estrada)
OLHA_A_FRENTE_NO_MINIMO = 8.0       # m
TEMPO_MAXIMO = 240.0
ESPERA_O_CARRO_ATE = 60.0
INTERVALO_DA_ANOTACAO = 0.25
FOTOS_EM = (0.10, 0.28, 0.36, 0.52, 0.70, 0.92)    # fração da volta: reta, curva aberta, grampo, lombada, curva longa, descida


def mundo_do_jogo():
    return unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_game_world()


def velocidade_de_cada_ponto(raios, metros_por_ponto, aderencia):
    """Até onde dá pra ir em cada ponto: o limite da curva e, antes dela, o quanto ainda dá pra frear a tempo.
    A volta é fechada, por isso a conta de trás pra frente roda duas vezes."""
    limite = [min(VELOCIDADE_MAXIMA, math.sqrt(aderencia * GRAVIDADE * raio)) for raio in raios]
    quantos = len(limite)
    for _ in range(2):
        for i in range(quantos - 1, -1, -1):
            seguinte = limite[(i + 1) % quantos]
            limite[i] = min(limite[i], math.sqrt(seguinte ** 2 + 2 * FREIO_QUE_O_PILOTO_CONTA * metros_por_ponto))
    return limite


class Piloto:
    def __init__(self, nome, aderencia):
        pista = descricao_da_pista()
        self.nome, self.meio = nome, pista["meio"]
        self.metros_por_ponto = pista["voltaEmMetros"] / len(self.meio)
        self.velocidade_boa = velocidade_de_cada_ponto(pista["raioEmMetros"], self.metros_por_ponto, aderencia)
        self.mundo = mundo_do_jogo()
        self.carro = unreal.GameplayStatics.get_player_pawn(self.mundo, 0) if self.mundo else None
        if self.carro is None:
            raise LookupError("o carro ainda não nasceu")
        self.movimento = self.carro.get_component_by_class(unreal.ChaosWheeledVehicleMovementComponent)
        self.tira_o_jogador_do_volante()
        self.ponto = self.ponto_mais_perto(range(len(self.meio)))
        self.pontos_andados, self.passado, self.proxima_anotacao = 0, 0.0, 0.0
        self.anotacoes, self.fotos_que_faltam, self.volta_do_relogio = [], list(FOTOS_EM), None

    def tira_o_jogador_do_volante(self):
        """Com controle de Xbox ligado, a alavanca parada manda um valor miúdo por cima do piloto (Kaco, 14/11/2026)."""
        controle = unreal.GameplayStatics.get_player_controller(self.mundo, 0)
        self.carro.disable_input(controle)
        # as fotos da volta saem pela câmera do carro, mesmo que uma foto parada tenha trocado a vista antes
        # (24/11/2026: as seis da primeira volta saíram pela câmera da área de derrapar)
        controle.set_view_target_with_blend(self.carro, 0.0)

    def ponto_mais_perto(self, candidatos):
        lugar = self.carro.get_actor_location()
        return min(candidatos, key=lambda i: (self.meio[i][0] - lugar.x) ** 2 + (self.meio[i][1] - lugar.y) ** 2)

    def avanca_o_ponto(self):
        """Só procura pra frente, numa janela curta: a pista passa perto dela mesma no grampo."""
        janela = [(self.ponto + passo) % len(self.meio) for passo in range(0, 30)]
        novo = self.ponto_mais_perto(janela)
        self.pontos_andados += (novo - self.ponto) % len(self.meio)
        self.ponto = novo

    def velocidade(self):
        return self.movimento.get_forward_speed() / 100.0      # m/s

    def erro_de_rumo(self):
        """Quantos graus o carro precisa virar pra apontar pro ponto lá na frente (direita = positivo)."""
        metros = max(OLHA_A_FRENTE_NO_MINIMO, self.velocidade() * OLHA_A_FRENTE_POR_SEGUNDO)
        alvo = self.meio[(self.ponto + round(metros / self.metros_por_ponto)) % len(self.meio)]
        lugar = self.carro.get_actor_location()
        rumo_pedido = math.degrees(math.atan2(alvo[1] - lugar.y, alvo[0] - lugar.x))
        return (rumo_pedido - self.carro.get_actor_rotation().yaw + 180) % 360 - 180

    def dirige(self):
        alvo = self.velocidade_boa[(self.ponto + 3) % len(self.meio)]
        sobra = self.velocidade() - alvo
        self.movimento.set_steering_input(max(-1.0, min(1.0, self.erro_de_rumo() / VOLANTE_TODO_EM_GRAUS)))
        self.movimento.set_throttle_input(1.0 if sobra < -1.0 else 0.0)
        self.movimento.set_brake_input(max(0.0, min(1.0, sobra / 5.0)))

    def fora_do_meio(self):
        lugar, meio = self.carro.get_actor_location(), self.meio[self.ponto]
        return math.hypot(lugar.x - meio[0], lugar.y - meio[1]) / 100.0

    def anota(self, delta):
        giro, rodas = self.carro.get_actor_rotation(), self.movimento.get_editor_property("wheels")
        self.anotacoes.append({
            "t": round(self.passado, 2), "quadros_por_s": round(1 / delta, 1) if delta else None,
            "volta": round(self.pontos_andados / len(self.meio), 3), "km_h": round(self.velocidade() * 3.6, 1),
            "alvo_km_h": round(self.velocidade_boa[self.ponto] * 3.6, 1), "fora_do_meio_m": round(self.fora_do_meio(), 2),
            "z": round(self.carro.get_actor_location().z, 1), "inclina_lado": round(giro.roll, 1),
            "inclina_frente": round(giro.pitch, 1), "marcha": self.movimento.get_current_gear(),
            "no_ar": sum(1 for roda in rodas if roda.is_in_air())})

    def fotografa_se_chegou(self):
        if self.fotos_que_faltam and self.pontos_andados / len(self.meio) >= self.fotos_que_faltam[0]:
            numero = len(FOTOS_EM) - len(self.fotos_que_faltam) + 1
            self.fotos_que_faltam.pop(0)
            unreal.SystemLibrary.execute_console_command(
                self.mundo, f"HighResShot 1600x900 filename={SAIDA.as_posix()}/volta-{self.nome}-{numero}")

    def a_cada_quadro(self, delta):
        try:
            self.passado += delta
            self.avanca_o_ponto()
            self.dirige()
            self.fotografa_se_chegou()
            if self.passado >= self.proxima_anotacao:
                self.anota(delta)
                self.proxima_anotacao += INTERVALO_DA_ANOTACAO
            if self.pontos_andados >= len(self.meio):
                self.termina("fechou a volta")
            elif self.passado >= TEMPO_MAXIMO:
                self.termina("o tempo acabou")
        except Exception as erro:              # o carro sumiu ou o jogo parou no meio
            self.termina(f"parou com erro: {erro!r}")

    def termina(self, como):
        unreal.unregister_slate_post_tick_callback(self.volta_do_relogio)
        try:
            self.movimento.set_throttle_input(0.0)
            self.movimento.set_brake_input(1.0)
        except Exception:
            pass
        (SAIDA / f"volta-{self.nome}.json").write_text(json.dumps(self.anotacoes), encoding="utf-8")
        (SAIDA / f"volta-{self.nome}.txt").write_text(self.resumo(como), encoding="utf-8")

    def resumo(self, como):
        andando = [a for a in self.anotacoes if a["t"] > 2] or self.anotacoes or [{}]
        quadros = sorted(a["quadros_por_s"] for a in andando if a.get("quadros_por_s"))
        return "\n".join([
            f"{como} em {self.passado:.1f} s; andou {self.pontos_andados / len(self.meio):.2f} de volta",
            f"velocidade: média {sum(a.get('km_h', 0) for a in andando) / len(andando):.0f} km/h, "
            f"máxima {max(a.get('km_h', 0) for a in andando):.0f}",
            f"saiu do meio no máximo {max(a.get('fora_do_meio_m', 0) for a in andando):.1f} m (a pista tem 7 m de cada lado)",
            f"inclinou de lado no máximo {max(abs(a.get('inclina_lado', 0)) for a in andando):.1f} graus",
            f"anotações com roda no ar: {sum(1 for a in andando if a.get('no_ar'))} de {len(andando)}",
            f"quadros por segundo: mediana {quadros[len(quadros) // 2] if quadros else '?'}, pior {quadros[0] if quadros else '?'}"])


class Largada:
    """Espera o carro nascer e só então entrega o volante ao piloto."""

    def __init__(self, nome, aderencia):
        self.nome, self.aderencia, self.esperou, self.volta_do_relogio = nome, aderencia, 0.0, None

    def a_cada_quadro(self, delta):
        self.esperou += delta
        try:
            piloto = Piloto(self.nome, self.aderencia)
        except LookupError as erro:
            if self.esperou > ESPERA_O_CARRO_ATE:
                unreal.unregister_slate_post_tick_callback(self.volta_do_relogio)
                (SAIDA / f"volta-{self.nome}.txt").write_text(f"ERRO: {erro}", encoding="utf-8")
            return
        unreal.unregister_slate_post_tick_callback(self.volta_do_relogio)
        piloto.volta_do_relogio = unreal.register_slate_post_tick_callback(piloto.a_cada_quadro)


def main():
    nome = sys.argv[1] if len(sys.argv) > 1 else "teste"
    if not NOME_SEGURO.match(nome):
        raise ValueError("nome só com letras minúsculas, números e hífen")
    aderencia = float(sys.argv[2]) if len(sys.argv) > 2 else 0.9
    if not 0.2 <= aderencia <= 2.0:
        raise ValueError("aderência entre 0.2 e 2.0")
    SAIDA.mkdir(parents=True, exist_ok=True)
    (SAIDA / f"volta-{nome}.txt").unlink(missing_ok=True)
    largada = Largada(nome, aderencia)
    largada.volta_do_relogio = unreal.register_slate_post_tick_callback(largada.a_cada_quadro)
    print(f"piloto na largada; o resumo sai em {SAIDA.as_posix()}/volta-{nome}.txt")


main()
