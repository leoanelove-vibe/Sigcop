import { StatusPrazo, StatusVencimentoSemaforo } from '../types';

/**
 * Calcula a quantidade de dias úteis entre duas datas (desconsiderando sábados e domingos).
 * Se dataFim não for fornecida, utiliza a data atual do sistema.
 */
export function calcularDiasUteis(dataInicioStr: string, dataFimStr?: string): number {
  if (!dataInicioStr) return 0;

  const dataInicio = new Date(dataInicioStr + 'T00:00:00');
  const dataFim = dataFimStr ? new Date(dataFimStr + 'T00:00:00') : new Date();

  if (isNaN(dataInicio.getTime()) || isNaN(dataFim.getTime())) return 0;
  if (dataFim < dataInicio) return 0;

  let count = 0;
  const current = new Date(dataInicio);

  // Percorre cada dia inclusive
  while (current <= dataFim) {
    const dayOfWeek = current.getDay();
    // 0 = Domingo, 6 = Sábado
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      count++;
    }
    current.setDate(current.getDate() + 1);
  }

  return count;
}

/**
 * Calcula a diferença em dias corridos até a data de fim.
 * Retorna número positivo para dias futuros e negativo para dias já vencidos.
 */
export function calcularDiasRestantes(dataFimStr: string): number {
  if (!dataFimStr) return 0;

  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);

  // Sanitiza caso venha com horário ou no formato DD/MM/AAAA
  let iso = dataFimStr.trim();
  if (/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/.test(iso)) {
    const [_, d, m, y] = iso.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/)!;
    iso = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  const fim = new Date(iso.split('T')[0] + 'T00:00:00');
  if (isNaN(fim.getTime())) return 0;

  const diffMs = fim.getTime() - hoje.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Função semafórica de cálculo de vencimento de contratos:
 * - Mais de 90 dias: Vigente / Verde
 * - Entre 30 e 90 dias: Amarelo (Alerta de Prorrogação/Licitação)
 * - Menos de 30 dias até 0: Crítico (Vermelho)
 * - Negativo: Vencido há X dia(s)
 */
export function obterSemaforoContrato(dataFimStr: string): {
  status: StatusVencimentoSemaforo;
  label: string;
  diasRestantes: number;
  badgeClass: string;
  dotClass: string;
} {
  if (!dataFimStr || dataFimStr === '-' || dataFimStr === 'Invalid Date') {
    return {
      status: 'amarelo',
      label: 'Data não informada',
      diasRestantes: 0,
      badgeClass: 'bg-slate-50 text-slate-700 border-slate-200 ring-slate-500/20',
      dotClass: 'bg-slate-400',
    };
  }

  let iso = dataFimStr.trim();
  if (/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/.test(iso)) {
    const [_, d, m, y] = iso.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/)!;
    iso = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  const fim = new Date(iso.split('T')[0] + 'T00:00:00');
  if (isNaN(fim.getTime())) {
    return {
      status: 'amarelo',
      label: 'Data inválida',
      diasRestantes: 0,
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200 ring-amber-500/20',
      dotClass: 'bg-amber-500',
    };
  }

  const dias = calcularDiasRestantes(iso);

  // 1. Negativo: Vencido há X dia(s)
  if (dias < 0) {
    const absDias = Math.abs(dias);
    return {
      status: 'vermelho',
      label: `Vencido há ${absDias} dia(s)`,
      diasRestantes: dias,
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200 ring-rose-500/20',
      dotClass: 'bg-rose-600',
    };
  }

  // 2. Vence hoje
  if (dias === 0) {
    return {
      status: 'vermelho',
      label: 'Vence hoje',
      diasRestantes: 0,
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200 ring-rose-500/20',
      dotClass: 'bg-rose-600 animate-pulse',
    };
  }

  // 3. Menos de 30 dias até 0: Crítico (Vermelho)
  if (dias <= 30) {
    return {
      status: 'vermelho',
      label: `Crítico (${dias} dias restantes)`,
      diasRestantes: dias,
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200 ring-rose-500/20',
      dotClass: 'bg-rose-600 animate-pulse',
    };
  }

  // 4. Entre 31 e 90 dias: Alerta (Amarelo)
  if (dias <= 90) {
    return {
      status: 'amarelo',
      label: `Alerta (${dias} dias restantes)`,
      diasRestantes: dias,
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200 ring-amber-500/20',
      dotClass: 'bg-amber-500',
    };
  }

  // 5. Mais de 90 dias: Vigente / Verde
  return {
    status: 'verde',
    label: `Vigente (${dias} dias restantes)`,
    diasRestantes: dias,
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-emerald-500/20',
    dotClass: 'bg-emerald-500',
  };
}

/**
 * Avalia o status de entrega do processo:
 * - Se já possui dataRealConclusao: compara dataReal com dataPrevista.
 * - Se ainda em andamento: compara hoje com dataPrevista.
 */
