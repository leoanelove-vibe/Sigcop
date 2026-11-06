import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  DollarSign,
  Download,
  Edit,
  Eye,
  FileCheck,
  FileSpreadsheet,
  FileText,
  Filter,
  FolderOpen,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Contrato, StatusContrato, TipoContratacao } from '../types';
import {
  calcularDiasRestantes,
  formatarDataBR,
  formatarMoeda,
  obterSemaforoContrato,
} from '../utils/dateUtils';
import { formatarMascaraCNPJ } from './CadastrosModule';

export const ContratosModule: React.FC = () => {
  const {
    contratos,
    modalidades,
    fornecedores,
    fiscais,
    adicionarContrato,
    atualizarContrato,
    removerContrato,
    adicionarAditivoContrato,
    exportarContratosCSV,
    mostrarToast,
  } = useApp();

  // Estados de Filtros e Busca
  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState<string>('todos');
  const [filtroFiscal, setFiltroFiscal] = useState<string>('todos');
  const [filtroTipoContratacao, setFiltroTipoContratacao] = useState<string>('todos');
  const [filtroSemaforo, setFiltroSemaforo] = useState<'todos' | 'verde' | 'amarelo' | 'vermelho'>('todos');
  const [ordenacao, setOrdenacao] = useState<'vencimento_asc' | 'vencimento_desc' | 'valor_desc' | 'numero_asc'>('vencimento_asc');

  // Estados de Modais
  const [modalNovoAberto, setModalNovoAberto] = useState(false);
  const [contratoEdicao, setContratoEdicao] = useState<Contrato | null>(null);
  const [modalAditivoAberto, setModalAditivoAberto] = useState(false);
  const [contratoParaAditivo, setContratoParaAditivo] = useState<Contrato | null>(null);
  const [contratoVisualizacao, setContratoVisualizacao] = useState<Contrato | null>(null);
  const [contratoParaExclusao, setContratoParaExclusao] = useState<Contrato | null>(null);

  // Estado de edição manual rápida por célula (quadrado da tabela)
  const [celulaEditando, setCelulaEditando] = useState<{
    contratoId: string;
    coluna: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  } | null>(null);

  // Form State para Cadastro e Edição
  const [formData, setFormData] = useState({
    status: 'Ativo' as StatusContrato,
    numeroPasta: '',
    numeroContrato: '',
    ano: 2026,
    processoOrigem: '',
    tipoContratacao: 'Pregão' as TipoContratacao,
    objeto: '',
    fornecedor: '',
    cnpjFornecedor: '',
    inicioVigencia: new Date().toISOString().split('T')[0],
    fimVigencia: '',
    fimVigenciaGlobal: '',
    duracaoMeses: 12,
    valorMensal: '',
    valorAnual: '',
    fiscalContrato: '',
    fiscalSubstituto: '',
    observacoes: '',
  });

  // Form State para Termo Aditivo
  const [formAditivo, setFormAditivo] = useState({
    tipo: 'Prorrogação de Vigência' as
      | 'Prorrogação de Vigência'
      | 'Acréscimo de Valor'
      | 'Supressão'
      | 'Reajuste / Repactuação'
      | 'Outros',
    novoFimVigencia: '',
    valorAditivo: '',
    justificativa: '',
  });

  // 1. CARDS NO TOPO (MÉTRICAS)
  const metricas = useMemo(() => {
    let totalAtivos = 0;
    let vencimentoProximo = 0; // 30-90 dias (Amarelo)
    let criticos = 0;          // < 30 dias ou Vencidos (Vermelho)
    let totalVerdes = 0;       // > 90 dias
    let valorGlobalAtivos = 0;

    contratos.forEach((c) => {
      if (c.status === 'Ativo') {
        totalAtivos++;
        valorGlobalAtivos += c.valorAnual || 0;
      }

      const sem = obterSemaforoContrato(c.fimVigencia);
      if (sem.status === 'vermelho') {
        criticos++;
      } else if (sem.status === 'amarelo') {
        vencimentoProximo++;
      } else if (sem.status === 'verde') {
        totalVerdes++;
      }
    });

    return { totalAtivos, vencimentoProximo, criticos, totalVerdes, valorGlobalAtivos };
  }, [contratos]);

  // Lista única de Fiscais existentes (combinando cadastro de fiscais + contratos)
  const listaFiscais = useMemo(() => {
    const fiscaisSet = new Set<string>();
    fiscais.filter((f) => f.ativo).forEach((f) => fiscaisSet.add(f.nome.trim()));
    contratos.forEach((c) => {
      if (c.fiscalContrato) fiscaisSet.add(c.fiscalContrato.trim());
    });
    return Array.from(fiscaisSet).sort();
  }, [contratos, fiscais]);

  // Lista única de Modalidades (combinando cadastro de modalidades + contratos)
  const listaModalidades = useMemo(() => {
    const modSet = new Set<string>();
    modalidades.filter((m) => m.ativo).forEach((m) => modSet.add(m.nome.trim()));
    contratos.forEach((c) => {
      if (c.tipoContratacao) modSet.add(c.tipoContratacao.trim());
    });
    return Array.from(modSet);
  }, [contratos, modalidades]);

  // Filtros combinados e ordenação
  const contratosFiltrados = useMemo(() => {
    return contratos
      .filter((c) => {
        // Filtro por Busca
        if (busca) {
          const t = busca.toLowerCase();
          const match =
            c.numeroContrato.toLowerCase().includes(t) ||
            c.numeroPasta.toLowerCase().includes(t) ||
            c.fornecedor.toLowerCase().includes(t) ||
            c.cnpjFornecedor.toLowerCase().includes(t) ||
            c.objeto.toLowerCase().includes(t) ||
            c.processoOrigem.toLowerCase().includes(t) ||
            c.fiscalContrato.toLowerCase().includes(t);
          if (!match) return false;
        }

        // Filtro por Status
        if (filtroStatus !== 'todos' && c.status !== filtroStatus) {
          return false;
        }

        // Filtro por Fiscal
        if (filtroFiscal !== 'todos' && c.fiscalContrato !== filtroFiscal) {
          return false;
        }

        // Filtro por Tipo de Contratação
        if (filtroTipoContratacao !== 'todos' && c.tipoContratacao !== filtroTipoContratacao) {
          return false;
        }

        // Filtro por Semáforo
        if (filtroSemaforo !== 'todos') {
          const sem = obterSemaforoContrato(c.fimVigencia);
          if (sem.status !== filtroSemaforo) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (ordenacao === 'vencimento_asc') {
          return calcularDiasRestantes(a.fimVigencia) - calcularDiasRestantes(b.fimVigencia);
        }
        if (ordenacao === 'vencimento_desc') {
          return calcularDiasRestantes(b.fimVigencia) - calcularDiasRestantes(a.fimVigencia);
        }
        if (ordenacao === 'valor_desc') {
          return (b.valorAnual || 0) - (a.valorAnual || 0);
        }
        if (ordenacao === 'numero_asc') {
          return a.numeroContrato.localeCompare(b.numeroContrato);
        }
        return 0;
      });
  }, [contratos, busca, filtroStatus, filtroFiscal, filtroTipoContratacao, filtroSemaforo, ordenacao]);

  // Abertura de Modal Novo
  const handleAbrirNovoContrato = () => {
    const hoje = new Date().toISOString().split('T')[0];
    const fim = new Date();
    fim.setFullYear(fim.getFullYear() + 1);

    setFormData({
      status: 'Ativo',
      numeroPasta: `CX-0${contratos.length + 5} / 2026`,
      numeroContrato: `0${contratos.length + 12}/2026`,
      ano: 2026,
      processoOrigem: 'PA 042/2026',
      tipoContratacao: listaModalidades[0] || 'Pregão Eletrônico',
      objeto: '',
      fornecedor: '',
      cnpjFornecedor: '',
      inicioVigencia: hoje,
      fimVigencia: fim.toISOString().split('T')[0],
      fimVigenciaGlobal: '',
      duracaoMeses: 12,
      valorMensal: '',
      valorAnual: '',
      fiscalContrato: '',
      fiscalSubstituto: '',
      observacoes: '',
    });
    setContratoEdicao(null);
    setModalNovoAberto(true);
  };

  // Abertura de Modal Editar Completo
  const handleAbrirEditarContrato = (c: Contrato) => {
    setContratoEdicao(c);
    setFormData({
      status: c.status,
      numeroPasta: c.numeroPasta || '',
      numeroContrato: c.numeroContrato || '',
      ano: c.ano || 2026,
      processoOrigem: c.processoOrigem || '',
      tipoContratacao: c.tipoContratacao || 'Pregão',
      objeto: c.objeto || '',
      fornecedor: c.fornecedor || '',
      cnpjFornecedor: c.cnpjFornecedor || '',
      inicioVigencia: c.inicioVigencia || '',
      fimVigencia: c.fimVigencia || '',
      fimVigenciaGlobal: c.fimVigenciaGlobal || '',
      duracaoMeses: c.duracaoMeses || 12,
      valorMensal: String(c.valorMensal ?? ''),
      valorAnual: String(c.valorAnual ?? ''),
      fiscalContrato: c.fiscalContrato || '',
      fiscalSubstituto: c.fiscalSubstituto || '',
      observacoes: c.observacoes || '',
    });
    setModalNovoAberto(true);
  };

  // Iniciar edição manual diretamente na célula clicada pelo ícone de lápis
  const iniciarEdicaoCelula = (c: Contrato, coluna: 1 | 2 | 3 | 4 | 5 | 6 | 7) => {
    setFormData({
      status: c.status,
      numeroPasta: c.numeroPasta || '',
      numeroContrato: c.numeroContrato || '',
      ano: c.ano || 2026,
      processoOrigem: c.processoOrigem || '',
      tipoContratacao: c.tipoContratacao || 'Pregão',
      objeto: c.objeto || '',
      fornecedor: c.fornecedor || '',
      cnpjFornecedor: c.cnpjFornecedor || '',
      inicioVigencia: c.inicioVigencia || '',
      fimVigencia: c.fimVigencia || '',
      fimVigenciaGlobal: c.fimVigenciaGlobal || '',
      duracaoMeses: c.duracaoMeses || 12,
      valorMensal: String(c.valorMensal ?? ''),
      valorAnual: String(c.valorAnual ?? ''),
      fiscalContrato: c.fiscalContrato || '',
      fiscalSubstituto: c.fiscalSubstituto || '',
      observacoes: c.observacoes || '',
    });
    setCelulaEditando({ contratoId: c.id, coluna });
  };

  // Salvar edição manual da célula
  const salvarEdicaoCelula = (c: Contrato) => {
    const vMensal = parseFloat(String(formData.valorMensal).replace(',', '.')) || 0;
    const vAnualParsed = parseFloat(String(formData.valorAnual).replace(',', '.'));
    const vAnual = !isNaN(vAnualParsed) ? vAnualParsed : vMensal * (formData.duracaoMeses || 12);

    atualizarContrato(c.id, {
      status: formData.status,
      numeroPasta: formData.numeroPasta,
      numeroContrato: formData.numeroContrato || c.numeroContrato,
      ano: Number(formData.ano) || c.ano,
      processoOrigem: formData.processoOrigem,
      tipoContratacao: formData.tipoContratacao,
      objeto: formData.objeto,
      fornecedor: formData.fornecedor,
      cnpjFornecedor: formData.cnpjFornecedor,
      inicioVigencia: formData.inicioVigencia,
      fimVigencia: formData.fimVigencia,
      fimVigenciaAnual: formData.fimVigencia,
      fimVigenciaGlobal: formData.fimVigenciaGlobal || undefined,
      duracaoMeses: Number(formData.duracaoMeses) || 12,
      valorMensal: vMensal,
      valorAnual: vAnual,
      fiscalContrato: formData.fiscalContrato,
      fiscalSubstituto: formData.fiscalSubstituto || undefined,
      observacoes: formData.observacoes,
    });
    setCelulaEditando(null);
  };

  // Salvar Contrato (Modal Completo)
  const handleSalvarContrato = (e: React.FormEvent) => {
    e.preventDefault();
    const vMensal = parseFloat(String(formData.valorMensal).replace(',', '.')) || 0;
    let vAnual = parseFloat(String(formData.valorAnual).replace(',', '.'));
    if (isNaN(vAnual)) {
      vAnual = vMensal * (formData.duracaoMeses || 12);
    }

    const numeroContratoFinal =
      formData.numeroContrato.trim() ||
      `Proc. ${formData.processoOrigem.trim() || formData.numeroPasta.trim() || 'S/N'}`;

    if (contratoEdicao) {
      atualizarContrato(contratoEdicao.id, {
        status: formData.status,
        numeroPasta: formData.numeroPasta,
        numeroContrato: numeroContratoFinal,
        ano: Number(formData.ano) || 2026,
        processoOrigem: formData.processoOrigem,
        tipoContratacao: formData.tipoContratacao,
        objeto: formData.objeto,
        fornecedor: formData.fornecedor,
        cnpjFornecedor: formData.cnpjFornecedor,
        inicioVigencia: formData.inicioVigencia,
        fimVigencia: formData.fimVigencia,
        fimVigenciaAnual: formData.fimVigencia,
        fimVigenciaGlobal: formData.fimVigenciaGlobal || undefined,
        duracaoMeses: Number(formData.duracaoMeses) || 12,
        valorMensal: vMensal,
        valorAnual: vAnual,
        fiscalContrato: formData.fiscalContrato,
        fiscalSubstituto: formData.fiscalSubstituto || undefined,
        observacoes: formData.observacoes,
      });
    } else {
      adicionarContrato({
        status: formData.status,
        numeroPasta: formData.numeroPasta,
        numeroContrato: numeroContratoFinal,
        ano: Number(formData.ano) || 2026,
        processoOrigem: formData.processoOrigem,
        tipoContratacao: formData.tipoContratacao,
        objeto: formData.objeto,
        fornecedor: formData.fornecedor,
        cnpjFornecedor: formData.cnpjFornecedor,
        inicioVigencia: formData.inicioVigencia,
        fimVigencia: formData.fimVigencia,
        fimVigenciaAnual: formData.fimVigencia,
        fimVigenciaGlobal: formData.fimVigenciaGlobal || undefined,
        duracaoMeses: Number(formData.duracaoMeses) || 12,
        valorMensal: vMensal,
        valorAnual: vAnual,
        fiscalContrato: formData.fiscalContrato,
        fiscalSubstituto: formData.fiscalSubstituto || undefined,
        observacoes: formData.observacoes,
      });
    }

    setModalNovoAberto(false);
  };

  // Formalização de Aditivo
  const handleSalvarAditivo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contratoParaAditivo || !formAditivo.justificativa) {
      mostrarToast('A justificativa técnica/legal do aditivo é obrigatória.', 'alerta');
      return;
    }

    adicionarAditivoContrato(contratoParaAditivo.id, {
      tipo: formAditivo.tipo,
      novoFimVigencia: formAditivo.novoFimVigencia || undefined,
      valorAditivo: formAditivo.valorAditivo ? parseFloat(formAditivo.valorAditivo) : undefined,
      justificativa: formAditivo.justificativa,
    });

    setModalAditivoAberto(false);
  };

  // Copiar Texto com Notificação
  const copiarParaTransferencia = (texto: string) => {
    navigator.clipboard.writeText(texto);
    mostrarToast(`Copiado: "${texto}"`, 'sucesso');
  };

  // Limpar Filtros
  const handleLimparFiltros = () => {
    setBusca('');
    setFiltroStatus('todos');
    setFiltroFiscal('todos');
    setFiltroTipoContratacao('todos');
    setFiltroSemaforo('todos');
    setOrdenacao('vencimento_asc');
  };

  return (
    <div className="space-y-6">
      {/* =========================================================================
          CABEÇALHO DA SEÇÃO COM AÇÕES PRINCIPAIS
         ========================================================================= */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
              <FileCheck className="w-3.5 h-3.5 mr-1 text-emerald-700" />
              Módulo de Gestão Contratual
            </span>
            <span className="text-xs text-slate-500 font-medium">Lei nº 14.133/2021</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-1">
            Gestão de Contratos, Prazos e Vigências
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Painel dinâmico com controle semafórico de vencimento, alerta de aditivos e monitoramento fiscal.
          </p>
        </div>

        {/* Botões de Ação Exigidos: Cadastrar e Exportar Relatório */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={exportarContratosCSV}
            className="flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-bold transition cursor-pointer shadow-xs active:scale-95"
            title="Exportar dados completos em formato compatível com Excel / CSV"
          >
            <Download className="w-4 h-4 text-emerald-600" />
            <span>Exportar Relatório (CSV)</span>
          </button>

          <button
            onClick={handleAbrirNovoContrato}
            className="flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold transition cursor-pointer shadow-md shadow-emerald-700/20 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Cadastrar Novo Contrato</span>
          </button>
        </div>
      </div>

      {/* =========================================================================
          REQUISITO 1: CARDS NO TOPO
          1. Total de Contratos Ativos
          2. Contratos com Vencimento Próximo (30-90 dias)
          3. Contratos Críticos (< 30 dias ou Vencidos)
         ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* CARD 1: Total de Contratos Ativos */}
        <div
          onClick={() => {
            setFiltroStatus('Ativo');
            setFiltroSemaforo('todos');
          }}
          className={`p-5 rounded-2xl border transition cursor-pointer relative overflow-hidden group ${
            filtroStatus === 'Ativo' && filtroSemaforo === 'todos'
              ? 'bg-emerald-900 text-white border-emerald-900 shadow-md ring-2 ring-emerald-500'
              : 'bg-white hover:border-emerald-300 text-slate-900 border-slate-200/90 shadow-xs'
          }`}
        >
          <div className="flex items-start justify-between">
            <div>
              <p
                className={`text-[11px] font-extrabold uppercase tracking-wider ${
                  filtroStatus === 'Ativo' && filtroSemaforo === 'todos'
                    ? 'text-emerald-200'
                    : 'text-emerald-700'
                }`}
              >
                1. Contratos Ativos
              </p>
              <h3 className="text-3xl font-black mt-1 tracking-tight">{metricas.totalAtivos}</h3>
              <p
                className={`text-xs font-semibold mt-1.5 flex items-center ${
                  filtroStatus === 'Ativo' && filtroSemaforo === 'todos'
                    ? 'text-emerald-100'
                    : 'text-slate-600'
                }`}
              >
                <span>{formatarMoeda(metricas.valorGlobalAtivos)}</span>
                <span className="text-[11px] opacity-75 ml-1">sob gestão anual</span>
              </p>
            </div>
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center transition group-hover:scale-105 ${
                filtroStatus === 'Ativo' && filtroSemaforo === 'todos'
                  ? 'bg-emerald-800 text-emerald-200'
                  : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              <CheckCircle2 className="w-6 h-6" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100/30 flex items-center justify-between text-[11px]">
            <span className="opacity-80">Clique para filtrar</span>
            <span className="font-bold">Total geral: {contratos.length}</span>
          </div>
        </div>

        {/* CARD 2: Contratos com Vencimento Próximo (30-90 dias) - Alerta Amarelo */}
        <div
          onClick={() => {
            setFiltroSemaforo(filtroSemaforo === 'amarelo' ? 'todos' : 'amarelo');
          }}
          className={`p-5 rounded-2xl border transition cursor-pointer relative overflow-hidden group ${
            filtroSemaforo === 'amarelo'
              ? 'bg-amber-600 text-white border-amber-600 shadow-md ring-2 ring-amber-400'
              : 'bg-white hover:border-amber-300 text-slate-900 border-slate-200/90 shadow-xs'
          }`}
        >
          <div className="flex items-start justify-between">
            <div>
              <p
                className={`text-[11px] font-extrabold uppercase tracking-wider ${
                  filtroSemaforo === 'amarelo' ? 'text-amber-100' : 'text-amber-700'
                }`}
              >
                2. Vencimento Próximo (30-90 dias)
              </p>
              <h3 className="text-3xl font-black mt-1 tracking-tight">
                {metricas.vencimentoProximo}
              </h3>
              <p
                className={`text-xs font-medium mt-1.5 flex items-center ${
                  filtroSemaforo === 'amarelo' ? 'text-amber-100' : 'text-amber-700'
                }`}
              >
                <Clock className="w-3.5 h-3.5 mr-1" />
                Alerta de Prorrogação ou Nova Licitação
              </p>
            </div>
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center transition group-hover:scale-105 ${
                filtroSemaforo === 'amarelo'
                  ? 'bg-amber-700 text-amber-100'
                  : 'bg-amber-50 text-amber-600'
              }`}
            >
              <AlertTriangle className="w-6 h-6" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100/30 flex items-center justify-between text-[11px]">
            <span className="opacity-80">Ação: Aditivo / Novo TR</span>
            <span className="font-bold font-mono">Semáforo Amarelo</span>
          </div>
        </div>

        {/* CARD 3: Contratos Críticos (< 30 dias ou Vencidos) - Alerta Vermelho */}
        <div
          onClick={() => {
            setFiltroSemaforo(filtroSemaforo === 'vermelho' ? 'todos' : 'vermelho');
          }}
          className={`p-5 rounded-2xl border transition cursor-pointer relative overflow-hidden group ${
            filtroSemaforo === 'vermelho'
              ? 'bg-rose-700 text-white border-rose-700 shadow-md ring-2 ring-rose-400'
              : 'bg-white hover:border-rose-300 text-slate-900 border-slate-200/90 shadow-xs'
          }`}
        >
          <div className="flex items-start justify-between">
            <div>
              <p
                className={`text-[11px] font-extrabold uppercase tracking-wider ${
                  filtroSemaforo === 'vermelho' ? 'text-rose-100' : 'text-rose-700'
                }`}
              >
                3. Contratos Críticos (&lt; 30 dias)
              </p>
              <h3 className="text-3xl font-black mt-1 tracking-tight">{metricas.criticos}</h3>
              <p
                className={`text-xs font-medium mt-1.5 flex items-center ${
                  filtroSemaforo === 'vermelho' ? 'text-rose-100' : 'text-rose-600 font-semibold'
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5 mr-1" />
                Vencidos ou a expirar em menos de 30d
              </p>
            </div>
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center transition group-hover:scale-105 ${
                filtroSemaforo === 'vermelho'
                  ? 'bg-rose-800 text-rose-100'
                  : 'bg-rose-50 text-rose-600'
              }`}
            >
              <ShieldAlert className="w-6 h-6 animate-pulse" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100/30 flex items-center justify-between text-[11px]">
            <span className="opacity-80">Risco de descontinuidade</span>
            <span className="font-bold font-mono">Semáforo Vermelho</span>
          </div>
        </div>
      </div>

      {/* =========================================================================
          REQUISITO 2: BARRA DE BUSCA RÁPIDA E FILTROS DINÂMICOS
          - Busca rápida
          - Filtro por Status (Ativo / Inativo / Suspenso / Rescindido)
          - Filtro por Fiscal do Contrato
          - Filtro por Tipo de Contratação
         ========================================================================= */}
      <div className="bg-white p-4.5 rounded-2xl border border-slate-200/90 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Busca Rápida */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Busca rápida por nº de contrato, pasta, fornecedor, CNPJ, objeto, processo ou fiscal..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="w-full pl-9.5 pr-4 py-2 bg-slate-50 hover:bg-slate-50/80 focus:bg-white border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
            />
            {busca && (
              <button
                onClick={() => setBusca('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Seletores de Filtros */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {/* Filtro por Status */}
            <div>
              <select
                value={filtroStatus}
                onChange={(e) => setFiltroStatus(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
              >
                <option value="todos">Status: Todos</option>
                <option value="Ativo">Ativo</option>
                <option value="Inativo">Inativo</option>
                <option value="Rescindido">Rescindido</option>
                <option value="Suspenso">Suspenso</option>
              </select>
            </div>

            {/* Filtro por Fiscal do Contrato */}
            <div>
              <select
                value={filtroFiscal}
                onChange={(e) => setFiltroFiscal(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
              >
                <option value="todos">Fiscal: Todos ({listaFiscais.length})</option>
                {listaFiscais.map((fiscal) => (
                  <option key={fiscal} value={fiscal}>
                    {fiscal}
                  </option>
                ))}
              </select>
            </div>

            {/* Filtro por Tipo de Contratação */}
            <div>
              <select
                value={filtroTipoContratacao}
                onChange={(e) => setFiltroTipoContratacao(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
              >
                <option value="todos">Modalidade: Todas ({listaModalidades.length})</option>
                {listaModalidades.map((mod) => (
                  <option key={mod} value={mod}>
                    {mod}
                  </option>
                ))}
              </select>
            </div>

            {/* Ordenação Dinâmica */}
            <div>
              <select
                value={ordenacao}
                onChange={(e) => setOrdenacao(e.target.value as any)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
              >
                <option value="vencimento_asc">Vencimento: Próximos 1º</option>
                <option value="vencimento_desc">Vencimento: Distantes 1º</option>
                <option value="valor_desc">Valor: Maior primeiro</option>
                <option value="numero_asc">Nº Contrato (Ordem)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Linha de Filtros Ativos e Botão de Limpar */}
        {(busca ||
          filtroStatus !== 'todos' ||
          filtroFiscal !== 'todos' ||
          filtroTipoContratacao !== 'todos' ||
          filtroSemaforo !== 'todos') && (
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <div className="flex flex-wrap items-center gap-1.5 text-slate-500">
              <span className="font-semibold text-slate-700">Filtros aplicados:</span>
              {filtroSemaforo !== 'todos' && (
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-bold capitalize">
                  Semáforo: {filtroSemaforo}
                </span>
              )}
              {filtroStatus !== 'todos' && (
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-bold">
                  Status: {filtroStatus}
                </span>
              )}
              {filtroFiscal !== 'todos' && (
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-bold truncate max-w-[180px]">
                  Fiscal: {filtroFiscal}
                </span>
              )}
              {filtroTipoContratacao !== 'todos' && (
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-bold">
                  {filtroTipoContratacao}
                </span>
              )}
              {busca && (
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-bold">
                  Termo: "{busca}"
                </span>
              )}
            </div>

            <button
              onClick={handleLimparFiltros}
              className="text-emerald-700 hover:text-emerald-800 font-bold flex items-center cursor-pointer hover:underline text-xs"
            >
              <RefreshCw className="w-3 h-3 mr-1" />
              Limpar todos os filtros
            </button>
          </div>
        )}
      </div>

      {/* =========================================================================
          REQUISITO 3: TABELA DINÂMICA COM BADGES COLORIDOS DE VIGÊNCIA
         ========================================================================= */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {/* Sub-header com contagem de registros */}
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold text-slate-800">
              Contratos Encontrados ({contratosFiltrados.length} de {contratos.length})
            </span>
            {metricas.criticos > 0 && (
              <span className="text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.2 rounded-full">
                {metricas.criticos} requerem atenção imediata
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-500">
            Atualizado em tempo real • Semáforo automático
          </div>
        </div>

        <div className="w-full overflow-x-auto lg:overflow-x-visible">
          <table className="w-full lg:table-fixed text-left text-xs divide-y divide-slate-200">
            <thead className="bg-slate-50 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-2.5 px-2.5 lg:w-[13%] leading-tight">Vigência & Semáforo</th>
                <th className="py-2.5 px-2.5 lg:w-[11%] leading-tight">
                  <span className="block">CONTRATO /</span>
                  <span className="block text-slate-500 font-semibold text-[10px]">PASTA</span>
                </th>
                <th className="py-2.5 px-2.5 lg:w-[10%] leading-tight">
                  <span className="block">MODALIDADE &</span>
                  <span className="block text-slate-500 font-semibold text-[10px]">PROCESSO</span>
                </th>
                <th className="py-2.5 px-2.5 lg:w-[15%] leading-tight">Fornecedor / CNPJ</th>
                <th className="py-2.5 px-2.5 lg:w-[19%] leading-tight">Objeto</th>
                <th className="py-2.5 px-2.5 lg:w-[11%] text-right leading-tight">
                  <span className="block">VALORES</span>
                  <span className="block text-slate-500 font-semibold text-[9px]">(MENSAL / ANUAL)</span>
                </th>
                <th className="py-2.5 px-2.5 lg:w-[11%] leading-tight">Fiscal Designado</th>
                <th className="py-2.5 px-2.5 lg:w-[10%] text-right leading-tight">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {contratosFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-14 text-slate-400">
                    <FileText className="w-10 h-10 mx-auto mb-2 opacity-40 text-slate-400" />
                    <p className="font-semibold text-slate-600">Nenhum contrato encontrado</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Tente ajustar os filtros de busca, fiscal ou modalidade.
                    </p>
                    <button
                      onClick={handleLimparFiltros}
                      className="mt-3 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
                    >
                      Redefinir Filtros
                    </button>
                  </td>
                </tr>
              ) : (
                contratosFiltrados.map((contrato) => {
                  const sem = obterSemaforoContrato(contrato.fimVigencia);

                  return (
                    <tr key={contrato.id} className="hover:bg-slate-50/80 transition group">
                      {/* 1. BADGE COLORIDO DE VIGÊNCIA (VERDE, AMARELO, VERMELHO) */}
                      <td className="py-3 px-2.5 pb-7 whitespace-normal relative align-top border-r border-slate-100/80">
                        {celulaEditando?.contratoId === contrato.id && celulaEditando.coluna === 1 ? (
                          <div className="space-y-1.5 bg-white p-1.5 rounded-lg border border-emerald-300 shadow-xs">
                            <div>
                              <label className="block text-[9px] font-bold text-slate-500 uppercase">Fim Vigência</label>
                              <input
                                type="date"
                                value={formData.fimVigencia}
                                onChange={(e) => setFormData({ ...formData, fimVigencia: e.target.value })}
                                className="w-full px-1.5 py-1 text-[11px] bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-emerald-500"
                              />
                            </div>
                            <div>
                              <label className="block text-[9px] font-bold text-slate-500 uppercase">Status</label>
                              <select
                                value={formData.status}
                                onChange={(e) => setFormData({ ...formData, status: e.target.value as StatusContrato })}
                                className="w-full px-1.5 py-1 text-[11px] bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-emerald-500"
                              >
                                <option value="Ativo">Ativo</option>
                                <option value="Inativo">Inativo</option>
                                <option value="Suspenso">Suspenso</option>
                                <option value="Rescindido">Rescindido</option>
                              </select>
                            </div>
                            <div className="flex items-center justify-end space-x-1 pt-1">
                              <button
                                type="button"
                                onClick={() => salvarEdicaoCelula(contrato)}
                                className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center space-x-0.5 cursor-pointer"
                              >
                                <Check className="w-3 h-3" />
                                <span>Salvar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setCelulaEditando(null)}
                                className="p-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                                title="Cancelar"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold border shadow-2xs leading-tight ${sem.badgeClass}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full mr-1 shrink-0 ${sem.dotClass}`} />
                              <span className="break-words">{sem.label}</span>
                            </span>
                            <div className="text-[10px] text-slate-500 font-mono tabular-nums mt-1 flex flex-wrap items-center gap-x-1">
                              <span>Fim: {formatarDataBR(contrato.fimVigencia)}</span>
                              <span>•</span>
                              <span
                                className={`font-bold ${
                                  contrato.status === 'Ativo' ? 'text-emerald-700' : 'text-slate-500'
                                }`}
                              >
                                {contrato.status}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => iniciarEdicaoCelula(contrato, 1)}
                              title="Editar Vigência e Status"
                              className="absolute bottom-1.5 right-1.5 p-1 rounded-md bg-slate-100/90 hover:bg-emerald-100 text-slate-500 hover:text-emerald-700 border border-slate-200/80 hover:border-emerald-300 transition cursor-pointer shadow-2xs"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          </>
                        )}
                      </td>

                      {/* 2. Contrato / Pasta com quebra visual */}
                      <td className="py-3 px-2.5 pb-7 whitespace-normal break-words relative align-top border-r border-slate-100/80">
                        {celulaEditando?.contratoId === contrato.id && celulaEditando.coluna === 2 ? (
                          <div className="space-y-1.5 bg-white p-1.5 rounded-lg border border-emerald-300 shadow-xs">
                            <div>
                              <label className="block text-[9px] font-bold text-slate-500 uppercase">Nº Contrato</label>
                              <input
                                type="text"
                                value={formData.numeroContrato}
                                onChange={(e) => setFormData({ ...formData, numeroContrato: e.target.value })}
                                className="w-full px-1.5 py-1 text-[11px] bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-emerald-500"
                              />
                            </div>
                            <div>
                              <label className="block text-[9px] font-bold text-slate-500 uppercase">Pasta Física</label>
                              <input
                                type="text"
                                value={formData.numeroPasta}
                                onChange={(e) => setFormData({ ...formData, numeroPasta: e.target.value })}
                                className="w-full px-1.5 py-1 text-[11px] bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-emerald-500"
                              />
                            </div>
                            <div className="flex items-center justify-end space-x-1 pt-1">
                              <button
                                type="button"
                                onClick={() => salvarEdicaoCelula(contrato)}
                                className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center space-x-0.5 cursor-pointer"
                              >
                                <Check className="w-3 h-3" />
                                <span>Salvar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setCelulaEditando(null)}
                                className="p-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                                title="Cancelar"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="font-black text-slate-900 text-xs leading-snug flex items-start gap-1 flex-wrap break-words">
                              <span className="break-words">Nº {contrato.numeroContrato}</span>
                              <button
                                onClick={() => copiarParaTransferencia(contrato.numeroContrato)}
                                title="Copiar número do contrato"
                                className="text-slate-400 hover:text-slate-700 p-0.5 rounded cursor-pointer transition shrink-0"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono mt-0.5 break-words leading-tight">
                              Pasta: <strong>{contrato.numeroPasta}</strong>
                            </div>
                            <button
                              type="button"
                              onClick={() => iniciarEdicaoCelula(contrato, 2)}
                              title="Editar Contrato e Pasta"
                              className="absolute bottom-1.5 right-1.5 p-1 rounded-md bg-slate-100/90 hover:bg-emerald-100 text-slate-500 hover:text-emerald-700 border border-slate-200/80 hover:border-emerald-300 transition cursor-pointer shadow-2xs"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          </>
                        )}
                      </td>

                      {/* 3. Modalidade & Processo Origem com quebra visual */}
                      <td className="py-3 px-2.5 pb-7 whitespace-normal break-words relative align-top border-r border-slate-100/80">
                        {celulaEditando?.contratoId === contrato.id && celulaEditando.coluna === 3 ? (
                          <div className="space-y-1.5 bg-white p-1.5 rounded-lg border border-emerald-300 shadow-xs">
                            <div>
                              <label className="block text-[9px] font-bold text-slate-500 uppercase">Modalidade</label>
                              <select
                                value={formData.tipoContratacao}
                                onChange={(e) =>
                                  setFormData({ ...formData, tipoContratacao: e.target.value as TipoContratacao })
                                }
                                className="w-full px-1.5 py-1 text-[11px] bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-emerald-500"
                              >
                                <option value="Pregão">Pregão</option>
                                <option value="Dispensa">Dispensa</option>
                                <option value="Inexigibilidade">Inexigibilidade</option>
                                <option value="Termo de Adesão">Termo de Adesão</option>
                                <option value="Concorrência">Concorrência</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[9px] font-bold text-slate-500 uppercase">Processo</label>
                              <textarea
                                rows={2}
                                value={formData.processoOrigem}
                                onChange={(e) => setFormData({ ...formData, processoOrigem: e.target.value })}
                                className="w-full px-1.5 py-1 text-[11px] bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-emerald-500"
                              />
                            </div>
                            <div className="flex items-center justify-end space-x-1 pt-1">
                              <button
                                type="button"
                                onClick={() => salvarEdicaoCelula(contrato)}
                                className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center space-x-0.5 cursor-pointer"
                              >
                                <Check className="w-3 h-3" />
                                <span>Salvar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setCelulaEditando(null)}
                                className="p-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                                title="Cancelar"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-800 border border-slate-200 leading-tight">
                              {contrato.tipoContratacao}
                            </span>
                            <div className="text-[11px] text-slate-600 font-mono mt-1 whitespace-pre-line break-words leading-tight">
                              Proc: {contrato.processoOrigem}
                            </div>
                            <button
                              type="button"
                              onClick={() => iniciarEdicaoCelula(contrato, 3)}
                              title="Editar Modalidade e Processo"
                              className="absolute bottom-1.5 right-1.5 p-1 rounded-md bg-slate-100/90 hover:bg-emerald-100 text-slate-500 hover:text-emerald-700 border border-slate-200/80 hover:border-emerald-300 transition cursor-pointer shadow-2xs"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          </>
                        )}
                      </td>

                      {/* 4. Fornecedor & CNPJ */}
                      <td className="py-3 px-2.5 pb-7 whitespace-normal break-words relative align-top border-r border-slate-100/80">
                        {celulaEditando?.contratoId === contrato.id && celulaEditando.coluna === 4 ? (
                          <div className="space-y-1.5 bg-white p-1.5 rounded-lg border border-emerald-300 shadow-xs">
                            <div>
                              <label className="block text-[9px] font-bold text-slate-500 uppercase">Fornecedor</label>
                              <input
                                type="text"
                                value={formData.fornecedor}
                                onChange={(e) => setFormData({ ...formData, fornecedor: e.target.value })}
                                className="w-full px-1.5 py-1 text-[11px] bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-emerald-500"
                              />
                            </div>
                            <div>
                              <label className="block text-[9px] font-bold text-slate-500 uppercase">CNPJ</label>
                              <input
                                type="text"
                                value={formData.cnpjFornecedor}
                                onChange={(e) => setFormData({ ...formData, cnpjFornecedor: e.target.value })}
                                className="w-full px-1.5 py-1 text-[11px] bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-emerald-500"
                              />
                            </div>
                            <div className="flex items-center justify-end space-x-1 pt-1">
                              <button
                                type="button"
                                onClick={() => salvarEdicaoCelula(contrato)}
                                className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center space-x-0.5 cursor-pointer"
                              >
                                <Check className="w-3 h-3" />
                                <span>Salvar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setCelulaEditando(null)}
                                className="p-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                                title="Cancelar"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div
                              className="font-bold text-slate-900 text-xs leading-snug line-clamp-2 break-words"
                              title={contrato.fornecedor}
                            >
                              {contrato.fornecedor}
                            </div>
                            <div className="text-[10px] text-slate-500 font-mono tabular-nums mt-0.5 break-all">
                              {contrato.cnpjFornecedor}
                            </div>
                            <button
                              type="button"
                              onClick={() => iniciarEdicaoCelula(contrato, 4)}
                              title="Editar Fornecedor e CNPJ"
                              className="absolute bottom-1.5 right-1.5 p-1 rounded-md bg-slate-100/90 hover:bg-emerald-100 text-slate-500 hover:text-emerald-700 border border-slate-200/80 hover:border-emerald-300 transition cursor-pointer shadow-2xs"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          </>
                        )}
                      </td>

                      {/* 5. Objeto Resumido */}
                      <td className="py-3 px-2.5 pb-7 whitespace-normal break-words relative align-top border-r border-slate-100/80">
                        {celulaEditando?.contratoId === contrato.id && celulaEditando.coluna === 5 ? (
                          <div className="space-y-1.5 bg-white p-1.5 rounded-lg border border-emerald-300 shadow-xs">
                            <div>
                              <label className="block text-[9px] font-bold text-slate-500 uppercase">Objeto do Contrato</label>
                              <textarea
                                rows={3}
                                value={formData.objeto}
                                onChange={(e) => setFormData({ ...formData, objeto: e.target.value })}
                                className="w-full px-1.5 py-1 text-[11px] bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-emerald-500"
                              />
                            </div>
                            <div>
                              <label className="block text-[9px] font-bold text-slate-500 uppercase">Observações</label>
                              <input
                                type="text"
                                value={formData.observacoes}
                                onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })}
                                className="w-full px-1.5 py-1 text-[11px] bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-emerald-500"
                              />
                            </div>
                            <div className="flex items-center justify-end space-x-1 pt-1">
                              <button
                                type="button"
                                onClick={() => salvarEdicaoCelula(contrato)}
                                className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center space-x-0.5 cursor-pointer"
                              >
                                <Check className="w-3 h-3" />
                                <span>Salvar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setCelulaEditando(null)}
                                className="p-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                                title="Cancelar"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <p
                              className="font-medium text-slate-800 line-clamp-3 leading-snug break-words"
                              title={contrato.objeto}
                            >
                              {contrato.objeto}
                            </p>
                            {contrato.aditivos && contrato.aditivos.length > 0 && (
                              <div className="mt-1">
                                <span className="text-[10px] bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.2 rounded font-bold inline-block">
                                  {contrato.aditivos.length} aditivo(s) formalizado(s)
                                </span>
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => iniciarEdicaoCelula(contrato, 5)}
                              title="Editar Objeto e Observações"
                              className="absolute bottom-1.5 right-1.5 p-1 rounded-md bg-slate-100/90 hover:bg-emerald-100 text-slate-500 hover:text-emerald-700 border border-slate-200/80 hover:border-emerald-300 transition cursor-pointer shadow-2xs"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          </>
                        )}
                      </td>

                      {/* 6. Valores (Mensal e Anual) */}
                      <td className="py-3 px-2.5 pb-7 text-right whitespace-normal relative align-top border-r border-slate-100/80 tabular-nums">
                        {celulaEditando?.contratoId === contrato.id && celulaEditando.coluna === 6 ? (
                          <div className="space-y-1.5 text-left bg-white p-1.5 rounded-lg border border-emerald-300 shadow-xs">
                            <div>
                              <label className="block text-[9px] font-bold text-slate-500 uppercase">Valor Anual (R$)</label>
                              <input
                                type="number"
                                step="0.01"
                                value={formData.valorAnual}
                                onChange={(e) => setFormData({ ...formData, valorAnual: e.target.value })}
                                className="w-full px-1.5 py-1 text-[11px] bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-emerald-500"
                              />
                            </div>
                            <div>
                              <label className="block text-[9px] font-bold text-slate-500 uppercase">Valor Mensal (R$)</label>
                              <input
                                type="number"
                                step="0.01"
                                value={formData.valorMensal}
                                onChange={(e) => setFormData({ ...formData, valorMensal: e.target.value })}
                                className="w-full px-1.5 py-1 text-[11px] bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-emerald-500"
                              />
                            </div>
                            <div className="flex items-center justify-end space-x-1 pt-1">
                              <button
                                type="button"
                                onClick={() => salvarEdicaoCelula(contrato)}
                                className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center space-x-0.5 cursor-pointer"
                              >
                                <Check className="w-3 h-3" />
                                <span>Salvar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setCelulaEditando(null)}
                                className="p-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                                title="Cancelar"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="font-black text-slate-900 text-xs leading-snug">
                              {formatarMoeda(contrato.valorAnual)}
                              <span className="text-[10px] text-slate-400 font-normal"> /ano</span>
                            </div>
                            <div className="text-[10px] text-slate-500 font-medium mt-0.5">
                              {formatarMoeda(contrato.valorMensal)} /mês
                            </div>
                            <button
                              type="button"
                              onClick={() => iniciarEdicaoCelula(contrato, 6)}
                              title="Editar Valores Mensal e Anual"
                              className="absolute bottom-1.5 right-1.5 p-1 rounded-md bg-slate-100/90 hover:bg-emerald-100 text-slate-500 hover:text-emerald-700 border border-slate-200/80 hover:border-emerald-300 transition cursor-pointer shadow-2xs"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          </>
                        )}
                      </td>

                      {/* 7. Fiscal do Contrato */}
                      <td className="py-3 px-2.5 pb-7 whitespace-normal break-words relative align-top border-r border-slate-100/80">
                        {celulaEditando?.contratoId === contrato.id && celulaEditando.coluna === 7 ? (
                          <div className="space-y-1.5 bg-white p-1.5 rounded-lg border border-emerald-300 shadow-xs">
                            <div>
                              <label className="block text-[9px] font-bold text-slate-500 uppercase">Fiscal Titular</label>
                              <input
                                type="text"
                                value={formData.fiscalContrato}
                                onChange={(e) => setFormData({ ...formData, fiscalContrato: e.target.value })}
                                className="w-full px-1.5 py-1 text-[11px] bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-emerald-500"
                              />
                            </div>
                            <div>
                              <label className="block text-[9px] font-bold text-slate-500 uppercase">Substituto</label>
                              <input
                                type="text"
                                value={formData.fiscalSubstituto}
                                onChange={(e) => setFormData({ ...formData, fiscalSubstituto: e.target.value })}
                                className="w-full px-1.5 py-1 text-[11px] bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-emerald-500"
                              />
                            </div>
                            <div className="flex items-center justify-end space-x-1 pt-1">
                              <button
                                type="button"
                                onClick={() => salvarEdicaoCelula(contrato)}
                                className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center space-x-0.5 cursor-pointer"
                              >
                                <Check className="w-3 h-3" />
                                <span>Salvar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setCelulaEditando(null)}
                                className="p-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                                title="Cancelar"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="font-semibold text-slate-800 flex items-start leading-snug">
                              <User className="w-3.5 h-3.5 text-slate-400 mr-1 mt-0.5 shrink-0" />
                              <span className="line-clamp-2 break-words" title={contrato.fiscalContrato}>
                                {contrato.fiscalContrato}
                              </span>
                            </div>
                            {contrato.fiscalSubstituto && (
                              <div
                                className="text-[10px] text-slate-400 line-clamp-1 break-words pl-4 mt-0.5"
                                title={`Substituto: ${contrato.fiscalSubstituto}`}
                              >
                                Subst: {contrato.fiscalSubstituto}
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => iniciarEdicaoCelula(contrato, 7)}
                              title="Editar Fiscal do Contrato"
                              className="absolute bottom-1.5 right-1.5 p-1 rounded-md bg-slate-100/90 hover:bg-emerald-100 text-slate-500 hover:text-emerald-700 border border-slate-200/80 hover:border-emerald-300 transition cursor-pointer shadow-2xs"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          </>
                        )}
                      </td>

                      {/* 8. Ações Interativas */}
                      <td className="py-3 px-2 text-right whitespace-nowrap align-top">
                        <div className="flex flex-wrap items-center justify-end gap-1">
                          <button
                            onClick={() => {
                              setContratoParaAditivo(contrato);
                              const d = new Date(contrato.fimVigencia + 'T00:00:00');
                              d.setFullYear(d.getFullYear() + 1);
                              setFormAditivo({
                                tipo: 'Prorrogação de Vigência',
                                novoFimVigencia: d.toISOString().split('T')[0],
                                valorAditivo: '',
                                justificativa: '',
                              });
                              setModalAditivoAberto(true);
                            }}
                            className="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-[10px] font-extrabold transition cursor-pointer"
                            title="Formalizar Termo Aditivo (Prorrogação/Valor)"
                          >
                            + Aditivo
                          </button>

                          <div className="flex items-center space-x-1">
                            <button
                              onClick={() => setContratoVisualizacao(contrato)}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                              title="Visualizar Ficha Cadastral Completa"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => handleAbrirEditarContrato(contrato)}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                              title="Editar Dados do Contrato"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => setContratoParaExclusao(contrato)}
                              className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                              title="Excluir Contrato"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* =========================================================================
          MODAL 1: CADASTRAR OU EDITAR CONTRATO
         ========================================================================= */}
      {modalNovoAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900 flex items-center">
                <FileCheck className="w-5 h-5 text-emerald-600 mr-2" />
                {contratoEdicao ? 'Editar Instrumento Contratual' : 'Cadastrar Novo Contrato'}
              </h3>
              <button
                onClick={() => setModalNovoAberto(false)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSalvarContrato} className="space-y-4 mt-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nº do Contrato
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: 014/2026"
                    value={formData.numeroContrato}
                    onChange={(e) => setFormData({ ...formData, numeroContrato: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Número da Pasta
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: CX-04 / 2026"
                    value={formData.numeroPasta}
                    onChange={(e) => setFormData({ ...formData, numeroPasta: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Processo Origem
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: PA 042/2026"
                    value={formData.processoOrigem}
                    onChange={(e) => setFormData({ ...formData, processoOrigem: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) =>
                      setFormData({ ...formData, status: e.target.value as StatusContrato })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    <option value="Ativo">Ativo</option>
                    <option value="Inativo">Inativo</option>
                    <option value="Rescindido">Rescindido</option>
                    <option value="Suspenso">Suspenso</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Tipo de Contratação (Modalidade) *
                  </label>
                  <select
                    value={formData.tipoContratacao}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        tipoContratacao: e.target.value as TipoContratacao,
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    {listaModalidades.map((mod) => (
                      <option key={mod} value={mod}>
                        {mod}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Exercício (Ano) *
                  </label>
                  <input
                    type="number"
                    required
                    value={formData.ano}
                    onChange={(e) => setFormData({ ...formData, ano: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Objeto Contratual *
                </label>
                <textarea
                  required
                  rows={2}
                  value={formData.objeto}
                  onChange={(e) => setFormData({ ...formData, objeto: e.target.value })}
                  placeholder="Descrição completa do objeto do contrato..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              {/* Seleção Rápida de Fornecedor Cadastrado + Campos de Razão Social e CNPJ */}
              <div className="p-3.5 rounded-xl bg-blue-50/50 border border-blue-200/80 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-xs font-bold text-blue-950 flex items-center">
                    <Building2 className="w-3.5 h-3.5 mr-1.5 text-blue-600" />
                    Fornecedor / Empresa Contratada
                  </span>
                  {fornecedores.length > 0 && (
                    <select
                      value=""
                      onChange={(e) => {
                        const f = fornecedores.find((item) => item.id === e.target.value);
                        if (f) {
                          setFormData({
                            ...formData,
                            fornecedor: f.razaoSocial,
                            cnpjFornecedor: f.cnpj,
                          });
                        }
                      }}
                      className="px-2.5 py-1 bg-white border border-blue-300 rounded-lg text-[11px] font-semibold text-blue-900 focus:outline-none cursor-pointer"
                    >
                      <option value="">⚡ Preencher de Fornecedor Cadastrado ({fornecedores.length})...</option>
                      {fornecedores.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.razaoSocial} ({f.cnpj})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Fornecedor / Razão Social *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Nome da empresa contratada"
                      value={formData.fornecedor}
                      onChange={(e) => setFormData({ ...formData, fornecedor: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      CNPJ do Fornecedor *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="00.000.000/0000-00"
                      value={formData.cnpjFornecedor}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          cnpjFornecedor: formatarMascaraCNPJ(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>
              </div>

              {/* Prazos de Vigência */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                  Prazos de Vigência Contratual
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Início da Vigência *
                    </label>
                    <input
                      type="date"
                      required
                      value={formData.inicioVigencia}
                      onChange={(e) => setFormData({ ...formData, inicioVigencia: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Fim da Vigência (12m) *
                    </label>
                    <input
                      type="date"
                      required
                      value={formData.fimVigencia}
                      onChange={(e) => setFormData({ ...formData, fimVigencia: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Fim Vigência Global
                    </label>
                    <input
                      type="date"
                      value={formData.fimVigenciaGlobal}
                      onChange={(e) => setFormData({ ...formData, fimVigenciaGlobal: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Duração (Meses) *
                    </label>
                    <input
                      type="number"
                      required
                      value={formData.duracaoMeses}
                      onChange={(e) =>
                        setFormData({ ...formData, duracaoMeses: Number(e.target.value) })
                      }
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Valores */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Valor Mensal (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={formData.valorMensal}
                    onChange={(e) => setFormData({ ...formData, valorMensal: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Valor Anual Global (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={formData.valorAnual}
                    onChange={(e) => setFormData({ ...formData, valorAnual: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              {/* Fiscais Designados com Seleção Rápida */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Fiscal Titular Designado *
                  </label>
                  <input
                    type="text"
                    required
                    list="lista-fiscais-titular"
                    placeholder="Selecione ou digite o nome do fiscal"
                    value={formData.fiscalContrato}
                    onChange={(e) => setFormData({ ...formData, fiscalContrato: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                  <datalist id="lista-fiscais-titular">
                    {listaFiscais.map((f) => (
                      <option key={f} value={f} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Fiscal Substituto (Opcional)
                  </label>
                  <input
                    type="text"
                    list="lista-fiscais-titular"
                    placeholder="Nome do fiscal suplente"
                    value={formData.fiscalSubstituto}
                    onChange={(e) =>
                      setFormData({ ...formData, fiscalSubstituto: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Observações</label>
                <textarea
                  rows={2}
                  value={formData.observacoes}
                  onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })}
                  placeholder="Informações sobre prorrogações, reajustes, conta vinculada, etc..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setModalNovoAberto(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer shadow-md"
                >
                  {contratoEdicao ? 'Salvar Alterações' : 'Cadastrar Contrato'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 2: FORMALIZAR TERMO ADITIVO
         ========================================================================= */}
      {modalAditivoAberto && contratoParaAditivo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center">
                  <FileText className="w-4 h-4 text-amber-600 mr-2" />
                  Formalizar Termo Aditivo: Nº {contratoParaAditivo.numeroContrato}
                </h3>
                <p className="text-xs text-slate-500">{contratoParaAditivo.fornecedor}</p>
              </div>
              <button
                onClick={() => setModalAditivoAberto(false)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSalvarAditivo} className="space-y-3 mt-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tipo de Aditivo *
                </label>
                <select
                  value={formAditivo.tipo}
                  onChange={(e) =>
                    setFormAditivo({
                      ...formAditivo,
                      tipo: e.target.value as any,
                    })
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                >
                  <option value="Prorrogação de Vigência">Prorrogação de Vigência</option>
                  <option value="Acréscimo de Valor">Acréscimo de Valor (Até 25%)</option>
                  <option value="Supressão">Supressão</option>
                  <option value="Reajuste / Repactuação">Reajuste / Repactuação (Índice)</option>
                  <option value="Outros">Outras Alterações Qualitativas</option>
                </select>
              </div>

              {formAditivo.tipo === 'Prorrogação de Vigência' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Novo Fim da Vigência *
                  </label>
                  <input
                    type="date"
                    required
                    value={formAditivo.novoFimVigencia}
                    onChange={(e) =>
                      setFormAditivo({ ...formAditivo, novoFimVigencia: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                  <span className="text-[10px] text-slate-500">
                    Vigência atual: {formatarDataBR(contratoParaAditivo.fimVigencia)}
                  </span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Valor Adicional (Opcional - R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={formAditivo.valorAditivo}
                  onChange={(e) =>
                    setFormAditivo({ ...formAditivo, valorAditivo: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Justificativa Legal & Técnica *
                </label>
                <textarea
                  required
                  rows={3}
                  value={formAditivo.justificativa}
                  onChange={(e) =>
                    setFormAditivo({ ...formAditivo, justificativa: e.target.value })
                  }
                  placeholder="Descreva o embasamento legal (ex: Art. 107 da Lei 14.133/21 para serviços contínuos) e parecer técnico favorável..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setModalAditivoAberto(false)}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 transition cursor-pointer shadow-md"
                >
                  Formalizar Aditivo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 3: FICHA CADASTRAL COMPLETA
         ========================================================================= */}
      {contratoVisualizacao && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <span className="text-[11px] font-mono text-slate-500 uppercase">
                  Ficha Cadastral Oficial
                </span>
                <h3 className="text-xl font-black text-slate-900">
                  Contrato Nº {contratoVisualizacao.numeroContrato}
                </h3>
              </div>
              <button
                onClick={() => setContratoVisualizacao(null)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-2 gap-3">
                <div>
                  <span className="text-slate-400">Pasta / Caixa:</span>
                  <div className="font-bold text-slate-900">{contratoVisualizacao.numeroPasta}</div>
                </div>
                <div>
                  <span className="text-slate-400">Processo Origem:</span>
                  <div className="font-bold text-slate-900">{contratoVisualizacao.processoOrigem}</div>
                </div>
                <div>
                  <span className="text-slate-400">Modalidade:</span>
                  <div className="font-bold text-slate-900">{contratoVisualizacao.tipoContratacao}</div>
                </div>
                <div>
                  <span className="text-slate-400">Situação:</span>
                  <div className="font-bold text-slate-900">{contratoVisualizacao.status}</div>
                </div>
              </div>

              <div>
                <span className="text-slate-400 font-bold uppercase text-[10px]">Objeto:</span>
                <p className="font-medium text-slate-900 mt-0.5 leading-relaxed">
                  {contratoVisualizacao.objeto}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-400 font-bold uppercase text-[10px]">Contratada:</span>
                <div className="font-bold text-slate-900 text-sm mt-0.5">
                  {contratoVisualizacao.fornecedor}
                </div>
                <div className="font-mono text-slate-600">{contratoVisualizacao.cnpjFornecedor}</div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200">
                  <span className="text-emerald-700 font-semibold text-[10px] uppercase">
                    Valor Mensal:
                  </span>
                  <div className="text-base font-extrabold text-emerald-950">
                    {formatarMoeda(contratoVisualizacao.valorMensal)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200">
                  <span className="text-emerald-700 font-semibold text-[10px] uppercase">
                    Valor Anual Global:
                  </span>
                  <div className="text-base font-extrabold text-emerald-950">
                    {formatarMoeda(contratoVisualizacao.valorAnual)}
                  </div>
                </div>
              </div>

              {/* Histórico de Termos Aditivos */}
              {contratoVisualizacao.aditivos && contratoVisualizacao.aditivos.length > 0 && (
                <div className="border-t border-slate-100 pt-3">
                  <span className="text-slate-800 font-bold uppercase text-[10px] block mb-2">
                    Termos Aditivos Registrados ({contratoVisualizacao.aditivos.length}):
                  </span>
                  <div className="space-y-2">
                    {contratoVisualizacao.aditivos.map((ad) => (
                      <div
                        key={ad.id}
                        className="p-2.5 rounded-lg bg-amber-50/60 border border-amber-200 text-slate-800"
                      >
                        <div className="flex justify-between font-bold text-amber-950">
                          <span>{ad.numero}º Termo Aditivo - {ad.tipo}</span>
                          <span>{formatarDataBR(ad.dataAssinatura)}</span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1">{ad.justificativa}</p>
                        {ad.novoFimVigencia && (
                          <div className="text-[11px] text-amber-800 font-medium mt-1">
                            Novo Fim de Vigência: {formatarDataBR(ad.novoFimVigencia)}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-100 mt-4 flex justify-end">
              <button
                onClick={() => setContratoVisualizacao(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                Fechar Ficha
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: CONFIRMAÇÃO DE EXCLUSÃO DE CONTRATO */}
      {contratoParaExclusao && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center space-x-3 pb-3 border-b border-slate-100">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Excluir Contrato</h3>
                <p className="text-xs text-slate-500">Esta ação removerá o contrato do painel</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 mt-4 leading-relaxed">
              Deseja realmente remover definitivamente o contrato nº{' '}
              <strong className="text-slate-900">{contratoParaExclusao.numeroContrato}</strong> ({contratoParaExclusao.fornecedor})?
            </p>
            <div className="pt-4 border-t border-slate-100 mt-4 flex justify-end space-x-2">
              <button
                onClick={() => setContratoParaExclusao(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  removerContrato(contratoParaExclusao.id);
                  setContratoParaExclusao(null);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer shadow-md"
              >
                Confirmar Exclusão
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
