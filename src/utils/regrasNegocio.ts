/**
 * Módulo de Regras de Negócio e Cálculos - SIGCOP (TypeScript / JavaScript)
 * Gestão de Contratos, Prazos e Vigências (Lei nº 14.133/2021)
 */

export interface AvaliacaoContrato {
  dataFimVigencia: string;
  diasRestantes: number;
  corAlerta: 'Verde' | 'Amarelo' | 'Vermelho';
  statusTexto: string;
  acaoSugerida: string;
}

export interface StatusPrazoResultado {
  status: 'Dentro do Prazo' | string;
  dentroDoPrazo: boolean;
  diasAtraso: number;
  dataPrevista: string;
  dataReferencia: string;
  mensagem: string;
}

/**
 * 1. Avalia o vencimento de um contrato e retorna dias restantes, cor do alerta e ação sugerida.
 */
export function avaliarVencimentoContrato(
  dataFimVigenciaStr: string,
  dataReferenciaStr?: string
): AvaliacaoContrato {
  const hoje = dataReferenciaStr ? new Date(dataReferenciaStr + 'T00:00:00') : new Date();
  hoje.setHours(0, 0, 0, 0);

  const fim = new Date(dataFimVigenciaStr + 'T00:00:00');
  const diffMs = fim.getTime() - hoje.getTime();
  const diasRestantes = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  let cor: 'Verde' | 'Amarelo' | 'Vermelho';
  let statusTexto: string;
  let acaoSugerida: string;

  if (diasRestantes < 0) {
    cor = 'Vermelho';
    statusTexto = `Vencido há ${Math.abs(diasRestantes)} dia(s)`;
    acaoSugerida =
      'AÇÃO URGENTE / CRÍTICA: Contrato expirado. Instaurar apuração ou nova contratação/dispensa emergencial imediata.';
  } else if (diasRestantes < 30) {
    cor = 'Vermelho';
    statusTexto = `Crítico: Vence em ${diasRestantes} dia(s)`;
    acaoSugerida =
      'AÇÃO IMEDIATA: Menos de 30 dias restantes. Cobrar assinatura de aditivo ou concluir homologação de novo processo licitatório.';
  } else if (diasRestantes <= 90) {
    cor = 'Amarelo';
    statusTexto = `Atenção: Vence em ${diasRestantes} dias`;
    acaoSugerida =
      'Iniciar formalização do Termo Aditivo de Prorrogação de Vigência (art. 107 da Lei 14.133/21) ou autuar novo processo licitatório.';
  } else {
    cor = 'Verde';
    statusTexto = `Regular: Vence em ${diasRestantes} dias`;
    acaoSugerida =
      'Contrato em plena vigência regular. Manter acompanhamento fiscal de rotina.';
  }

  return {
    dataFimVigencia: dataFimVigenciaStr,
    diasRestantes,
    corAlerta: cor,
    statusTexto,
    acaoSugerida,
  };
}

/**
 * Algoritmo da Páscoa para cálculo dos feriados móveis brasileiros
 */
function calcularPascoa(ano: number): Date {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31) - 1; // 0-indexed (2=Março, 3=Abril)
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(ano, mes, dia);
}

/**
 * Retorna o conjunto de feriados nacionais brasileiros (fixos + móveis) para o ano especificado.
 */
