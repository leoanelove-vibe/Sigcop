"""
Módulo de Regras de Negócio e Cálculos - SIGCOP
Gestão de Contratos, Prazos e Vigências (Lei nº 14.133/2021)
"""

from datetime import date, datetime, timedelta
from typing import Dict, Any, Union, Set


def calcular_pascoa(ano: int) -> date:
    """Calcula a data do Domingo de Páscoa pelo algoritmo de Meeus/Jones/Butcher."""
    a = ano % 19
    b = ano // 100
    c = ano % 100
    d = b // 4
    e = b % 4
    f = (b + 8) // 25
    g = (b - f + 1) // 3
    h = (19 * a + b - d - g + 15) % 30
    i = c // 4
    k = c % 4
    l = (32 + 2 * e + 2 * i - h - k) % 7
    m = (a + 11 * h + 22 * l) // 451
    mes = (h + l - 7 * m + 114) // 31
    dia = ((h + l - 7 * m + 114) % 31) + 1
    return date(ano, mes, dia)


def obter_feriados_nacionais_brasil(ano: int) -> Set[date]:
    """
    Retorna o conjunto de feriados nacionais brasileiros oficiais (fixos e móveis)
    incluindo o Dia Nacional de Zumbi e da Consciência Negra (Lei nº 14.759/2023).
    """
    pascoa = calcular_pascoa(ano)
    
    # Feriados móveis baseados na Páscoa
    segunda_carnaval = pascoa - timedelta(days=48)
    terca_carnaval = pascoa - timedelta(days=47)
    sexta_santa = pascoa - timedelta(days=2)
    corpus_christi = pascoa + timedelta(days=60)
    
    feriados = {
        date(ano, 1, 1),    # Confraternização Universal
        segunda_carnaval,   # Carnaval (Ponto Facultativo / Feriado bancário)
        terca_carnaval,     # Carnaval
        sexta_santa,        # Paixão de Cristo (Sexta-feira Santa)
        date(ano, 4, 21),   # Tiradentes
        date(ano, 5, 1),    # Dia Mundial do Trabalho
        corpus_christi,     # Corpus Christi
        date(ano, 9, 7),    # Independência do Brasil
        date(ano, 10, 12),  # Nossa Senhora Aparecida (Padroeira do Brasil)
        date(ano, 11, 2),   # Finados
        date(ano, 11, 15),  # Proclamação da República
        date(ano, 11, 20),  # Dia Nacional de Zumbi e da Consciência Negra (Lei 14.759)
        date(ano, 12, 25),  # Natal
    }
    return feriados


def _converter_para_data(valor: Union[str, date, datetime]) -> date:
    """Converte strings (YYYY-MM-DD ou DD/MM/YYYY) e datetimes em date."""
    if isinstance(valor, datetime):
        return valor.date()
    if isinstance(valor, date):
        return valor
    if isinstance(valor, str):
        valor = valor.strip()
        if "/" in valor:
            return datetime.strptime(valor, "%d/%m/%Y").date()
        return datetime.strptime(valor, "%Y-%m-%d").date()
    raise ValueError(f"Formato de data inválido: {valor}")


# =============================================================================
# 1. FUNÇÃO: AVALIAR VENCIMENTO DO CONTRATO
# =============================================================================
def avaliar_vencimento_contrato(
    data_fim_vigencia: Union[str, date, datetime],
    data_referencia: Union[str, date, datetime] = None
) -> Dict[str, Any]:
    """
    Avalia a vigência de um contrato público segundo as regras do semáforo:
    - Verde: Faltam mais de 90 dias para o vencimento.
    - Amarelo: Faltam entre 30 e 90 dias (Alerta de Prorrogação/Nova Licitação).
    - Vermelho: Faltam menos de 30 dias ou já Vencido.
    """
    fim = _converter_para_data(data_fim_vigencia)
    hoje = _converter_para_data(data_referencia) if data_referencia else date.today()
    
    dias_restantes = (fim - hoje).days

    if dias_restantes < 0:
        cor = "Vermelho"
        status_texto = f"Vencido há {abs(dias_restantes)} dia(s)"
        acao_sugerida = (
            "AÇÃO URGENTE / CRÍTICA: Contrato expirado. Instaurar apuração "
            "ou contratação emergencial/novo processo com máxima prioridade."
        )
    elif dias_restantes < 30:
        cor = "Vermelho"
        status_texto = f"Crítico: Vence em {dias_restantes} dia(s)"
        acao_sugerida = (
            "AÇÃO IMEDIATA: Menos de 30 dias restantes. Cobrar assinatura de aditivo "
            "já aprovado ou concluir homologação de novo processo licitatório."
        )
    elif dias_restantes <= 90:
        cor = "Amarelo"
        status_texto = f"Atenção: Vence em {dias_restantes} dias"
        acao_sugerida = (
            "Iniciar formalização do Termo Aditivo de Prorrogação de Vigência "
            "(art. 107 da Lei 14.133/21) ou autuar nova contratação para substituição."
        )
    else:
        cor = "Verde"
        status_texto = f"Regular: Vence em {dias_restantes} dias"
        acao_sugerida = "Contrato em plena vigência regular. Manter acompanhamento fiscal de rotina."

    return {
        "data_fim_vigencia": fim.strftime("%d/%m/%Y"),
        "dias_restantes": dias_restantes,
        "cor_alerta": cor,
        "status_texto": status_texto,
        "acao_sugerida": acao_sugerida,
    }


