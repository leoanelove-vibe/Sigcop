import * as XLSX from 'xlsx';
import {
  Contrato,
  CredencialAcesso,
  EtapaProcesso,
  PrazoSLARegistro,
  ProcessoDemanda,
  RegistroSequencial,
  StatusContrato,
  TipoContratacao,
  TipoSequencial,
} from '../types';
import { calcularDiasRestantes, calcularDiasUteis } from './dateUtils';

export type TipoPlanilhaImportacao =
  | 'contratos'
  | 'processos_sequenciais'
  | 'cofre_senhas'
  | 'prazos_sla'
  | 'processos';

export interface LinhaErroImportacao {
  linha: number;
  campo: string;
  mensagem: string;
  valorOriginal?: any;
}

export interface InformacaoArquivoExcel {
  nomesAbas: string[];
  abaPadrao: string;
}

export interface DefinicaoCampoImportacao {
  id: string;
  label: string;
  obrigatorio: boolean;
  descricao: string;
  sinonimos: string[];
}

export interface StatusMapeamentoColuna {
  campoId: string;
  campoLabel: string;
  obrigatorio: boolean;
  descricao: string;
  colunaSelecionada: string;
  nivelCorrespondencia: 'exato' | 'aproximado' | 'manual' | 'nao_encontrado';
  porcentagemConfianca: number;
  exemploValor?: string;
  amostrasValores?: string[];
  sugestoesPossiveis?: string[];
}

export interface ResultadoParsePlanilha<T> {
  sucesso: boolean;
  tipo: TipoPlanilhaImportacao;
  totalLinhasLidas: number;
  dadosValidos: T[];
  erros: LinhaErroImportacao[];
  avisos: string[];
  abaLida?: string;
  colunasDetectadas?: string[];
  statusMapeamento?: StatusMapeamentoColuna[];
}

/**
 * Normaliza qualquer chave/cabeçalho:
 * Remove quebras de linha (\r, \n), acentos, pontuações, caracteres especiais e espaços, em minúsculas
 */
