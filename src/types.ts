export type EtapaProcesso =
  | 'Elaboração ETP/TR'
  | 'Pesquisa de Preços'
  | 'Parecer Jurídico'
  | 'Publicação de Edital'
  | 'Sessão Pública / Disputa'
  | 'Julgamento / Habilitação'
  | 'Adjudicação / Homologação'
  | 'Assinatura Contrato / Empenho'
  | 'Concluído'
  | 'Cancelado / Revogado';

export type StatusPrazo = 'Dentro do Prazo' | 'Com Atraso';

export type AbaSistema =
  | 'dashboard'
  | 'processos'
  | 'contratos'
  | 'cadastros'
  | 'credenciais'
  | 'importacao';

export interface ModalidadeCadastro {
  id: string;
  nome: string;
  fundamentoLegal?: string;
  descricao?: string;
  ativo: boolean;
}

export interface FornecedorCadastro {
  id: string;
  razaoSocial: string;
  cnpj: string;
}

export interface FiscalCadastro {
  id: string;
  nome: string;
  cargoMatricula?: string;
  departamento?: string;
  email?: string;
  telefone?: string;
  ativo: boolean;
}

export interface HistoricoEtapa {
  id: string;
  data: string;
  etapa: EtapaProcesso;
  usuario: string;
  observacao: string;
}

export interface ProcessoDemanda {
  id: string;
  numeroProcesso: string; // Ex: PA 042/2026 ou 01/2026
  exercicio: number; // Ex: 2026
  objetoResumido: string;
  responsavel: string; // Fiscal / Pregoeiro / Comprador
  departamento?: string;
  modalidade: string;
  dataRecebimento: string; // YYYY-MM-DD
  dataPrevistaConclusao: string; // YYYY-MM-DD
  dataPrevistaAssinatura?: string; // YYYY-MM-DD
  dataRealConclusao?: string; // YYYY-MM-DD
  etapaAtual: EtapaProcesso;
  observacoes: string;
  historico: HistoricoEtapa[];
}

export type TipoSequencial = 'OC' | 'OF' | 'PA';

export interface RegistroSequencial {
  id: string;
  tipo: TipoSequencial; // OC = Ordem de Compra, OF = Ordem de Fornecimento, PA = Processo Administrativo
  numeroSequencial: number;
  ano: number;
  codigoFormatado: string; // Ex: "OC 0048/2026"
  processoOrigem?: string;
  contratoOrigem?: string;
  fornecedor?: string;
  destinatario?: string;
  objeto: string;
  valorTotal?: number;
  dataGeracao: string; // YYYY-MM-DD HH:mm
  geradoPor: string;
  observacoes?: string;
}

export type StatusContrato = 'Ativo' | 'Inativo' | 'Rescindido' | 'Suspenso';
export type TipoContratacao = string;

export interface AditivoContrato {
  id: string;
  numero: number;
  tipo: 'Prorrogação de Vigência' | 'Acréscimo de Valor' | 'Supressão' | 'Reajuste / Repactuação' | 'Outros';
  novoFimVigencia?: string;
  valorAditivo?: number;
  dataAssinatura: string;
  justificativa: string;
}

export interface Contrato {
  id: string;
  status: StatusContrato;
  numeroPasta: string; // Ex: "CX-04 / 2026", "Pasta 12"
  numeroContrato: string; // Ex: "014/2026"
  ano: number;
  processoOrigem: string; // Ex: "PA 089/2025"
  tipoContratacao: TipoContratacao;
  objeto: string;
  fornecedor: string;
  cnpjFornecedor: string;
  inicioVigencia: string; // YYYY-MM-DD
  fimVigencia: string; // YYYY-MM-DD
  fimVigenciaAnual?: string;
  fimVigenciaGlobal?: string;
  duracaoMeses: number;
  valorMensal: number;
  valorAnual: number;
  diasFaltantesAnual?: number;
  diasFaltantesGlobal?: number;
  fiscalContrato: string;
  fiscalSubstituto?: string;
  observacoes: string;
  aditivos: AditivoContrato[];
}

export type CategoriaCredencial =
  | 'Compras Públicas & Licitações'
  | 'Tribunais de Contas & Fiscalização'
  | 'Sistemas Financeiros & Bancários'
  | 'Gestão Interna & Processos (SEI/1Doc)'
  | 'Outros Portais';

export interface CredencialAcesso {
  id: string;
  sistema: string;
  empresa?: string;
  categoria: CategoriaCredencial;
  login: string;
  senha: string;
  link: string;
  responsavel: string;
  observacoes: string;
  atualizadoEm: string;
}

export type StatusVencimentoSemaforo = 'verde' | 'amarelo' | 'vermelho';

export interface PrazoSLARegistro {
  id: string;
  numeroProcesso: string;
  exercicio: number;
  objeto: string;
  responsavel: string;
  departamento?: string;
  dataRecebimento: string; // YYYY-MM-DD
  dataPrevistaConclusao: string; // YYYY-MM-DD
  dataRealConclusao?: string; // YYYY-MM-DD
  tempoGastoDiasUteis: number;
  statusEntrega: 'Dentro do Prazo' | 'Com Atraso' | 'Em Andamento';
  diasAtraso?: number;
  etapaAtual: string;
  observacoes?: string;
}