export function obterStatusPrazoProcesso(
  dataRecebimento: string,
  dataPrevista: string,
  dataReal?: string
): {
  status: StatusPrazo;
  diasUteisGastos: number;
  atrasado: boolean;
  mensagem: string;
} {
  const diasUteis = calcularDiasUteis(dataRecebimento, dataReal);

  const prev = new Date(dataPrevista + 'T00:00:00');

  if (dataReal) {
    const real = new Date(dataReal + 'T00:00:00');
    const dentroDoPrazo = real <= prev;
    return {
      status: dentroDoPrazo ? 'Dentro do Prazo' : 'Com Atraso',
      diasUteisGastos: diasUteis,
      atrasado: !dentroDoPrazo,
      mensagem: dentroDoPrazo ? 'Concluído dentro do prazo' : 'Concluído com atraso',
    };
  }

  // Em andamento
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);

  const dentroDoPrazo = hoje <= prev;
  return {
    status: dentroDoPrazo ? 'Dentro do Prazo' : 'Com Atraso',
    diasUteisGastos: diasUteis,
    atrasado: !dentroDoPrazo,
    mensagem: dentroDoPrazo ? 'Em andamento no prazo' : 'Em andamento com atraso no cronograma',
  };
}

/**
 * Formata valor monetário em Real Brasileiro (BRL) usando Intl.NumberFormat:
 * Ex: 3972 -> "R$ 3.972,00" (OTIS ELEVADORES)
 * Ex: 61492.02 -> "R$ 61.492,02"
 */
export function formatarMoeda(valor?: number): string {
  if (valor === undefined || valor === null || isNaN(valor)) return 'R$ 0,00';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(valor);
}

/**
 * Formata data no formato brasileiro dd/mm/aaaa
 */
export function formatarDataBR(dataStr?: string): string {
  if (!dataStr) return '-';
  const parts = dataStr.split('T')[0].split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dataStr;
}

/**
 * Formata data e hora no formato brasileiro dd/mm/aaaa HH:mm
 */
export function formatarDataHoraBR(dataStr?: string): string {
  if (!dataStr) return '-';
  try {
    const d = new Date(dataStr);
    if (isNaN(d.getTime())) return dataStr;
    return d.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dataStr;
  }
}

/**
 * Corrige inversão acidental de Dia e Mês decorrente de importação com locale incorreto (MM/DD/AAAA ao invés de DD/MM/AAAA).
 * Ex: '2026-05-11' (salvo erroneamente como 11 de maio) é invertido de volta para '2026-11-05' (05 de novembro).
 * Trava de segurança: só altera quando mês e dia são <= 12 e resultam em data de calendário válida.
 */
export function corrigirInversaoDataLocale(dataISO: string): {
  corrigida: boolean;
  novaDataISO: string;
  motivo?: string;
} {
  if (!dataISO || !/^\d{4}-\d{2}-\d{2}$/.test(dataISO)) {
    return { corrigida: false, novaDataISO: dataISO, motivo: 'Formato inválido ou ausente' };
  }

  const [anoStr, mesStr, diaStr] = dataISO.split('-');
  const ano = parseInt(anoStr, 10);
  const mes = parseInt(mesStr, 10);
  const dia = parseInt(diaStr, 10);

  // Se dia for igual ao mês (ex: 05/05), não há impacto visual
  if (mes === dia) {
    return { corrigida: false, novaDataISO: dataISO, motivo: 'Dia e mês idênticos (invariante)' };
  }

  // Trava de segurança: a inversão só ocorreu se dia <= 12 (pois se dia fosse > 12 na data errada, seria mês inválido)
  if (dia > 12) {
    return { corrigida: false, novaDataISO: dataISO, motivo: 'Dia > 12 (não sofreu inversão de mês)' };
  }

  // O novo mês será o antigo dia, e o novo dia será o antigo mês
  const novoMes = dia;
  const novoDia = mes;

  // Validação de calendário para o novo mês (ex: não gerar 31 de fevereiro)
  const diasNoMes = new Date(ano, novoMes, 0).getDate();
  if (novoDia > diasNoMes) {
    return { corrigida: false, novaDataISO: dataISO, motivo: 'Data invertida resultaria em dia inválido para o mês' };
  }

  const novoMesPad = String(novoMes).padStart(2, '0');
  const novoDiaPad = String(novoDia).padStart(2, '0');
  const novaDataISO = `${anoStr}-${novoMesPad}-${novoDiaPad}`;

  return {
    corrigida: true,
    novaDataISO,
  };
}

/**
 * Recalcula o status de vigência do contrato conforme as regras de negócio:
 * - Se data_vencimento >= data_atual: 'Vigente' (ou 'A Vencer' se faltarem até 60 dias)
 * - Se data_vencimento < data_atual: 'Vencido'
 */
export function calcularStatusVigenciaContrato(
  dataFimISO: string,
  dataAtualRef?: string
): 'Vigente' | 'A Vencer' | 'Vencido' {
  if (!dataFimISO) return 'Vencido';

  const hoje = dataAtualRef ? new Date(dataAtualRef + 'T00:00:00') : new Date();
  hoje.setHours(0, 0, 0, 0);

  const fim = new Date(dataFimISO + 'T00:00:00');
  if (isNaN(fim.getTime())) return 'Vencido';

  const diffMs = fim.getTime() - hoje.getTime();
  const diasRestantes = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (diasRestantes < 0) {
    return 'Vencido';
  }

  if (diasRestantes <= 60) {
    return 'A Vencer';
  }

  return 'Vigente';
}