export function normalizarChave(chave: string): string {
  if (!chave) return '';
  return String(chave)
    .replace(/[\r\n\t]/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Limpa textos em linha única (remove espaços duplicados e quebras)
 */
export function limparTexto(val: any): string {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/[\r\n\t]/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Limpa textos preservando quebras de linha intencionais (ex: múltiplos processos na mesma célula)
 */
export function limparTextoComQuebras(val: any): string {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim();
}

/**
 * Converte datas brasileiras (DD/MM/AAAA), datas com hífen, ISO e seriais do Excel para 'YYYY-MM-DD'
 */
/**
 * 2. Leitura Nativa de Datas (Sem divisão por barras ou máscara mm-dd-yy):
 * - Na leitura com XLSX (SheetJS), ative as opções brutas para não usar o texto formatado (.w):
 *   const workbook = XLSX.read(data, { type: 'binary', cellDates: true, dateNF: 'yyyy-mm-dd' });
 * - Normaliza qualquer data vinda da planilha preservando o valor cronológico exato.
 */
export function tratarDataExcel(valor: any): Date | null {
  if (!valor) return null;
  // Se já for objeto Date nativo do JS:
  if (valor instanceof Date && !isNaN(valor.getTime())) {
    // Ajusta timezone offset para não subtrair 1 dia
    const d = new Date(valor.getTime() + valor.getTimezoneOffset() * 60000);
    return d;
  }
  // Se for número serial do Excel (ex: 46221)
  if (typeof valor === 'number') {
    return new Date(Math.round((valor - 25569) * 86400 * 1000));
  }
  // Se for string:
  if (typeof valor === 'string') {
    const partes = valor.trim().split(/[\/\-]/);
    if (partes.length === 3) {
      // Se o ano for o terceiro elemento (ex: DD/MM/AAAA ou MM/DD/AAAA):
      if (partes[2].length === 4) {
        let p1 = parseInt(partes[0], 10);
        let p2 = parseInt(partes[1], 10);
        let ano = parseInt(partes[2], 10);
        // Se o segundo número for maior que 12, ele é o dia (MM/DD/AAAA)
        let dia = p2 > 12 ? p2 : p1;
        let mes = p2 > 12 ? p1 : p2;
        return new Date(ano, mes - 1, dia);
      }
    }
    const parsed = new Date(valor);
    if (!isNaN(parsed.getTime())) return parsed;
  }
  return null;
}

/**
 * Converte Date para string no formato canônico ISO: YYYY-MM-DD
 */
export function formatarDateParaISO(d: Date | null): string {
  if (!d || isNaN(d.getTime())) return '';
  const y = String(d.getFullYear()).padStart(4, '0');
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dia}`;
}

/**
 * Converte qualquer valor de data da planilha para string ISO 'YYYY-MM-DD'
 */
export function normalizarDataBR(val: any): string {
  const d = tratarDataExcel(val);
  return formatarDateParaISO(d);
}

/**
 * 3. Leitura e Parse de Moeda (Evitar divisão por 1000):
 * - Células numéricas no Excel utilizam diretamente o número (ex: 3972 vira 3972.00).
 * - Suporta strings formatadas em padrão brasileiro ou americano ("21.603,48" / "21,603.48").
 * - Extrai o primeiro valor numérico de faixas como "2.760,00 até 13.800,00".
 */
export function extrairValorMonetario(valor: any): number {
  if (valor === null || valor === undefined || valor === '' || valor === '-') return 0;
  if (typeof valor === 'number') return valor;
  
  let str = String(valor).trim();
  // Extrai o primeiro número com possíveis separadores (ex: "2.760,00 até 13.800,00" -> "2.760,00")
  const match = str.match(/[\d.,]+/);
  if (!match) return 0;
  str = match[0];
  
  // Se contém vírgula e ponto (ex: "21,603.48" ou "21.603,48")
  if (str.includes(',') && str.includes('.')) {
    if (str.lastIndexOf(',') > str.lastIndexOf('.')) {
      // Padrão brasileiro: 21.603,48 -> tira ponto e troca vírgula por ponto
      str = str.replace(/\./g, '').replace(',', '.');
    } else {
      // Padrão americano: 21,603.48 -> tira vírgula
      str = str.replace(/,/g, '');
    }
  } else if (str.includes(',')) {
    // Apenas vírgula: 612,50 -> vira 612.50
    str = str.replace(',', '.');
  }
  const num = parseFloat(str);
  return isNaN(num) ? 0 : num;
}

export const normalizarMoeda = extrairValorMonetario;

/**
 * Extrai número inteiro (ex: "12 MESES" -> 12 ou dias restantes)
 */
export function normalizarInteiro(val: any, fallback = 0): number {
  if (val === null || val === undefined || val === '') return fallback;
  if (typeof val === 'number') return Math.round(val);
  const digitos = String(val).replace(/[^\d\-]/g, '');
  const num = parseInt(digitos, 10);
  return isNaN(num) ? fallback : num;
}

/**
 * Sanitiza CNPJ/CPF mantendo formatação limpa
 */
export function normalizarCNPJ(val: any): string {
  const str = limparTexto(val);
  const digitos = str.replace(/\D/g, '');
  if (digitos.length === 14) {
    return digitos.replace(
      /^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,
      '$1.$2.$3/$4-$5'
    );
  }
  return str;
}

/**
 * Inspeciona as abas existentes no arquivo Excel (.xlsx / .xls)
 */
export function inspecionarArquivoExcel(
  buffer: ArrayBuffer,
  tipoSugerido?: TipoPlanilhaImportacao
): InformacaoArquivoExcel {
  try {
    const workbook = XLSX.read(buffer, { type: 'array' });
    const nomesAbas = workbook.SheetNames || ['Planilha1'];

    let abaPadrao = nomesAbas[0];
    if (tipoSugerido === 'contratos') {
      const achou = nomesAbas.find((n) => {
        const u = n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
        return u.includes('CONTRAT') || u.includes('CONTRATO');
      });
      if (achou) abaPadrao = achou;
    } else if (tipoSugerido === 'cofre_senhas') {
      const achou = nomesAbas.find((n) => {
        const u = n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
        return (
          u.includes('SENHA') ||
          u.includes('ACESSO') ||
          u.includes('LOGIN') ||
          u.includes('CREDENCIAL') ||
          u.includes('COFRE') ||
          u.includes('PORTAL')
        );
      });
      if (achou) abaPadrao = achou;
    } else if (tipoSugerido === 'processos_sequenciais' || tipoSugerido === 'processos') {
      const achou = nomesAbas.find((n) => {
        const u = n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
        return (
          u.includes('PROC') ||
          u.includes('DEMAND') ||
          u.includes('SEQ') ||
          u.includes('ORDEM') ||
          u.includes('OC') ||
          u.includes('OF')
        );
      });
      if (achou) abaPadrao = achou;
    } else if (tipoSugerido === 'prazos_sla') {
      const achou = nomesAbas.find((n) => {
        const u = n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
        return (
          u.includes('SLA') ||
          u.includes('PRAZO') ||
          u.includes('EXECUCAO') ||
          u.includes('ATENDIMENTO') ||
          u.includes('DEMAND')
        );
      });
      if (achou) abaPadrao = achou;
    }

    return { nomesAbas, abaPadrao };
  } catch {
    return { nomesAbas: ['Planilha1'], abaPadrao: 'Planilha1' };
  }
}

/**
 * Extrai as linhas de uma aba específica (ou primeira aba por padrão),
 * com detecção inteligente de linha de cabeçalho nas primeiras 5 linhas.
 */
/**
 * Extrai as linhas de uma aba específica (ou primeira aba por padrão),
 * com detecção inteligente de linha de cabeçalho nas primeiras 5 linhas
 * e lista das colunas detectadas na planilha.
 */
export function extrairLinhasArquivo(
  buffer: ArrayBuffer,
  nomeAba?: string
): {
  linhas: Record<string, any>[];
  abaLida: string;
  nomesAbas: string[];
  colunasDetectadas: string[];
} {
  let workbook: XLSX.WorkBook;
  try {
    const rawData = buffer instanceof ArrayBuffer ? new Uint8Array(buffer.slice(0)) : buffer;
    workbook = XLSX.read(rawData, { type: 'array', cellDates: true, dateNF: 'yyyy-mm-dd' });
  } catch (err1) {
    console.warn('Erro ao ler com cellDates e dateNF, tentando modo compatível:', err1);
    try {
      const rawData = buffer instanceof ArrayBuffer ? new Uint8Array(buffer.slice(0)) : buffer;
      workbook = XLSX.read(rawData, { type: 'array' });
    } catch (err2) {
      console.warn('Erro ao ler como array, tentando fallback genérico:', err2);
      workbook = XLSX.read(buffer, { type: typeof buffer === 'string' ? 'binary' : 'array' });
    }
  }

  const nomesAbas = workbook.SheetNames && workbook.SheetNames.length > 0 ? workbook.SheetNames : ['Planilha1'];
  const abaLida = nomeAba && nomesAbas.includes(nomeAba) ? nomeAba : nomesAbas[0];
  const worksheet = workbook.Sheets[abaLida];

  if (!worksheet) {
    return { linhas: [], abaLida, nomesAbas, colunasDetectadas: [] };
  }

  // Detecta se os cabeçalhos estão na linha 0 ou se há uma linha de título acima
  const matriz: any[][] = XLSX.utils.sheet_to_json(worksheet, {
    header: 1,
    defval: '',
    raw: true,
    blankrows: false,
  });

  let linhaCabecalhoIdx = 0;
  if (matriz && matriz.length > 0) {
    for (let i = 0; i < Math.min(6, matriz.length); i++) {
      const row = matriz[i];
      if (Array.isArray(row)) {
        const normTerms = row.map((c) => normalizarChave(String(c))).filter(Boolean);
        const achouTermo = normTerms.some((t) =>
          [
            'empresa',
            'link',
            'login',
            'senha',
            'usuario',
            'password',
            'status',
            'contrato',
            'processo',
            'objeto',
            'vigencia',
            'fiscal',
            'fornecedor',
            'pasta',
          ].some((esperado) => t.includes(esperado))
        );
        if (achouTermo) {
          linhaCabecalhoIdx = i;
          break;
        }
      }
    }
  }

  // REGRA CRÍTICA: raw: true preserva os tipos nativos (Date para datas, number para valores monetários),
  // sem passar pela formatação de texto (.w) do Excel que pode conter 'mm-dd-yy' ou descolar centavos
  const linhas: Record<string, any>[] = XLSX.utils.sheet_to_json(worksheet, {
    range: linhaCabecalhoIdx,
    defval: '',
    raw: true,
  });

  let colunasDetectadas: string[] = [];
  if (matriz && matriz.length > linhaCabecalhoIdx && Array.isArray(matriz[linhaCabecalhoIdx])) {
    colunasDetectadas = matriz[linhaCabecalhoIdx]
      .map((c) => String(c || '').trim())
      .filter(Boolean);
  }
  if (colunasDetectadas.length === 0 && linhas.length > 0) {
    colunasDetectadas = Object.keys(linhas[0]).map((c) => String(c).trim()).filter(Boolean);
  }

  return { linhas, abaLida, nomesAbas, colunasDetectadas };
}

/**
 * Localiza valor em uma linha com tolerância a quebras de linha (\n),
 * caracteres especiais e variações de acentuação no cabeçalho.
 * Preserva Date nativo e number.
 */
export function obterValorCampoTolerante(
  linha: Record<string, any>,
  sinonimos: string[],
  preservarQuebras = false
): any {
  const chavesLinha = Object.keys(linha);
  const chavesNormalizadas: { chaveOriginal: string; chaveNormalizada: string }[] = chavesLinha.map(
    (k) => ({
      chaveOriginal: k,
      chaveNormalizada: normalizarChave(k),
    })
  );

  const extrairValorSeguro = (val: any) => {
    if (val === undefined || val === null || val === '') return '';
    if (val instanceof Date || Object.prototype.toString.call(val) === '[object Date]') {
      return val;
    }
    if (typeof val === 'number') {
      return val;
    }
    return preservarQuebras ? limparTextoComQuebras(val) : limparTexto(val);
  };

  // 1. Comparação exata normalizada
  for (const sin of sinonimos) {
    const sinNorm = normalizarChave(sin);
    const matchExato = chavesNormalizadas.find((c) => c.chaveNormalizada === sinNorm);
    if (matchExato && linha[matchExato.chaveOriginal] !== undefined && linha[matchExato.chaveOriginal] !== null && linha[matchExato.chaveOriginal] !== '') {
      return extrairValorSeguro(linha[matchExato.chaveOriginal]);
    }
  }

  // 2. Tentativa aproximada (substring contida, com filtro de comprimento mínimo >= 3)
  for (const sin of sinonimos) {
    const sinNorm = normalizarChave(sin);
    const matchAprox = chavesNormalizadas.find(
      (c) =>
        (c.chaveNormalizada.length >= 3 && sinNorm.includes(c.chaveNormalizada)) ||
        (sinNorm.length >= 3 && c.chaveNormalizada.includes(sinNorm))
    );
    if (matchAprox && linha[matchAprox.chaveOriginal] !== undefined && linha[matchAprox.chaveOriginal] !== null && linha[matchAprox.chaveOriginal] !== '') {
      return extrairValorSeguro(linha[matchAprox.chaveOriginal]);
    }
  }

  return '';
}

/**
 * Obtém valor de campo priorizando mapeamento manual configurado pelo usuário,
 * com fallback inteligente para sinônimos e tolerâncias.
 * Preserva Date nativo e number.
 */
export function obterValorComMapeamento(
  linha: Record<string, any>,
  campoId: string,
  sinonimos: string[],
  mapeamentoCustomizado?: Record<string, string>,
  preservarQuebras = false
): any {
  if (mapeamentoCustomizado && mapeamentoCustomizado[campoId]) {
    const colEscolhida = mapeamentoCustomizado[campoId];
    if (linha[colEscolhida] !== undefined && linha[colEscolhida] !== null && String(linha[colEscolhida]).trim() !== '') {
      const val = linha[colEscolhida];
      if (val instanceof Date || Object.prototype.toString.call(val) === '[object Date]') {
        return val;
      }
      if (typeof val === 'number') {
        return val;
      }
      return preservarQuebras ? limparTextoComQuebras(val) : limparTexto(val);
    }
  }
  return obterValorCampoTolerante(linha, sinonimos, preservarQuebras);
}

/**
 * Catálogo canônico de campos para conferência e validação antes da importação
 */
export const DEFINICOES_CAMPOS: Record<TipoPlanilhaImportacao, DefinicaoCampoImportacao[]> = {
  contratos: [
    {
      id: 'numeroContrato',
      label: 'Número do Contrato',
      obrigatorio: false,
      descricao: 'Ex: 018/2024 (Fallback automático para Proc. + Processo / Pasta se vazio)',
      sinonimos: [
        'Número do contrato',
        'numero do contrato',
        'numero_contrato',
        'n contrato',
        'no contrato',
        'nº contrato',
        'n.º contrato',
        'contrato',
        'num contrato',
        'contrato ano',
        'nr contrato',
        'numero contrato',
        'contrato n',
      ],
    },
    {
      id: 'numeroPasta',
      label: 'Número da Pasta Física',
      obrigatorio: false,
      descricao: 'Ex: CX-04 / 2026 ou Pasta 92',
      sinonimos: [
        'Número\nda Pasta Física',
        'numero\nda pasta fisica',
        'Número da Pasta Física',
        'numero da pasta fisica',
        'pasta_fisica',
        'pasta fisica',
        'numero da pasta',
        'numero da past',
        'pasta',
        'caixa',
        'arquivo',
      ],
    },
    {
      id: 'status',
      label: 'Status do Contrato',
      obrigatorio: false,
      descricao: 'Ativo, Inativo, Suspenso ou Rescindido',
      sinonimos: ['STATUS', 'status', 'situação', 'situacao', 'estado'],
    },
    {
      id: 'processoOrigem',
      label: 'Processos de Origem',
      obrigatorio: false,
      descricao: 'Número dos processos administrativos vinculados',
      sinonimos: ['Processos', 'processos', 'processo', 'processo origem', 'pa origem', 'pa', 'processo adm'],
    },
    {
      id: 'tipoContratacao',
      label: 'Tipo de Contrato / Modalidade',
      obrigatorio: false,
      descricao: 'Pregão, Dispensa, Inexigibilidade, Adesão, etc.',
      sinonimos: [
        'TIP.CONTRATO',
        'tip.contrato',
        'tip. contrato',
        'tipcontrato',
        'tipo_contrato',
        'tip contrato',
        'tipo de contrato',
        'tipo contrato',
        'modalidade',
        'tipo contratacao',
      ],
    },
    {
      id: 'objeto',
      label: 'Objeto do Contrato',
      obrigatorio: false,
      descricao: 'Descrição detalhada dos serviços ou fornecimento',
      sinonimos: ['OBJETO ', 'OBJETO', 'objeto', 'objeto do contrato', 'descricao', 'descrição', 'servico', 'serviço', 'objeto resumido'],
    },
    {
      id: 'fornecedor',
      label: 'Empresa / Fornecedor',
      obrigatorio: false,
      descricao: 'Razão social da empresa contratada',
      sinonimos: ['EMPRESA', 'empresa', 'fornecedor', 'razao social', 'razão social', 'contratada', 'credor', 'nome empresa'],
    },
    {
      id: 'cnpjFornecedor',
      label: 'CNPJ do Fornecedor',
      obrigatorio: false,
      descricao: 'CNPJ formatado ou numérico',
      sinonimos: ['cnpj', 'cnpj fornecedor', 'cpf cnpj', 'documento'],
    },
    {
      id: 'inicioVigencia',
      label: 'Início Vigência (Período Anual)',
      obrigatorio: false,
      descricao: 'Data de início da vigência (DD/MM/AAAA)',
      sinonimos: [
        'INICIO VIGÊNCIA PERÍODO 12 MESES',
        'inicio vigencia periodo 12 meses',
        'inicio vigência período 12 meses',
        'inicio_vigencia',
        'inicio vigencia',
        'data inicio',
        'vigencia inicio',
        'inicio',
        'data inicial',
      ],
    },
    {
      id: 'fimVigenciaAnual',
      label: 'Final Vigência Período 12 Meses',
      obrigatorio: false,
      descricao: 'Término do período anual vigente (DD/MM/AAAA)',
      sinonimos: [
        'FINAL VIGÊNCIA PERÍODO 12 MESES',
        'final vigencia periodo 12 meses',
        'final vigência período 12 meses',
        'final_vigencia_12m',
        'final vigencia 12m',
        'vigencia anual',
        'final vigencia anual',
        'fim vigencia anual',
        'termino anual',
      ],
    },
    {
      id: 'fimVigenciaGlobal',
      label: 'Final Vigência Global do Contrato',
      obrigatorio: false,
      descricao: 'Término limite global do contrato (DD/MM/AAAA)',
      sinonimos: [
        'FINAL VIGÊNCIA GLOBAL DO CONTRATO',
        'final vigencia global do contrato',
        'final vigência global do contrato',
        'final_vigencia_global',
        'vigencia global',
        'final vigencia global',
        'fim vigencia global',
        'termino vigencia',
        'fim vigencia',
        'data fim',
        'vencimento global',
      ],
    },
    {
      id: 'duracaoMeses',
      label: 'Validade / Duração em Meses',
      obrigatorio: false,
      descricao: 'Ex: 12 meses',
      sinonimos: ['VALID.', 'VALID', 'valid.', 'valid', 'validade', 'duracao meses', 'prazo meses', 'meses', 'prazo'],
    },
    {
      id: 'valorMensal',
      label: 'Valor Mensal',
      obrigatorio: false,
      descricao: 'Valor estimado mensal (R$)',
      sinonimos: [
        'VALOR \nMENSAL',
        'valor \nmensal',
        'VALOR MENSAL',
        'valor mensal',
        'valor_mensal',
        'mensal',
        'valor mes',
        'vlr mensal',
      ],
    },
    {
      id: 'valorAnual',
      label: 'Valor Anual / Global',
      obrigatorio: false,
      descricao: 'Valor anual ou global do contrato (R$)',
      sinonimos: [
        'VALOR ANUAL',
        'valor anual',
        'valor_annual',
        'valor_anual',
        'anual',
        'valor global',
        'valor total',
        'vlr anual',
        'vlr total',
      ],
    },
    {
      id: 'diasFaltantesAnual',
      label: 'Dias Restantes Vigência Anual',
      obrigatorio: false,
      descricao: 'Dias que faltam para o vencimento anual',
      sinonimos: [
        'VIGÊNCIA ANUAL (Dias que faltam...)',
        'vigencia anual dias que faltam',
        'dias que faltam verificacao',
        'dias faltam anual',
        'dias restantes anual',
      ],
    },
    {
      id: 'diasFaltantesGlobal',
      label: 'Dias Restantes Vigência Global',
      obrigatorio: false,
      descricao: 'Dias para vencer a vigência global máxima',
      sinonimos: [
        'VIGÊNCIA GLOBAL DO CONTRATO (DIAS PARA VENCER)',
        'vigencia global do contrato dias para vencer',
        'dias para vencer',
        'dias faltam global',
        'dias restantes global',
      ],
    },
    {
      id: 'fiscalContrato',
      label: 'Fiscal do Contrato',
      obrigatorio: false,
      descricao: 'Nome do servidor fiscal titular',
      sinonimos: [
        'FISCAL DO CONTRATO',
        'fiscal do contrato',
        'fiscal',
        'fiscal contrato',
        'gestor contrato',
        'fiscal titular',
      ],
    },
    {
      id: 'observacoes',
      label: 'Observações / Histórico',
      obrigatorio: false,
      descricao: 'Notas, histórico ou informações complementares',
      sinonimos: ['OBSERVAÇÃO', 'observação', 'observacao', 'observações', 'observacoes', 'obs', 'notas', 'historico', 'histórico'],
    },
  ],
  processos_sequenciais: [
    {
      id: 'numeroProcesso',
      label: 'Número do Processo',
      obrigatorio: true,
      descricao: 'Identificador do processo (ex: PA 042/2026)',
      sinonimos: ['numero processo', 'processo', 'pa', 'num processo', 'nr processo', 'demanda'],
    },
    {
      id: 'exercicio',
      label: 'Exercício / Ano',
      obrigatorio: false,
      descricao: 'Ano do exercício orçamentário (ex: 2026)',
      sinonimos: ['exercicio', 'ano', 'ano processo'],
    },
    {
      id: 'objetoResumido',
      label: 'Objeto Resumido',
      obrigatorio: true,
      descricao: 'Descrição suscinta da contratação',
      sinonimos: ['objeto resumido', 'objeto', 'descricao', 'demanda', 'especificacao'],
    },
    {
      id: 'responsavel',
      label: 'Responsável / Fiscal',
      obrigatorio: false,
      descricao: 'Servidor, pregoeiro ou fiscal responsável',
      sinonimos: ['responsavel', 'fiscal', 'pregoeiro', 'comprador', 'servidor'],
    },
    {
      id: 'departamento',
      label: 'Departamento / Setor Solicitante',
      obrigatorio: false,
      descricao: 'Secretaria ou setor de origem da demanda',
      sinonimos: ['departamento', 'setor', 'secretaria', 'unidade', 'orgao'],
    },
    {
      id: 'modalidade',
      label: 'Modalidade de Licitação',
      obrigatorio: false,
      descricao: 'Pregão, Dispensa, Inexigibilidade, etc.',
      sinonimos: ['modalidade', 'tipo', 'forma'],
    },
    {
      id: 'dataRecebimento',
      label: 'Data de Recebimento',
      obrigatorio: false,
      descricao: 'Data de entrada da demanda (DD/MM/AAAA)',
      sinonimos: ['data recebimento', 'recebimento', 'data entrada', 'abertura', 'data abertura'],
    },
    {
      id: 'dataPrevistaConclusao',
      label: 'Data Prevista Conclusão',
      obrigatorio: false,
      descricao: 'Prazo limite estimado para conclusão',
      sinonimos: ['data prevista conclusao', 'previsao conclusao', 'data prevista', 'prazo previsto'],
    },
    {
      id: 'dataRealConclusao',
      label: 'Data Real de Conclusão',
      obrigatorio: false,
      descricao: 'Data de efetiva conclusão da demanda',
      sinonimos: ['data real conclusao', 'data conclusao', 'conclusao', 'data finalizacao'],
    },
    {
      id: 'etapaAtual',
      label: 'Etapa Atual',
      obrigatorio: false,
      descricao: 'Fase de tramitação atual do processo',
      sinonimos: ['etapa atual', 'etapa', 'fase', 'status'],
    },
    {
      id: 'tipoSequencial',
      label: 'Tipo Sequencial (OC/OF/PA)',
      obrigatorio: false,
      descricao: 'Tipo da ordem gerada (OC, OF ou PA)',
      sinonimos: ['tipo sequencial', 'tipo seq', 'tipo ordem', 'ordem tipo'],
    },
    {
      id: 'numeroSequencial',
      label: 'Número Sequencial',
      obrigatorio: false,
      descricao: 'Número sequencial numérico emitido',
      sinonimos: ['numero sequencial', 'num seq', 'nr seq', 'sequencial'],
    },
    {
      id: 'codigoFormatado',
      label: 'Código Formatado da Ordem',
      obrigatorio: false,
      descricao: 'Ex: OC 0014/2026',
      sinonimos: ['codigo formatado', 'codigo', 'ordem', 'oc of pa'],
    },
    {
      id: 'valorTotal',
      label: 'Valor Total da Ordem',
      obrigatorio: false,
      descricao: 'Valor monetário da ordem emitida',
      sinonimos: ['valor total', 'valor', 'total', 'vlr total'],
    },
    {
      id: 'observacoes',
      label: 'Observações / Histórico',
      obrigatorio: false,
      descricao: 'Notas, justificativas ou anotações',
      sinonimos: ['observacoes', 'observacao', 'obs', 'historico', 'notas'],
    },
  ],
  processos: [
    {
      id: 'numeroProcesso',
      label: 'Número do Processo',
      obrigatorio: true,
      descricao: 'Identificador do processo (ex: PA 042/2026)',
      sinonimos: ['numero processo', 'processo', 'pa', 'num processo', 'nr processo', 'demanda'],
    },
    {
      id: 'exercicio',
      label: 'Exercício / Ano',
      obrigatorio: false,
      descricao: 'Ano do exercício orçamentário (ex: 2026)',
      sinonimos: ['exercicio', 'ano', 'ano processo'],
    },
    {
      id: 'objetoResumido',
      label: 'Objeto Resumido',
      obrigatorio: true,
      descricao: 'Descrição suscinta da contratação',
      sinonimos: ['objeto resumido', 'objeto', 'descricao', 'demanda'],
    },
    {
      id: 'responsavel',
      label: 'Responsável / Fiscal',
      obrigatorio: false,
      descricao: 'Servidor ou fiscal responsável',
      sinonimos: ['responsavel', 'fiscal', 'pregoeiro', 'comprador', 'servidor'],
    },
    {
      id: 'departamento',
      label: 'Departamento / Setor Solicitante',
      obrigatorio: false,
      descricao: 'Secretaria ou setor de origem',
      sinonimos: ['departamento', 'setor', 'secretaria', 'unidade', 'orgao'],
    },
    {
      id: 'modalidade',
      label: 'Modalidade',
      obrigatorio: false,
      descricao: 'Pregão, Dispensa, Inexigibilidade, etc.',
      sinonimos: ['modalidade', 'tipo', 'forma'],
    },
    {
      id: 'dataRecebimento',
      label: 'Data de Recebimento',
      obrigatorio: false,
      descricao: 'Data de entrada (DD/MM/AAAA)',
      sinonimos: ['data recebimento', 'recebimento', 'data entrada', 'abertura'],
    },
    {
      id: 'dataPrevistaConclusao',
      label: 'Data Prevista Conclusão',
      obrigatorio: false,
      descricao: 'Prazo limite estimado para conclusão',
      sinonimos: ['data prevista conclusao', 'previsao conclusao', 'data prevista', 'prazo previsto'],
    },
    {
      id: 'dataRealConclusao',
      label: 'Data Real de Conclusão',
      obrigatorio: false,
      descricao: 'Data de conclusão efetiva',
      sinonimos: ['data real conclusao', 'data conclusao', 'conclusao'],
    },
    {
      id: 'etapaAtual',
      label: 'Etapa Atual',
      obrigatorio: false,
      descricao: 'Fase de tramitação',
      sinonimos: ['etapa atual', 'etapa', 'fase', 'status'],
    },
    {
      id: 'observacoes',
      label: 'Observações',
      obrigatorio: false,
      descricao: 'Notas do processo',
      sinonimos: ['observacoes', 'observacao', 'obs', 'historico', 'notas'],
    },
  ],
  cofre_senhas: [
    {
      id: 'empresa',
      label: 'Sistema / Empresa / Portal',
      obrigatorio: true,
      descricao: 'Nome do portal, sistema ou empresa (ex: Compras.gov.br, PNCP)',
      sinonimos: [
        'empresa',
        'sistema',
        'portal',
        'plataforma',
        'nome da empresa',
        'nome do sistema',
        'orgao',
        'site nome',
        'nome',
      ],
    },
    {
      id: 'link',
      label: 'Link / URL de Acesso',
      obrigatorio: false,
      descricao: 'Endereço web do portal (com https:// automático)',
      sinonimos: [
        'link',
        'url',
        'site',
        'link do site',
        'link site',
        'endereco',
        'endereco web',
        'portal url',
        'link de acesso',
        'link portal',
        'pagina',
        'web',
      ],
    },
    {
      id: 'login',
      label: 'Usuário / Login',
      obrigatorio: true,
      descricao: 'Login, usuário, e-mail ou CPF de acesso',
      sinonimos: [
        'login',
        'usuario',
        'user',
        'nome de usuario',
        'usuario login',
        'login usuario',
        'conta',
        'cpf',
        'identificacao',
        'email',
        'e-mail',
      ],
    },
    {
      id: 'senha',
      label: 'Senha de Acesso',
      obrigatorio: true,
      descricao: 'Senha de acesso oficial protegida',
      sinonimos: ['senha', 'password', 'pass', 'chave', 'token', 'codigo de acesso', 'pin', 'segredo'],
    },
  ],
  prazos_sla: [
    {
      id: 'numeroProcesso',
      label: 'Número do Processo / Demanda',
      obrigatorio: true,
      descricao: 'Identificador do processo ou protocolo',
      sinonimos: ['numero processo', 'processo', 'demanda', 'pa', 'numero demanda', 'protocolo'],
    },
    {
      id: 'exercicio',
      label: 'Exercício / Ano',
      obrigatorio: false,
      descricao: 'Ano do exercício',
      sinonimos: ['exercicio', 'ano'],
    },
    {
      id: 'objeto',
      label: 'Objeto da Demanda',
      obrigatorio: true,
      descricao: 'Finalidade da solicitação',
      sinonimos: ['objeto da demanda', 'objeto', 'demanda', 'descricao', 'objeto resumido'],
    },
    {
      id: 'responsavel',
      label: 'Responsável / Fiscal',
      obrigatorio: false,
      descricao: 'Servidor ou fiscal encarregado',
      sinonimos: ['responsavel', 'fiscal', 'pregoeiro', 'servidor', 'comprador'],
    },
    {
      id: 'departamento',
      label: 'Departamento / Secretaria',
      obrigatorio: false,
      descricao: 'Secretaria ou setor solicitante',
      sinonimos: ['departamento', 'setor', 'secretaria', 'unidade', 'orgao'],
    },
    {
      id: 'dataRecebimento',
      label: 'Data de Recebimento',
      obrigatorio: false,
      descricao: 'Data de abertura no setor (DD/MM/AAAA)',
      sinonimos: ['data recebimento', 'recebimento', 'data entrada', 'entrada', 'abertura'],
    },
    {
      id: 'dataPrevistaConclusao',
      label: 'Data Prevista Conclusão',
      obrigatorio: false,
      descricao: 'Prazo limite estimado para entrega (DD/MM/AAAA)',
      sinonimos: ['data prevista conclusao', 'previsao conclusao', 'data prevista', 'prazo previsto', 'previsao'],
    },
    {
      id: 'dataRealConclusao',
      label: 'Data Real de Conclusão',
      obrigatorio: false,
      descricao: 'Data de conclusão efetiva',
      sinonimos: ['data real conclusao', 'data conclusao', 'conclusao', 'data finalizacao'],
    },
    {
      id: 'etapaAtual',
      label: 'Etapa Atual',
      obrigatorio: false,
      descricao: 'Fase de tramitação',
      sinonimos: ['etapa atual', 'etapa', 'fase', 'status'],
    },
    {
      id: 'tempoGastoDiasUteis',
      label: 'Tempo Gasto em Dias Úteis',
      obrigatorio: false,
      descricao: 'Dias úteis (calculado automaticamente se não informado)',
      sinonimos: ['tempo gasto em dias uteis', 'tempo gasto dias uteis', 'tempo gasto', 'dias uteis'],
    },
    {
      id: 'statusEntrega',
      label: 'Status de Entrega / SLA',
      obrigatorio: false,
      descricao: 'Dentro do Prazo, Com Atraso ou Em Andamento',
      sinonimos: ['status de entrega', 'status entrega', 'sla status', 'status sla'],
    },
    {
      id: 'observacoes',
      label: 'Observações / Justificativas',
      obrigatorio: false,
      descricao: 'Justificativas e notas de tramitação',
      sinonimos: ['observacoes', 'observacao', 'obs'],
    },
  ],
};

/**
 * Infere a correspondência de colunas entre a planilha do usuário e os campos canônicos do sistema,
 * com cálculo de nível de confiança (100% exato, 75% aproximado ou 0% não encontrado)
 * e extração de amostra de valor da primeira linha válida.
 */
export function inferirMapeamentoColunas(
  tipo: TipoPlanilhaImportacao,
  colunasPlanilha: string[],
  linhasAmostra?: Record<string, any>[],
  mapeamentoManualExistente?: Record<string, string>
): StatusMapeamentoColuna[] {
  const definicoes = DEFINICOES_CAMPOS[tipo] || [];
  const colunasNorm = colunasPlanilha.map((c) => ({
    original: c,
    norm: normalizarChave(c),
  }));

  // Função auxiliar para extrair até 3 amostras reais representativas
  const extrairAmostras = (coluna: string): { primeiro: string; amostras: string[] } => {
    const amostras: string[] = [];
    if (coluna && linhasAmostra && linhasAmostra.length > 0) {
      for (const l of linhasAmostra) {
        if (l[coluna] !== undefined && l[coluna] !== null) {
          const str = String(l[coluna]).trim();
          if (str !== '' && !amostras.includes(str)) {
            amostras.push(str);
            if (amostras.length >= 3) break;
          }
        }
      }
    }
    return {
      primeiro: amostras[0] || '',
      amostras,
    };
  };

  // Identifica sugestões com base em similaridade de texto
  const buscarSugestoes = (defSinonimos: string[], exceto?: string): string[] => {
    const sugestoes: string[] = [];
    for (const c of colunasPlanilha) {
      if (c === exceto) continue;
      const cNorm = normalizarChave(c);
      if (cNorm.length < 2) continue;
      for (const s of defSinonimos) {
        const sNorm = normalizarChave(s);
        if (
          (sNorm.length >= 3 && cNorm.includes(sNorm)) ||
          (cNorm.length >= 3 && sNorm.includes(cNorm))
        ) {
          if (!sugestoes.includes(c)) sugestoes.push(c);
          break;
        }
      }
      if (sugestoes.length >= 3) break;
    }
    return sugestoes;
  };

  return definicoes.map((def) => {
    // 1. Se já houver mapeamento manual fornecido pelo usuário:
    if (mapeamentoManualExistente && mapeamentoManualExistente[def.id] !== undefined) {
      const colManual = mapeamentoManualExistente[def.id];
      if (colManual) {
        const { primeiro, amostras } = extrairAmostras(colManual);
        return {
          campoId: def.id,
          campoLabel: def.label,
          obrigatorio: def.obrigatorio,
          descricao: def.descricao,
          colunaSelecionada: colManual,
          nivelCorrespondencia: 'manual',
          porcentagemConfianca: 100,
          exemploValor: primeiro,
          amostrasValores: amostras,
          sugestoesPossiveis: buscarSugestoes(def.sinonimos, colManual),
        };
      } else {
        return {
          campoId: def.id,
          campoLabel: def.label,
          obrigatorio: def.obrigatorio,
          descricao: def.descricao,
          colunaSelecionada: '',
          nivelCorrespondencia: 'nao_encontrado',
          porcentagemConfianca: 0,
          amostrasValores: [],
          sugestoesPossiveis: buscarSugestoes(def.sinonimos),
        };
      }
    }

    // 2. Busca exata normalizada (100% no padrão)
    let matchExato: string | undefined;
    for (const sin of def.sinonimos) {
      const sinNorm = normalizarChave(sin);
      const achou = colunasNorm.find((c) => c.norm === sinNorm);
      if (achou) {
        matchExato = achou.original;
        break;
      }
    }

    if (matchExato) {
      const { primeiro, amostras } = extrairAmostras(matchExato);
      return {
        campoId: def.id,
        campoLabel: def.label,
        obrigatorio: def.obrigatorio,
        descricao: def.descricao,
        colunaSelecionada: matchExato,
        nivelCorrespondencia: 'exato',
        porcentagemConfianca: 100,
        exemploValor: primeiro,
        amostrasValores: amostras,
        sugestoesPossiveis: [],
      };
    }

    // 3. Busca aproximada (substring com len >= 3 - necessita conferência)
    let matchAprox: string | undefined;
    for (const sin of def.sinonimos) {
      const sinNorm = normalizarChave(sin);
      const achou = colunasNorm.find(
        (c) =>
          (c.norm.length >= 3 && sinNorm.includes(c.norm)) ||
          (sinNorm.length >= 3 && c.norm.includes(sinNorm))
      );
      if (achou) {
        matchAprox = achou.original;
        break;
      }
    }

    if (matchAprox) {
      const { primeiro, amostras } = extrairAmostras(matchAprox);
      return {
        campoId: def.id,
        campoLabel: def.label,
        obrigatorio: def.obrigatorio,
        descricao: def.descricao,
        colunaSelecionada: matchAprox,
        nivelCorrespondencia: 'aproximado',
        porcentagemConfianca: 75,
        exemploValor: primeiro,
        amostrasValores: amostras,
        sugestoesPossiveis: buscarSugestoes(def.sinonimos, matchAprox),
      };
    }

    // 4. Não encontrado (fora do padrão - necessita conferência e seleção)
    return {
      campoId: def.id,
      campoLabel: def.label,
      obrigatorio: def.obrigatorio,
      descricao: def.descricao,
      colunaSelecionada: '',
      nivelCorrespondencia: 'nao_encontrado',
      porcentagemConfianca: 0,
      amostrasValores: [],
      sugestoesPossiveis: buscarSugestoes(def.sinonimos),
    };
  });
}

/**
 * =============================================================================
 * PARSER 1: GESTÃO DE CONTRATOS E VIGÊNCIAS
 * Mapeamento EXATO da Planilha Real do Departamento:
 * - STATUS
 * - Número da Pasta Física (ou Número da Pasta, Número da Past)
 * - Número do contrato (ou N.º CONTRATO)
 * - Processos (com suporte a múltiplas linhas)
 * - TIP.CONTRATO (ou TIP. CONTRATO)
 * - OBJETO
 * - EMPRESA
 * - INICIO VIGÊNCIA PERÍODO 12 MESES
 * - FINAL VIGÊNCIA PERÍODO 12 MESES
 * - FINAL VIGÊNCIA GLOBAL DO CONTRATO
 * - VALID.
 * - VALOR MENSAL
 * - VALOR ANUAL
 * - VIGÊNCIA ANUAL (Dias que faltam verificação...)
 * - VIGÊNCIA GLOBAL DO CONTRATO (DIAS PARA VENCER)
 * - OBSERVAÇÃO
 * - FISCAL DO CONTRATO
 * =============================================================================
 */
export function parsePlanilhaContratos(
  linhas: Record<string, any>[],
  nomeAba?: string,
  mapeamentoCustomizado?: Record<string, string>
): ResultadoParsePlanilha<Contrato> {
  const dadosValidos: Contrato[] = [];
  const erros: LinhaErroImportacao[] = [];
  const avisos: string[] = [];

  const garantirTexto = (val: any): string => {
    if (val === null || val === undefined) return '';
    if (typeof val === 'string') return val.trim();
    return String(val).trim();
  };

  linhas.forEach((linha, idx) => {
    const numLinha = idx + 2;

    try {
      // 1. Extração preliminar para detecção de linha em branco
      const statusRaw = garantirTexto(
        obterValorComMapeamento(
          linha,
          'status',
          ['STATUS', 'status', 'situação', 'situacao', 'estado'],
          mapeamentoCustomizado
        )
      );

      const objetoRaw = garantirTexto(
        obterValorComMapeamento(
          linha,
          'objeto',
          ['OBJETO ', 'OBJETO', 'objeto', 'objeto do contrato', 'descricao', 'servico'],
          mapeamentoCustomizado,
          true
        )
      );

      const fiscalRaw = garantirTexto(
        obterValorComMapeamento(
          linha,
          'fiscalContrato',
          [
            'FISCAL DO CONTRATO',
            'fiscal do contrato',
            'fiscal',
            'fiscal contrato',
            'gestor contrato',
            'fiscal titular',
          ],
          mapeamentoCustomizado
        )
      );

      // REGRA DE OURO: Apenas ignore a linha se STATUS, OBJETO e FISCAL forem completamente nulos.
      // As 61 linhas da planilha devem ser carregadas integralmente.
      if (!statusRaw && !objetoRaw && !fiscalRaw) {
        return;
      }

      // 2. Número da Pasta Física
      const numeroPasta =
        garantirTexto(
          obterValorComMapeamento(
            linha,
            'numeroPasta',
            [
              'Número\nda Pasta Física',
              'numero\nda pasta fisica',
              'Número da Pasta Física',
              'numero da pasta fisica',
              'pasta_fisica',
              'pasta fisica',
              'numero da pasta',
              'numero da past',
              'pasta',
              'caixa',
              'arquivo',
            ],
            mapeamentoCustomizado
          )
        ) || `CX-${idx + 1}`;

      // 3. Processos (PRESERVA QUEBRAS DE LINHA!)
      const processoOrigem =
        garantirTexto(
          obterValorComMapeamento(
            linha,
            'processoOrigem',
            ['Processos', 'processos', 'processo', 'processo origem', 'pa origem', 'pa'],
            mapeamentoCustomizado,
            true
          )
        ) || '';

      // 4. Número do Contrato com Fallback Inteligente (Flexibilização - Não descartar linhas)
      let numeroContrato = garantirTexto(
        obterValorComMapeamento(
          linha,
          'numeroContrato',
          [
            'Número do contrato',
            'numero do contrato',
            'numero_contrato',
            'n contrato',
            'no contrato',
            'nº contrato',
            'contrato',
            'num contrato',
            'contrato ano',
            'nr contrato',
            'numero contrato',
          ],
          mapeamentoCustomizado
        )
      );

      // Se o número do contrato estiver vazio ou nulo:
      // Utilize automaticamente como fallback o texto: "Proc. " + (linha['Processos'] || 'Pasta ' + linha['Número\nda Pasta Física'] || 'S/N')
      if (!numeroContrato) {
        const procVal = garantirTexto(linha['Processos'] || linha['processos'] || processoOrigem);
        const pastaVal = garantirTexto(linha['Número\nda Pasta Física'] || linha['Número da Pasta Física'] || linha['pasta_fisica'] || numeroPasta);
        const fallbackSuffix = (procVal && procVal !== 'PA S/N')
          ? procVal
          : (pastaVal ? `Pasta ${pastaVal}` : 'S/N');
        numeroContrato = `Proc. ${fallbackSuffix}`;
      }

      // 5. Status
      let status: StatusContrato = 'Ativo';
      const sLower = statusRaw.toLowerCase();
      if (sLower.includes('inativ')) status = 'Inativo';
      else if (sLower.includes('rescind')) status = 'Rescindido';
      else if (sLower.includes('suspens')) status = 'Suspenso';

      // 6. Tipo de Contrato
      const tipoRaw = garantirTexto(
        obterValorComMapeamento(
          linha,
          'tipoContratacao',
          [
            'TIP.CONTRATO',
            'tip.contrato',
            'tip. contrato',
            'tipcontrato',
            'tipo_contrato',
            'tip contrato',
            'tipo de contrato',
            'tipo contrato',
            'modalidade',
            'tipo contratacao',
          ],
          mapeamentoCustomizado
        )
      );
      let tipoContratacao: TipoContratacao = 'Pregão';
      const tLower = tipoRaw.toLowerCase();
      if (tLower.includes('dispensa')) tipoContratacao = 'Dispensa';
      else if (tLower.includes('inexig')) tipoContratacao = 'Inexigibilidade';
      else if (tLower.includes('adesao') || tLower.includes('carona')) tipoContratacao = 'Termo de Adesão';
      else if (tLower.includes('concorr')) tipoContratacao = 'Concorrência';

      // 7. Objeto
      let objeto = objetoRaw;
      if (!objeto) {
        objeto = `Contrato administrativo ref. ${numeroContrato}`;
      }

      // 8. Empresa / Fornecedor
      let fornecedor = garantirTexto(
        obterValorComMapeamento(
          linha,
          'fornecedor',
          ['EMPRESA', 'empresa', 'fornecedor', 'razao social', 'contratada', 'credor'],
          mapeamentoCustomizado
        )
      );
      if (!fornecedor) {
        fornecedor = 'Empresa Contratada / A Identificar';
      }

      // 9. Início da Vigência
      const inicioVigenciaRaw = obterValorComMapeamento(
        linha,
        'inicioVigencia',
        [
          'INICIO VIGÊNCIA PERÍODO 12 MESES',
          'inicio vigencia periodo 12 meses',
          'inicio vigência período 12 meses',
          'inicio_vigencia',
          'inicio vigencia',
          'data inicio',
          'vigencia inicio',
          'inicio',
        ],
        mapeamentoCustomizado
      );
      let inicioVigencia = normalizarDataBR(inicioVigenciaRaw);
      if (!inicioVigencia) {
        inicioVigencia = new Date().toISOString().split('T')[0];
      }

      // 10. Final Vigência Período 12 Meses (Vigência Anual)
      const fimVigenciaAnualRaw = obterValorComMapeamento(
        linha,
        'fimVigenciaAnual',
        [
          'FINAL VIGÊNCIA PERÍODO 12 MESES',
          'final vigencia periodo 12 meses',
          'final vigência período 12 meses',
          'final_vigencia_12m',
          'final vigencia 12m',
          'vigencia anual',
          'final vigencia anual',
          'fim vigencia anual',
        ],
        mapeamentoCustomizado
      );
      const fimVigenciaAnual = normalizarDataBR(fimVigenciaAnualRaw);

      // 11. Final Vigência Global do Contrato
      const fimVigenciaGlobalRaw = obterValorComMapeamento(
        linha,
        'fimVigenciaGlobal',
        [
          'FINAL VIGÊNCIA GLOBAL DO CONTRATO',
          'final vigencia global do contrato',
          'final vigência global do contrato',
          'final_vigencia_global',
          'vigencia global',
          'final vigencia global',
          'fim vigencia global',
          'termino vigencia',
          'fim vigencia',
          'data fim',
        ],
        mapeamentoCustomizado
      );
      const fimVigenciaGlobal = normalizarDataBR(fimVigenciaGlobalRaw);

      // Para o vencimento de referência:
      // Utiliza o vencimento anual de 12 meses ou global
      let fimVigencia = fimVigenciaAnual || fimVigenciaGlobal;
      if (!fimVigencia) {
        // Fallback de 12 meses caso a data final esteja em branco
        const dInicio = tratarDataExcel(inicioVigencia) || new Date();
        const dFimEst = new Date(dInicio.getTime());
        dFimEst.setFullYear(dFimEst.getFullYear() + 1);
        fimVigencia = formatarDateParaISO(dFimEst);
        avisos.push(`Linha ${numLinha}: Vencimento não especificado; estimado para ${formatarDateParaISO(dFimEst)}.`);
      }

      // 12. Validade / Duração em Meses
      const validadeRaw = obterValorComMapeamento(
        linha,
        'duracaoMeses',
        ['VALID.', 'VALID', 'valid.', 'valid', 'validade', 'duracao meses', 'prazo meses', 'meses'],
        mapeamentoCustomizado
      );
      const duracaoMeses = normalizarInteiro(validadeRaw, 12);

      // 13. Valores Monetários (Conversão R$ 61.492,02 -> float; R$ 3.972,00 para OTIS)
      const valorMensalRaw = obterValorComMapeamento(
        linha,
        'valorMensal',
        ['VALOR \nMENSAL', 'valor \nmensal', 'VALOR MENSAL', 'valor mensal', 'valor_mensal', 'mensal', 'valor mes'],
        mapeamentoCustomizado
      );
      let valorMensal = extrairValorMonetario(valorMensalRaw);

      const valorAnualRaw = obterValorComMapeamento(
        linha,
        'valorAnual',
        ['VALOR ANUAL', 'valor anual', 'valor_annual', 'valor_anual', 'anual', 'valor global', 'valor total'],
        mapeamentoCustomizado
      );
      let valorAnual = extrairValorMonetario(valorAnualRaw);

      // Se um dos valores estiver ausente, deriva proporcionalmente pela validade (meses)
      if (valorAnual === 0 && valorMensal > 0) {
        valorAnual = Math.round(valorMensal * duracaoMeses * 100) / 100;
      } else if (valorMensal === 0 && valorAnual > 0 && duracaoMeses > 0) {
        valorMensal = Math.round((valorAnual / duracaoMeses) * 100) / 100;
      }

      // 14. Dias faltantes pré-calculados na planilha ou calculados dinamicamente
      const diasFaltantesAnualRaw = obterValorComMapeamento(
        linha,
        'diasFaltantesAnual',
        [
          'VIGÊNCIA ANUAL (Dias que faltam...)',
          'vigencia anual dias que faltam',
          'dias que faltam verificacao',
          'dias faltam anual',
        ],
        mapeamentoCustomizado
      );
      const diasFaltantesAnual = diasFaltantesAnualRaw
        ? normalizarInteiro(diasFaltantesAnualRaw)
        : (fimVigenciaAnual ? calcularDiasRestantes(fimVigenciaAnual) : undefined);

      const diasFaltantesGlobalRaw = obterValorComMapeamento(
        linha,
        'diasFaltantesGlobal',
        [
          'VIGÊNCIA GLOBAL DO CONTRATO (DIAS PARA VENCER)',
          'vigencia global do contrato dias para vencer',
          'dias para vencer',
          'dias faltam global',
        ],
        mapeamentoCustomizado
      );
      const diasFaltantesGlobal = diasFaltantesGlobalRaw
        ? normalizarInteiro(diasFaltantesGlobalRaw)
        : (fimVigenciaGlobal ? calcularDiasRestantes(fimVigenciaGlobal) : undefined);

      // 15. Observação
      const observacoes = garantirTexto(
        obterValorComMapeamento(
          linha,
          'observacoes',
          ['OBSERVAÇÃO', 'observação', 'observacao', 'observações', 'observacoes', 'obs', 'notas', 'historico', 'histórico'],
          mapeamentoCustomizado,
          true
        )
      );

      // 16. Fiscal do Contrato
      const fiscalContrato =
        garantirTexto(
          obterValorComMapeamento(
            linha,
            'fiscalContrato',
            [
              'FISCAL DO CONTRATO',
              'fiscal do contrato',
              'fiscal',
              'fiscal contrato',
              'gestor contrato',
              'fiscal titular',
            ],
            mapeamentoCustomizado
          )
        ) || (fiscalRaw || 'Fiscal Designado');

      // 17. CNPJ opcional se existir na linha
      const cnpjFornecedor =
        normalizarCNPJ(
          obterValorComMapeamento(
            linha,
            'cnpjFornecedor',
            ['cnpj', 'cnpj fornecedor', 'cpf cnpj'],
            mapeamentoCustomizado
          )
        ) || '00.000.000/0000-00';

      // Extrai o ano do contrato (ex: "018/2024" -> 2024)
      let ano = new Date().getFullYear();
      const matchAno = String(numeroContrato).match(/\/(\d{4})/);
      if (matchAno) {
        ano = parseInt(matchAno[1], 10);
      }

      const contrato: Contrato = {
        id: `cont-${Date.now()}-${idx}`,
        status,
        numeroPasta,
        numeroContrato,
        ano,
        processoOrigem,
        tipoContratacao,
        objeto,
        fornecedor,
        cnpjFornecedor,
        inicioVigencia,
        fimVigencia,
        fimVigenciaAnual: fimVigenciaAnual || undefined,
        fimVigenciaGlobal: fimVigenciaGlobal || undefined,
        duracaoMeses,
        valorMensal,
        valorAnual,
        diasFaltantesAnual,
        diasFaltantesGlobal,
        fiscalContrato,
        observacoes,
        aditivos: [],
      };

      dadosValidos.push(contrato);
    } catch (errLinha) {
      console.error(`Erro ao analisar linha ${numLinha}:`, errLinha);
      avisos.push(`Linha ${numLinha}: Não foi possível ler todos os campos.`);
    }
  });

  return {
    sucesso: erros.length === 0,
    tipo: 'contratos',
    totalLinhasLidas: linhas.length,
    dadosValidos,
    erros,
    avisos,
    abaLida: nomeAba,
  };
}

/**
 * =============================================================================
 * PARSER 2: CONTROLE DE PROCESSOS E DEMANDAS (OU ACOMPANHAMENTO DE PRAZOS / SLA)
 * =============================================================================
 */
export function parsePlanilhaProcessos(
  linhas: Record<string, any>[],
  nomeAba?: string,
  mapeamentoCustomizado?: Record<string, string>
): ResultadoParsePlanilha<ProcessoDemanda> {
  const dadosValidos: ProcessoDemanda[] = [];
  const erros: LinhaErroImportacao[] = [];
  const avisos: string[] = [];

  linhas.forEach((linha, idx) => {
    const numLinha = idx + 2;

    const numeroProcesso = obterValorComMapeamento(
      linha,
      'numeroProcesso',
      [
        'numero processo',
        'processo',
        'pa',
        'num processo',
        'nr processo',
        'demanda',
      ],
      mapeamentoCustomizado
    );

    const objetoResumido = obterValorComMapeamento(
      linha,
      'objetoResumido',
      ['objeto resumido', 'objeto', 'descricao', 'demanda'],
      mapeamentoCustomizado,
      true
    );

    const responsavel = obterValorComMapeamento(
      linha,
      'responsavel',
      [
        'responsavel',
        'fiscal',
        'pregoeiro',
        'comprador',
        'servidor',
      ],
      mapeamentoCustomizado
    );

    if (!numeroProcesso && !objetoResumido) return;

    if (!numeroProcesso) {
      erros.push({
        linha: numLinha,
        campo: 'Número do Processo',
        mensagem: 'Número do processo não informado.',
      });
      return;
    }

    if (!objetoResumido) {
      erros.push({
        linha: numLinha,
        campo: 'Objeto Resumido',
        mensagem: 'Objeto do processo não preenchido.',
      });
      return;
    }

    const exercicioRaw = obterValorComMapeamento(
      linha,
      'exercicio',
      ['exercicio', 'ano', 'ano processo'],
      mapeamentoCustomizado
    );
    let exercicio = normalizarInteiro(exercicioRaw, 0);
    if (!exercicio) {
      const matchAno = numeroProcesso.match(/\/(\d{4})/);
      exercicio = matchAno ? parseInt(matchAno[1], 10) : new Date().getFullYear();
    }

    const departamento = obterValorComMapeamento(
      linha,
      'departamento',
      [
        'departamento',
        'setor',
        'secretaria',
        'unidade',
        'orgao',
      ],
      mapeamentoCustomizado
    );

    const modalidadeRaw = obterValorComMapeamento(
      linha,
      'modalidade',
      ['modalidade', 'tipo', 'forma'],
      mapeamentoCustomizado
    );
    let modalidade: ProcessoDemanda['modalidade'] = 'Pregão Eletrônico';
    const mLower = modalidadeRaw.toLowerCase();
    if (mLower.includes('dispensa')) modalidade = 'Dispensa';
    else if (mLower.includes('inexig')) modalidade = 'Inexigibilidade';
    else if (mLower.includes('concorr')) modalidade = 'Concorrência';
    else if (mLower.includes('adesao') || mLower.includes('carona')) modalidade = 'Termo de Adesão';
    else if (mLower.includes('chamamento')) modalidade = 'Chamamento Público';

    const dataRecRaw = obterValorComMapeamento(
      linha,
      'dataRecebimento',
      [
        'data recebimento',
        'recebimento',
        'data entrada',
        'abertura',
        'data abertura',
      ],
      mapeamentoCustomizado
    );
    let dataRecebimento = normalizarDataBR(dataRecRaw);
    if (!dataRecebimento) {
      dataRecebimento = new Date().toISOString().split('T')[0];
      avisos.push(`Linha ${numLinha}: Data de recebimento não preenchida; definida para hoje.`);
    }

    const dataPrevRaw = obterValorComMapeamento(
      linha,
      'dataPrevistaConclusao',
      [
        'data prevista conclusao',
        'previsao conclusao',
        'data prevista',
        'prazo previsto',
      ],
      mapeamentoCustomizado
    );
    let dataPrevistaConclusao = normalizarDataBR(dataPrevRaw);
    if (!dataPrevistaConclusao) {
      const d = new Date(dataRecebimento + 'T00:00:00');
      d.setDate(d.getDate() + 60);
      dataPrevistaConclusao = d.toISOString().split('T')[0];
    }

    const dataAssinaturaRaw = obterValorComMapeamento(
      linha,
      'dataPrevistaAssinatura',
      [
        'data prevista assinatura',
        'previsao assinatura',
      ],
      mapeamentoCustomizado
    );
    const dataPrevistaAssinatura = normalizarDataBR(dataAssinaturaRaw) || undefined;

    const dataRealRaw = obterValorComMapeamento(
      linha,
      'dataRealConclusao',
      [
        'data real conclusao',
        'data conclusao',
        'conclusao',
        'data finalizacao',
      ],
      mapeamentoCustomizado
    );
    const dataRealConclusao = normalizarDataBR(dataRealRaw) || undefined;

    const etapaRaw = obterValorComMapeamento(
      linha,
      'etapaAtual',
      ['etapa atual', 'etapa', 'fase', 'status'],
      mapeamentoCustomizado
    );
    let etapaAtual: EtapaProcesso = 'Elaboração ETP/TR';
    const eLower = etapaRaw.toLowerCase();
    if (eLower.includes('etp') || eLower.includes('tr')) etapaAtual = 'Elaboração ETP/TR';
    else if (eLower.includes('preco') || eLower.includes('pesquisa') || eLower.includes('cotacao')) etapaAtual = 'Pesquisa de Preços';
    else if (eLower.includes('jurid') || eLower.includes('parecer')) etapaAtual = 'Parecer Jurídico';
    else if (eLower.includes('edital') || eLower.includes('publicac')) etapaAtual = 'Publicação de Edital';
    else if (eLower.includes('disputa') || eLower.includes('sessao')) etapaAtual = 'Sessão Pública / Disputa';
    else if (eLower.includes('julgamento') || eLower.includes('habilit')) etapaAtual = 'Julgamento / Habilitação';
    else if (eLower.includes('adjudic') || eLower.includes('homolog')) etapaAtual = 'Adjudicação / Homologação';
    else if (eLower.includes('assinatura') || eLower.includes('empenho')) etapaAtual = 'Assinatura Contrato / Empenho';
    else if (eLower.includes('concluid') || dataRealConclusao) etapaAtual = 'Concluído';
    else if (eLower.includes('cancel') || eLower.includes('revogad')) etapaAtual = 'Cancelado / Revogado';

    const observacoes = obterValorComMapeamento(
      linha,
      'observacoes',
      ['observacoes', 'observacao', 'obs', 'historico', 'notas'],
      mapeamentoCustomizado,
      true
    );

    const proc: ProcessoDemanda = {
      id: `proc-${Date.now()}-${idx}`,
      numeroProcesso,
      exercicio,
      objetoResumido,
      responsavel: responsavel || 'Fiscal Designado',
      departamento: departamento || undefined,
      modalidade,
      dataRecebimento,
      dataPrevistaConclusao,
      dataPrevistaAssinatura,
      dataRealConclusao,
      etapaAtual,
      observacoes,
      historico: [
        {
          id: `h-${Date.now()}-${idx}`,
          data: dataRecebimento,
          etapa: etapaAtual,
          usuario: responsavel || 'Importação Oficial',
          observacao: 'Demanda importada da planilha de controle.',
        },
      ],
    };

    dadosValidos.push(proc);
  });

  return {
    sucesso: erros.length === 0,
    tipo: 'processos',
    totalLinhasLidas: linhas.length,
    dadosValidos,
    erros,
    avisos,
    abaLida: nomeAba,
  };
}

export interface ItemProcessoSequencial {
  processo: ProcessoDemanda;
  sequencial?: RegistroSequencial;
}

/**
 * =============================================================================
 * PARSER 2B: PROCESSOS & SEQUENCIAIS (OC/OF/PA)
 * Mapeia processos administrativos e, quando presentes, ordens sequenciais de
 * compra (OC), fornecimento (OF) ou processos (PA).
 * Salva simultaneamente em `processos` e `gerador_sequenciais`.
 * =============================================================================
 */
export function parsePlanilhaProcessosESequenciais(
  linhas: Record<string, any>[],
  nomeAba?: string,
  mapeamentoCustomizado?: Record<string, string>
): ResultadoParsePlanilha<ItemProcessoSequencial> {
  const dadosValidos: ItemProcessoSequencial[] = [];
  const erros: LinhaErroImportacao[] = [];
  const avisos: string[] = [];

  linhas.forEach((linha, idx) => {
    const numLinha = idx + 2;

    const numeroProcesso = obterValorComMapeamento(
      linha,
      'numeroProcesso',
      [
        'numero processo',
        'processo',
        'pa',
        'num processo',
        'nr processo',
        'demanda',
      ],
      mapeamentoCustomizado
    );

    const objetoResumido = obterValorComMapeamento(
      linha,
      'objetoResumido',
      ['objeto resumido', 'objeto', 'descricao', 'demanda'],
      mapeamentoCustomizado,
      true
    );

    const responsavel = obterValorComMapeamento(
      linha,
      'responsavel',
      [
        'responsavel',
        'fiscal',
        'pregoeiro',
        'comprador',
        'servidor',
      ],
      mapeamentoCustomizado
    );

    if (!numeroProcesso && !objetoResumido) return;

    if (!numeroProcesso) {
      erros.push({
        linha: numLinha,
        campo: 'Número do Processo',
        mensagem: 'Número do processo não informado.',
      });
      return;
    }

    if (!objetoResumido) {
      erros.push({
        linha: numLinha,
        campo: 'Objeto Resumido',
        mensagem: 'Objeto do processo não informado.',
      });
      return;
    }

    const exercicioRaw = obterValorComMapeamento(
      linha,
      'exercicio',
      ['exercicio', 'ano', 'ano processo'],
      mapeamentoCustomizado
    );
    let exercicio = normalizarInteiro(exercicioRaw, 0);
    if (!exercicio) {
      const matchAno = numeroProcesso.match(/\/(\d{4})/);
      exercicio = matchAno ? parseInt(matchAno[1], 10) : new Date().getFullYear();
    }

    const departamento = obterValorComMapeamento(
      linha,
      'departamento',
      [
        'departamento',
        'setor',
        'secretaria',
        'unidade',
        'orgao',
      ],
      mapeamentoCustomizado
    );

    const modalidadeRaw = obterValorComMapeamento(
      linha,
      'modalidade',
      ['modalidade', 'tipo', 'forma'],
      mapeamentoCustomizado
    );
    let modalidade: ProcessoDemanda['modalidade'] = 'Pregão Eletrônico';
    const mLower = modalidadeRaw.toLowerCase();
    if (mLower.includes('dispensa')) modalidade = 'Dispensa';
    else if (mLower.includes('inexig')) modalidade = 'Inexigibilidade';
    else if (mLower.includes('concorr')) modalidade = 'Concorrência';
    else if (mLower.includes('adesao') || mLower.includes('carona')) modalidade = 'Termo de Adesão';
    else if (mLower.includes('chamamento')) modalidade = 'Chamamento Público';

    const dataRecRaw = obterValorComMapeamento(
      linha,
      'dataRecebimento',
      [
        'data recebimento',
        'recebimento',
        'data entrada',
        'abertura',
        'data abertura',
      ],
      mapeamentoCustomizado
    );
    let dataRecebimento = normalizarDataBR(dataRecRaw) || new Date().toISOString().split('T')[0];

    const dataPrevRaw = obterValorComMapeamento(
      linha,
      'dataPrevistaConclusao',
      [
        'data prevista conclusao',
        'previsao conclusao',
        'data prevista',
        'prazo previsto',
      ],
      mapeamentoCustomizado
    );
    let dataPrevistaConclusao = normalizarDataBR(dataPrevRaw);
    if (!dataPrevistaConclusao) {
      const d = new Date(dataRecebimento + 'T00:00:00');
      d.setDate(d.getDate() + 60);
      dataPrevistaConclusao = d.toISOString().split('T')[0];
    }

    const dataAssinaturaRaw = obterValorComMapeamento(
      linha,
      'dataPrevistaAssinatura',
      [
        'data prevista assinatura',
        'previsao assinatura',
      ],
      mapeamentoCustomizado
    );
    const dataPrevistaAssinatura = normalizarDataBR(dataAssinaturaRaw) || undefined;

    const dataRealRaw = obterValorComMapeamento(
      linha,
      'dataRealConclusao',
      [
        'data real conclusao',
        'data conclusao',
        'conclusao',
      ],
      mapeamentoCustomizado
    );
    const dataRealConclusao = normalizarDataBR(dataRealRaw) || undefined;

    const etapaRaw = obterValorComMapeamento(
      linha,
      'etapaAtual',
      ['etapa atual', 'etapa', 'fase', 'status'],
      mapeamentoCustomizado
    );
    let etapaAtual: EtapaProcesso = 'Elaboração ETP/TR';
    const eLower = etapaRaw.toLowerCase();
    if (eLower.includes('etp') || eLower.includes('tr')) etapaAtual = 'Elaboração ETP/TR';
    else if (eLower.includes('preco') || eLower.includes('pesquisa') || eLower.includes('cotacao')) etapaAtual = 'Pesquisa de Preços';
    else if (eLower.includes('jurid') || eLower.includes('parecer')) etapaAtual = 'Parecer Jurídico';
    else if (eLower.includes('edital') || eLower.includes('publicac')) etapaAtual = 'Publicação de Edital';
    else if (eLower.includes('disputa') || eLower.includes('sessao')) etapaAtual = 'Sessão Pública / Disputa';
    else if (eLower.includes('julgamento') || eLower.includes('habilit')) etapaAtual = 'Julgamento / Habilitação';
    else if (eLower.includes('adjudic') || eLower.includes('homolog')) etapaAtual = 'Adjudicação / Homologação';
    else if (eLower.includes('assinatura') || eLower.includes('empenho')) etapaAtual = 'Assinatura Contrato / Empenho';
    else if (eLower.includes('concluid') || dataRealConclusao) etapaAtual = 'Concluído';
    else if (eLower.includes('cancel') || eLower.includes('revogad')) etapaAtual = 'Cancelado / Revogado';

    const observacoes = obterValorComMapeamento(
      linha,
      'observacoes',
      ['observacoes', 'observacao', 'obs'],
      mapeamentoCustomizado,
      true
    );

    const processo: ProcessoDemanda = {
      id: `proc-${Date.now()}-${idx}`,
      numeroProcesso,
      exercicio,
      objetoResumido,
      responsavel: responsavel || 'Fiscal Designado',
      departamento: departamento || undefined,
      modalidade,
      dataRecebimento,
      dataPrevistaConclusao,
      dataPrevistaAssinatura,
      dataRealConclusao,
      etapaAtual,
      observacoes,
      historico: [
        {
          id: `h-${Date.now()}-${idx}`,
          data: dataRecebimento,
          etapa: etapaAtual,
          usuario: responsavel || 'Importação Oficial',
          observacao: 'Demanda importada da planilha de processos.',
        },
      ],
    };

    // Identificação de Sequenciais (OC, OF, PA)
    let sequencial: RegistroSequencial | undefined;
    const tipoSeqRaw = obterValorComMapeamento(
      linha,
      'tipoSequencial',
      [
        'tipo sequencial',
        'tipo ordem',
        'tipo seq',
        'sequencial tipo',
        'oc of pa',
        'tipo documento',
      ],
      mapeamentoCustomizado
    );
    const numSeqRaw = obterValorComMapeamento(
      linha,
      'numeroSequencial',
      [
        'numero sequencial',
        'ordem sequencial',
        'num sequencial',
        'codigo sequencial',
        'sequencial',
      ],
      mapeamentoCustomizado
    );
    const codigoFormatadoRaw = obterValorComMapeamento(
      linha,
      'codigoFormatado',
      [
        'codigo formatado',
        'codigo ordem',
        'numero ordem',
        'ordem compra',
        'ordem fornecimento',
      ],
      mapeamentoCustomizado
    );

    if (tipoSeqRaw || numSeqRaw || codigoFormatadoRaw) {
      let tipoSeq: TipoSequencial = 'PA';
      const tsLower = (tipoSeqRaw || codigoFormatadoRaw).toLowerCase();
      if (tsLower.includes('of') || tsLower.includes('fornecimento')) tipoSeq = 'OF';
      else if (tsLower.includes('oc') || tsLower.includes('compra')) tipoSeq = 'OC';

      const numSeq = normalizarInteiro(numSeqRaw, idx + 1);
      const codigoFormatado =
        codigoFormatadoRaw || `${tipoSeq} ${String(numSeq).padStart(4, '0')}/${exercicio}`;

      const valorTotalRaw = obterValorComMapeamento(
        linha,
        'valorTotal',
        ['valor total', 'valor', 'total'],
        mapeamentoCustomizado
      );
      const valorTotal = normalizarMoeda(valorTotalRaw);

      const fornecedor = obterValorComMapeamento(
        linha,
        'fornecedor',
        ['fornecedor', 'empresa', 'destinatario'],
        mapeamentoCustomizado
      );
      const contratoOrigem = obterValorComMapeamento(
        linha,
        'contratoOrigem',
        ['contrato origem', 'contrato', 'num contrato'],
        mapeamentoCustomizado
      );

      sequencial = {
        id: `seq-${Date.now()}-${idx}`,
        tipo: tipoSeq,
        numeroSequencial: numSeq,
        ano: exercicio,
        codigoFormatado,
        processoOrigem: numeroProcesso,
        contratoOrigem: contratoOrigem || undefined,
        fornecedor: fornecedor || undefined,
        destinatario: departamento || undefined,
        objeto: objetoResumido,
        valorTotal: valorTotal || undefined,
        dataGeracao: `${dataRecebimento} 09:00`,
        geradoPor: responsavel || 'Setor de Compras',
        observacoes,
      };
    }

    dadosValidos.push({ processo, sequencial });
  });

  return {
    sucesso: erros.length === 0,
    tipo: 'processos_sequenciais',
    totalLinhasLidas: linhas.length,
    dadosValidos,
    erros,
    avisos,
    abaLida: nomeAba,
  };
}

/**
 * =============================================================================
 * PARSER 4: PRAZOS & SLA (DEMANDA / EXECUÇÃO)
 * Mapeia prazos regulamentares, datas de atendimento e cálculo de dias úteis
 * Salva exclusivamente na tabela: `prazos_sla`.
 * =============================================================================
 */
export function parsePlanilhaPrazosSLA(
  linhas: Record<string, any>[],
  nomeAba?: string,
  mapeamentoCustomizado?: Record<string, string>
): ResultadoParsePlanilha<PrazoSLARegistro> {
  const dadosValidos: PrazoSLARegistro[] = [];
  const erros: LinhaErroImportacao[] = [];
  const avisos: string[] = [];

  linhas.forEach((linha, idx) => {
    const numLinha = idx + 2;

    const numeroProcesso = obterValorComMapeamento(
      linha,
      'numeroProcesso',
      [
        'numero processo',
        'processo',
        'demanda',
        'pa',
        'numero demanda',
        'protocolo',
      ],
      mapeamentoCustomizado
    );

    const objeto = obterValorComMapeamento(
      linha,
      'objeto',
      ['objeto da demanda', 'objeto', 'demanda', 'descricao', 'objeto resumido'],
      mapeamentoCustomizado,
      true
    );

    const responsavel = obterValorComMapeamento(
      linha,
      'responsavel',
      [
        'responsavel',
        'fiscal',
        'pregoeiro',
        'servidor',
        'comprador',
      ],
      mapeamentoCustomizado
    );

    const departamento = obterValorComMapeamento(
      linha,
      'departamento',
      [
        'departamento',
        'setor',
        'secretaria',
        'unidade',
        'orgao',
      ],
      mapeamentoCustomizado
    );

    if (!numeroProcesso && !objeto) return;

    if (!numeroProcesso) {
      erros.push({
        linha: numLinha,
        campo: 'Número do Processo / Demanda',
        mensagem: 'Número do processo ou demanda não informado.',
      });
      return;
    }

    const exercicioRaw = obterValorComMapeamento(
      linha,
      'exercicio',
      ['exercicio', 'ano'],
      mapeamentoCustomizado
    );
    let exercicio = normalizarInteiro(exercicioRaw, 0);
    if (!exercicio) {
      const matchAno = numeroProcesso.match(/\/(\d{4})/);
      exercicio = matchAno ? parseInt(matchAno[1], 10) : new Date().getFullYear();
    }

    const dataRecebimentoRaw = obterValorComMapeamento(
      linha,
      'dataRecebimento',
      [
        'data recebimento',
        'recebimento',
        'data entrada',
        'entrada',
        'abertura',
      ],
      mapeamentoCustomizado
    );
    const dataRecebimento = normalizarDataBR(dataRecebimentoRaw) || new Date().toISOString().split('T')[0];

    const dataPrevRaw = obterValorComMapeamento(
      linha,
      'dataPrevistaConclusao',
      [
        'data prevista conclusao',
        'previsao conclusao',
        'data prevista',
        'prazo previsto',
        'previsao',
      ],
      mapeamentoCustomizado
    );
    let dataPrevistaConclusao = normalizarDataBR(dataPrevRaw);
    if (!dataPrevistaConclusao) {
      const d = new Date(dataRecebimento + 'T00:00:00');
      d.setDate(d.getDate() + 60);
      dataPrevistaConclusao = d.toISOString().split('T')[0];
    }

    const dataRealRaw = obterValorComMapeamento(
      linha,
      'dataRealConclusao',
      [
        'data real conclusao',
        'data conclusao',
        'conclusao',
        'data finalizacao',
      ],
      mapeamentoCustomizado
    );
    const dataRealConclusao = normalizarDataBR(dataRealRaw) || undefined;

    const etapaRaw = obterValorComMapeamento(
      linha,
      'etapaAtual',
      ['etapa atual', 'etapa', 'fase', 'status'],
      mapeamentoCustomizado
    );
    const etapaAtual = etapaRaw || (dataRealConclusao ? 'Concluído' : 'Em Análise');

    // Tempo gasto em dias úteis
    const tempoGastoRaw = obterValorComMapeamento(
      linha,
      'tempoGastoDiasUteis',
      [
        'tempo gasto em dias uteis',
        'tempo gasto dias uteis',
        'tempo gasto',
        'dias uteis',
      ],
      mapeamentoCustomizado
    );
    let tempoGastoDiasUteis = normalizarInteiro(tempoGastoRaw, -1);
    if (tempoGastoDiasUteis < 0) {
      tempoGastoDiasUteis = calcularDiasUteis(
        dataRecebimento,
        dataRealConclusao || new Date().toISOString().split('T')[0]
      );
    }

    // Status de Entrega (Dentro do Prazo / Com Atraso / Em Andamento)
    const statusEntregaRaw = obterValorComMapeamento(
      linha,
      'statusEntrega',
      [
        'status de entrega',
        'status entrega',
        'sla status',
        'status sla',
      ],
      mapeamentoCustomizado
    );
    let statusEntrega: 'Dentro do Prazo' | 'Com Atraso' | 'Em Andamento' = 'Em Andamento';
    const seLower = statusEntregaRaw.toLowerCase();
    if (seLower.includes('dentro') || seLower.includes('no prazo')) {
      statusEntrega = 'Dentro do Prazo';
    } else if (seLower.includes('atraso') || seLower.includes('fora do prazo')) {
      statusEntrega = 'Com Atraso';
    } else if (dataRealConclusao) {
      statusEntrega = dataRealConclusao <= dataPrevistaConclusao ? 'Dentro do Prazo' : 'Com Atraso';
    } else {
      const hoje = new Date().toISOString().split('T')[0];
      statusEntrega = hoje <= dataPrevistaConclusao ? 'Em Andamento' : 'Com Atraso';
    }

    const observacoes = obterValorComMapeamento(
      linha,
      'observacoes',
      ['observacoes', 'observacao', 'obs'],
      mapeamentoCustomizado,
      true
    );

    dadosValidos.push({
      id: `sla-${Date.now()}-${idx}`,
      numeroProcesso,
      exercicio,
      objeto: objeto || 'Demanda de Contratação',
      responsavel: responsavel || 'Fiscal Designado',
      departamento: departamento || undefined,
      dataRecebimento,
      dataPrevistaConclusao,
      dataRealConclusao,
      tempoGastoDiasUteis,
      statusEntrega,
      etapaAtual,
      observacoes,
    });
  });

  return {
    sucesso: erros.length === 0,
    tipo: 'prazos_sla',
    totalLinhasLidas: linhas.length,
    dadosValidos,
    erros,
    avisos,
    abaLida: nomeAba,
  };
}

/**
 * Sanitiza links e URLs para garantir navegação segura com prefixo http:// ou https://
 * Se for link sem protocolo (ex: www.compras.gov.br ou compras.gov.br), adiciona https://
 * Se for vazio ou hífen ('-', 'n/a', 'sem link'), retorna vazio ('')
 * Se for link com http:// ou https://, mantém o link limpo com .trim()
 */
export function sanitizarUrl(val: any): string {
  if (val === null || val === undefined) return '';
  const str = String(val).trim();
  if (!str) return '';

  const lower = str.toLowerCase();
  if (
    lower === '-' ||
    lower === '--' ||
    lower === '---' ||
    lower === 'n/a' ||
    lower === 'na' ||
    lower === 'sem link' ||
    lower === 'sem url' ||
    lower === 'sem site' ||
    lower === 'nao possui' ||
    lower === 'não possui' ||
    lower === 'nenhum' ||
    lower === 'none' ||
    lower === 'null'
  ) {
    return '';
  }

  // Se já possui protocolo http:// ou https://
  if (/^https?:\/\//i.test(str)) {
    return str;
  }

  // Se começa com www. ou contém domínio com ponto sem espaços
  if (/^www\./i.test(str) || (str.includes('.') && !str.includes(' '))) {
    return `https://${str}`;
  }

  return str;
}

/**
 * =============================================================================
 * PARSER 3: COFRE DE SENHAS & ACESSOS
 * Mapeia rigorosamente APENAS as 4 colunas abaixo, ignorando colunas extras:
 * 1. empresa (ou Empresa, EMPRESA, Sistema, Portal)
 * 2. link (ou Link, LINK, URL, Site)
 * 3. login (ou Login, LOGIN, Usuário, User)
 * 4. senha (ou Senha, SENHA, Password)
 *
 * Tratamento e tolerância:
 * - Conversão de cabeçalhos sem acentos/espaços/maiúsculas (normalizarChave)
 * - Sanitização com .trim() em todos os campos
 * - Validação de link com protocolo automático ou vazio para hífens/n/a
 * =============================================================================
 */
export function parsePlanilhaCredenciais(
  linhas: Record<string, any>[],
  nomeAba?: string,
  mapeamentoCustomizado?: Record<string, string>
): ResultadoParsePlanilha<CredencialAcesso> {
  const dadosValidos: CredencialAcesso[] = [];
  const erros: LinhaErroImportacao[] = [];
  const avisos: string[] = [];

  linhas.forEach((linha, idx) => {
    const numLinha = idx + 2;

    // 1. Coluna 'empresa' (ou Empresa, EMPRESA, Sistema, Portal)
    const empresaRaw = obterValorComMapeamento(
      linha,
      'empresa',
      [
        'empresa',
        'sistema',
        'portal',
        'plataforma',
        'nome da empresa',
        'nome do sistema',
        'orgao',
        'orgao sistema',
        'sistema portal',
        'portal sistema',
        'site nome',
        'nome',
      ],
      mapeamentoCustomizado
    );
    const empresa = String(empresaRaw || '').trim();

    // 2. Coluna 'link' (ou Link, LINK, URL, Site)
    const linkRaw = obterValorComMapeamento(
      linha,
      'link',
      [
        'link',
        'url',
        'site',
        'link do site',
        'link site',
        'endereco',
        'endereco web',
        'portal url',
        'link de acesso',
        'link portal',
        'pagina',
        'web',
      ],
      mapeamentoCustomizado
    );
    const link = sanitizarUrl(linkRaw);

    // 3. Coluna 'login' (ou Login, LOGIN, Usuário, User)
    const loginRaw = obterValorComMapeamento(
      linha,
      'login',
      [
        'login',
        'usuario',
        'user',
        'nome de usuario',
        'usuario login',
        'login usuario',
        'conta',
        'cpf',
        'identificacao',
        'email',
        'e-mail',
      ],
      mapeamentoCustomizado
    );
    const login = String(loginRaw || '').trim();

    // 4. Coluna 'senha' (ou Senha, SENHA, Password)
    const senhaRaw = obterValorComMapeamento(
      linha,
      'senha',
      [
        'senha',
        'password',
        'pass',
        'chave',
        'token',
        'codigo de acesso',
        'pin',
        'segredo',
      ],
      mapeamentoCustomizado
    );
    const senha = String(senhaRaw || '').trim();

    // Ignora linha se as 4 colunas estiverem completamente vazias
    if (!empresa && !link && !login && !senha) {
      return;
    }

    if (!empresa) {
      erros.push({
        linha: numLinha,
        campo: 'empresa',
        mensagem: 'Nome da Empresa / Sistema não informado.',
      });
      return;
    }

    if (!login) {
      erros.push({
        linha: numLinha,
        campo: 'login',
        mensagem: 'Login / Usuário de acesso não informado.',
      });
      return;
    }

    if (!senha) {
      erros.push({
        linha: numLinha,
        campo: 'senha',
        mensagem: 'Senha de acesso não informada.',
      });
      return;
    }

    // Categorização automática contextual
    let categoria: CredencialAcesso['categoria'] = 'Compras Públicas & Licitações';
    const empLower = empresa.toLowerCase();
    const linkLower = link.toLowerCase();

    if (
      empLower.includes('tribunal') ||
      empLower.includes('tce') ||
      empLower.includes('tcu') ||
      linkLower.includes('tce.') ||
      linkLower.includes('tcu.')
    ) {
      categoria = 'Tribunais de Contas & Fiscalização';
    } else if (
      empLower.includes('banco') ||
      empLower.includes('bb') ||
      empLower.includes('caixa') ||
      empLower.includes('financ') ||
      linkLower.includes('bb.com.br')
    ) {
      categoria = 'Sistemas Financeiros & Bancários';
    } else if (
      empLower.includes('sei') ||
      empLower.includes('1doc') ||
      empLower.includes('protocolo') ||
      empLower.includes('interno')
    ) {
      categoria = 'Gestão Interna & Processos (SEI/1Doc)';
    }

    // Mapeamento rigoroso APENAS das 4 colunas, ignorando quaisquer colunas extras
    dadosValidos.push({
      id: `cred-${Date.now()}-${idx}`,
      empresa,
      sistema: empresa,
      categoria,
      login,
      senha,
      link,
      responsavel: 'Setor de Contratações',
      observacoes: 'Credencial importada da planilha de senhas.',
      atualizadoEm: new Date().toISOString().split('T')[0],
    });
  });

  return {
    sucesso: erros.length === 0,
    tipo: 'cofre_senhas',
    totalLinhasLidas: linhas.length,
    dadosValidos,
    erros,
    avisos,
    abaLida: nomeAba,
  };
}

/**
 * Gera arquivo CSV modelo com os cabeçalhos EXATOS da planilha real
 */
export function gerarModeloCSV(tipo: TipoPlanilhaImportacao): string {
  if (tipo === 'contratos') {
    const headers = [
      'STATUS',
      'Número da Pasta Física',
      'Número do contrato',
      'Processos',
      'TIP.CONTRATO',
      'OBJETO',
      'EMPRESA',
      'INICIO VIGÊNCIA PERÍODO 12 MESES',
      'FINAL VIGÊNCIA PERÍODO 12 MESES',
      'FINAL VIGÊNCIA GLOBAL DO CONTRATO',
      'VALID.',
      'VALOR MENSAL',
      'VALOR ANUAL',
      'VIGÊNCIA ANUAL (Dias que faltam verificação...)',
      'VIGÊNCIA GLOBAL DO CONTRATO (DIAS PARA VENCER)',
      'OBSERVAÇÃO',
      'FISCAL DO CONTRATO',
    ];
    const exemplo = [
      'Ativo',
      'CX-04 / 2026',
      '018/2024',
      '481/2024\n572/2025',
      'Pregão',
      'Serviços continuados de limpeza e asseio predial',
      'Limpeza Total Especializada Ltda',
      '25/10/2024',
      '25/10/2025',
      '25/10/2029',
      '12 MESES',
      '61.492,02',
      '737.904,18',
      '19',
      '1100',
      'Processo de renovação em andamento',
      'Marcos Vinicius Tavares',
    ];
    return '\uFEFF' + [headers.join(';'), exemplo.join(';')].join('\r\n');
  }

  if (tipo === 'processos_sequenciais' || tipo === 'processos') {
    const headers = [
      'Número do Processo',
      'Exercício',
      'Objeto Resumido',
      'Responsável',
      'Departamento',
      'Modalidade',
      'Data Recebimento',
      'Data Prevista Conclusão',
      'Data Real Conclusão',
      'Etapa Atual',
      'Tipo Sequencial',
      'Número Sequencial',
      'Código Formatado',
      'Valor Total',
      'Observações',
    ];
    const exemplo = [
      'PA 080/2026',
      '2026',
      'Aquisição de materiais de consumo para a rede municipal',
      'Dr. Ricardo Albuquerque',
      'Secretaria de Saúde',
      'Pregão Eletrônico',
      '15/08/2026',
      '20/10/2026',
      '',
      'Parecer Jurídico',
      'OC',
      '14',
      'OC 0014/2026',
      '45.200,00',
      'Minuta encaminhada à assessoria jurídica.',
    ];
    return '\uFEFF' + [headers.join(';'), exemplo.join(';')].join('\r\n');
  }

  if (tipo === 'prazos_sla') {
    const headers = [
      'Número do Processo',
      'Exercício',
      'Objeto da Demanda',
      'Responsável',
      'Departamento',
      'Data Recebimento',
      'Data Prevista Conclusão',
      'Data Real Conclusão',
      'Etapa Atual',
      'Tempo Gasto Dias Úteis',
      'Status de Entrega',
      'Observações',
    ];
    const exemplo = [
      'PA 014/2026',
      '2026',
      'Contratação de empresa especializada em serviços de limpeza predial',
      'Marcos Vinicius Tavares',
      'Secretaria de Administração',
      '15/01/2026',
      '30/03/2026',
      '25/03/2026',
      'Concluído',
      '48',
      'Dentro do Prazo',
      'Processo concluído com 5 dias de antecedência.',
    ];
    return '\uFEFF' + [headers.join(';'), exemplo.join(';')].join('\r\n');
  }

  // cofre_senhas: RIGOROSAMENTE AS 4 COLUNAS SOLICITADAS
  const headers = ['empresa', 'link', 'login', 'senha'];
  const exemplo = [
    'Compras.gov.br',
    'https://www.gov.br/compras',
    'uasg_pregoeiro',
    'GovCompras#2026',
  ];
  return '\uFEFF' + [headers.join(';'), exemplo.join(';')].join('\r\n');
}