# =============================================================================
# 2. FUNÇÃO: CALCULAR DIAS ÚTEIS (SEM FINS DE SEMANA E SEM FERIADOS)
# =============================================================================
def calcular_tempo_dias_uteis(
    data_recebimento: Union[str, date, datetime],
    data_conclusao: Union[str, date, datetime] = None
) -> int:
    """
    Calcula a quantidade de dias úteis entre a data de recebimento e de conclusão,
    desconsiderando Sábados, Domingos e todos os Feriados Nacionais Brasileiros.
    """
    inicio = _converter_para_data(data_recebimento)
    fim = _converter_para_data(data_conclusao) if data_conclusao else date.today()

    if fim < inicio:
        return 0

    # Cache de feriados por ano abrangido no período
    anos_periodo = range(inicio.year, fim.year + 1)
    feriados: Set[date] = set()
    for ano in anos_periodo:
        feriados.update(obter_feriados_nacionais_brasil(ano))

    dias_uteis = 0
    atual = inicio

    while atual <= fim:
        # weekday(): 0 = Segunda-feira ... 4 = Sexta-feira | 5 = Sábado, 6 = Domingo
        is_fim_de_semana = atual.weekday() >= 5
        is_feriado = atual in feriados

        if not is_fim_de_semana and not is_feriado:
            dias_uteis += 1

        atual += timedelta(days=1)

    return dias_uteis


# =============================================================================
# 3. FUNÇÃO: VERIFICAR STATUS DO PRAZO DO PROCESSO
# =============================================================================
def verificar_status_prazo_processo(
    data_prevista: Union[str, date, datetime],
    data_conclusao: Union[str, date, datetime] = None
) -> Dict[str, Any]:
    """
    Compara a data de conclusão (ou data atual, se em andamento) com a data prevista:
    - Retorna "Dentro do Prazo" ou "Fora do Prazo com X dias de atraso".
    """
    prevista = _converter_para_data(data_prevista)
    conclusao_ou_hoje = _converter_para_data(data_conclusao) if data_conclusao else date.today()
    foi_concluido = data_conclusao is not None

    diferenca_dias = (conclusao_ou_hoje - prevista).days

    if diferenca_dias <= 0:
        status = "Dentro do Prazo"
        dias_atraso = 0
        mensagem = (
            f"Processo {'concluído' if foi_concluido else 'em andamento'} dentro do prazo "
            f"({abs(diferenca_dias)} dia(s) de margem/antecipação)."
        )
    else:
        dias_atraso = diferenca_dias
        status = f"Fora do Prazo com {dias_atraso} dias de atraso"
        mensagem = (
            f"Processo {'concluído fora do prazo' if foi_concluido else 'em andamento com atraso'} "
            f"com {dias_atraso} dia(s) além da data prevista."
        )

    return {
        "status": status,
        "dentro_do_prazo": diferenca_dias <= 0,
        "dias_atraso": dias_atraso,
        "data_prevista": prevista.strftime("%d/%m/%Y"),
        "data_referencia": conclusao_ou_hoje.strftime("%d/%m/%Y"),
        "mensagem": mensagem,
    }


# =============================================================================
# EXEMPLO DE EXECUÇÃO / TESTES
# =============================================================================
if __name__ == "__main__":
    print("=== TESTE 1: AVALIAÇÃO DE VENCIMENTO DO CONTRATO ===")
    contrato_teste = avaliar_vencimento_contrato("2026-11-15", data_referencia="2026-10-06")
    print(contrato_teste)

    print("\n=== TESTE 2: CÁLCULO DE DIAS ÚTEIS COM FERIADOS ===")
    dias = calcular_tempo_dias_uteis("2026-10-01", "2026-10-20")
    print(f"Dias úteis entre 01/10/2026 e 20/10/2026: {dias} dias úteis (descontado Feriado 12/10).")

    print("\n=== TESTE 3: STATUS DO PRAZO ===")
    prazo_ok = verificar_status_prazo_processo("2026-10-25", "2026-10-20")
    print("Caso 1 (No prazo):", prazo_ok["status"])

    prazo_atrasado = verificar_status_prazo_processo("2026-10-10", "2026-10-18")
    print("Caso 2 (Atrasado):", prazo_atrasado["status"])