export function obterFeriadosNacionais(ano: number): Set<string> {
  const formatISO = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  const pascoa = calcularPascoa(ano);

  const addDias = (base: Date, dias: number) => {
    const res = new Date(base);
    res.setDate(res.getDate() + dias);
    return res;
  };

  const segundaCarnaval = addDias(pascoa, -48);
  const tercaCarnaval = addDias(pascoa, -47);
  const sextaSanta = addDias(pascoa, -2);
  const corpusChristi = addDias(pascoa, 60);

  const feriados = new Set<string>([
    `${ano}-01-01`, // Confraternização Universal
    formatISO(segundaCarnaval), // Carnaval
    formatISO(tercaCarnaval), // Carnaval
    formatISO(sextaSanta), // Sexta-feira Santa
    `${ano}-04-21`, // Tiradentes
    `${ano}-05-01`, // Dia do Trabalho
    formatISO(corpusChristi), // Corpus Christi
    `${ano}-09-07`, // Independência do Brasil
    `${ano}-10-12`, // Nossa Senhora Aparecida
    `${ano}-11-02`, // Finados
    `${ano}-11-15`, // Proclamação da República
    `${ano}-11-20`, // Dia da Consciência Negra (Lei nº 14.759/2023)
    `${ano}-12-25`, // Natal
  ]);

  return feriados;
}

/**
 * 2. Calcula o tempo de atendimento da demanda em DIAS ÚTEIS (desconsiderando finais de semana e feriados)
 */
export function calcularTempoDiasUteis(
  dataRecebimentoStr: string,
  dataConclusaoStr?: string
): number {
  if (!dataRecebimentoStr) return 0;

  const inicio = new Date(dataRecebimentoStr + 'T00:00:00');
  const fim = dataConclusaoStr ? new Date(dataConclusaoStr + 'T00:00:00') : new Date();
  fim.setHours(0, 0, 0, 0);

  if (fim < inicio) return 0;

  // Carrega feriados dos anos compreendidos
  const anoInicio = inicio.getFullYear();
  const anoFim = fim.getFullYear();
  const feriados = new Set<string>();

  for (let ano = anoInicio; ano <= anoFim; ano++) {
    obterFeriadosNacionais(ano).forEach((f) => feriados.add(f));
  }

  let diasUteis = 0;
  const atual = new Date(inicio);

  while (atual <= fim) {
    const diaSemana = atual.getDay(); // 0 = Domingo, 6 = Sábado
    const isoDate = `${atual.getFullYear()}-${String(atual.getMonth() + 1).padStart(2, '0')}-${String(atual.getDate()).padStart(2, '0')}`;

    const isFimDeSemana = diaSemana === 0 || diaSemana === 6;
    const isFeriado = feriados.has(isoDate);

    if (!isFimDeSemana && !isFeriado) {
      diasUteis++;
    }

    atual.setDate(atual.getDate() + 1);
  }

  return diasUteis;
}

/**
 * 3. Verifica se o processo foi concluído "Dentro do Prazo" ou "Fora do Prazo com X dias de atraso"
 */
export function verificarStatusPrazoProcesso(
  dataPrevistaStr: string,
  dataConclusaoStr?: string
): StatusPrazoResultado {
  const prevista = new Date(dataPrevistaStr + 'T00:00:00');
  const referencia = dataConclusaoStr
    ? new Date(dataConclusaoStr + 'T00:00:00')
    : new Date();
  referencia.setHours(0, 0, 0, 0);

  const diffMs = referencia.getTime() - prevista.getTime();
  const diferencaDias = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  const foiConcluido = Boolean(dataConclusaoStr);

  if (diferencaDias <= 0) {
    const margem = Math.abs(diferencaDias);
    return {
      status: 'Dentro do Prazo',
      dentroDoPrazo: true,
      diasAtraso: 0,
      dataPrevista: dataPrevistaStr,
      dataReferencia: referencia.toISOString().split('T')[0],
      mensagem: `Processo ${foiConcluido ? 'concluído' : 'em andamento'} dentro do prazo (${margem} dia(s) de margem).`,
    };
  }

  const diasAtraso = diferencaDias;
  return {
    status: `Fora do Prazo com ${diasAtraso} dias de atraso`,
    dentroDoPrazo: false,
    diasAtraso,
    dataPrevista: dataPrevistaStr,
    dataReferencia: referencia.toISOString().split('T')[0],
    mensagem: `Processo ${foiConcluido ? 'concluído fora do prazo' : 'em andamento com atraso'} com ${diasAtraso} dia(s) além da data prevista.`,
  };
}
