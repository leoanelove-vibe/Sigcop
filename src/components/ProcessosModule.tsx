import React, { useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  FilePlus,
  FileSpreadsheet,
  FileText,
  Filter,
  History,
  Layers,
  MoreVertical,
  Plus,
  Printer,
  Search,
  Trash2,
  TrendingUp,
  User,
  Zap,
  Copy,
  Edit,
  ArrowRight,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EtapaProcesso, ProcessoDemanda, TipoSequencial } from '../types';
import {
  calcularDiasUteis,
  formatarDataBR,
  formatarDataHoraBR,
  formatarMoeda,
  obterStatusPrazoProcesso,
} from '../utils/dateUtils';

export const ProcessosModule: React.FC = () => {
  const {
    processos,
    modalidades,
    fornecedores,
    fiscais,
    adicionarProcesso,
    atualizarProcesso,
    removerProcesso,
    avancarEtapaProcesso,
    sequenciais,
    gerarProximoSequencial,
    removerSequencial,
    exportarProcessosCSV,
    exportarSequenciaisCSV,
    mostrarToast,
  } = useApp();

  // Sub-abas do módulo: 'processos' | 'sequenciais'
  const [subAba, setSubAba] = useState<'processos' | 'sequenciais'>('processos');

  // Filtros
  const [busca, setBusca] = useState('');
  const [filtroEtapa, setFiltroEtapa] = useState<string>('todos');
  const [filtroPrazo, setFiltroPrazo] = useState<string>('todos');
  const [filtroExercicio, setFiltroExercicio] = useState<string>('todos');

  // Modais de Processo
  const [modalNovoAberto, setModalNovoAberto] = useState(false);
  const [processoEdicao, setProcessoEdicao] = useState<ProcessoDemanda | null>(null);
  const [processoHistorico, setProcessoHistorico] = useState<ProcessoDemanda | null>(null);
  const [modalAvancarAberto, setModalAvancarAberto] = useState(false);
  const [processoParaAvancar, setProcessoParaAvancar] = useState<ProcessoDemanda | null>(null);

  // Form State para Novo/Edição de Processo
  const [formData, setFormData] = useState({
    numeroProcesso: '',
    exercicio: 2026,
    objetoResumido: '',
    responsavel: '',
    departamento: '',
    modalidade: 'Pregão Eletrônico' as ProcessoDemanda['modalidade'],
    dataRecebimento: new Date().toISOString().split('T')[0],
    dataPrevistaConclusao: '',
    dataPrevistaAssinatura: '',
    dataRealConclusao: '',
    etapaAtual: 'Elaboração ETP/TR' as EtapaProcesso,
    observacoes: '',
  });

  // Form State para Avançar Etapa
  const [formAvancar, setFormAvancar] = useState({
    novaEtapa: 'Parecer Jurídico' as EtapaProcesso,
    usuario: '',
    observacao: '',
  });

  // Modal e Form de Gerador Sequencial
  const [modalSequencialAberto, setModalSequencialAberto] = useState(false);
  const [formSeq, setFormSeq] = useState({
    tipo: 'OC' as TipoSequencial,
    ano: 2026,
    processoOrigem: '',
    contratoOrigem: '',
    fornecedor: '',
    destinatario: '',
    objeto: '',
    valorTotal: '',
    geradoPor: '',
    observacoes: '',
  });

  // Prévia do próximo sequencial
  const obterProximoNumeroPrevisto = (tipo: TipoSequencial, ano: number) => {
    const filtrados = sequenciais.filter((s) => s.tipo === tipo && s.ano === ano);
    const max = filtrados.reduce((m, c) => (c.numeroSequencial > m ? c.numeroSequencial : m), 0);
    return `${tipo} ${String(max + 1).padStart(4, '0')}/${ano}`;
  };

  // Abrir Modal de Novo Processo
  const abrirNovoProcesso = () => {
    const hoje = new Date().toISOString().split('T')[0];
    // Prevê conclusão padrão em 45 dias úteis (~60 dias corridos)
    const prev = new Date();
    prev.setDate(prev.getDate() + 60);
    const prevStr = prev.toISOString().split('T')[0];

    setFormData({
      numeroProcesso: `PA 0${processos.length + 15}/2026`,
      exercicio: 2026,
      objetoResumido: '',
      responsavel: '',
      departamento: 'Divisão de Compras e Licitações',
      modalidade: 'Pregão Eletrônico',
      dataRecebimento: hoje,
      dataPrevistaConclusao: prevStr,
      dataPrevistaAssinatura: '',
      dataRealConclusao: '',
      etapaAtual: 'Elaboração ETP/TR',
      observacoes: '',
    });
    setProcessoEdicao(null);
    setModalNovoAberto(true);
  };

  // Abrir Modal de Edição de Processo
  const abrirEditarProcesso = (p: ProcessoDemanda) => {
    setProcessoEdicao(p);
    setFormData({
      numeroProcesso: p.numeroProcesso,
      exercicio: p.exercicio,
      objetoResumido: p.objetoResumido,
      responsavel: p.responsavel,
      departamento: p.departamento || '',
      modalidade: p.modalidade,
      dataRecebimento: p.dataRecebimento,
      dataPrevistaConclusao: p.dataPrevistaConclusao,
      dataPrevistaAssinatura: p.dataPrevistaAssinatura || '',
      dataRealConclusao: p.dataRealConclusao || '',
      etapaAtual: p.etapaAtual,
      observacoes: p.observacoes || '',
    });
    setModalNovoAberto(true);
  };

  // Salvar Processo (Novo ou Edição)
  const handleSubmitProcesso = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.numeroProcesso || !formData.objetoResumido || !formData.responsavel) {
      mostrarToast('Por favor, preencha todos os campos obrigatórios.', 'alerta');
      return;
    }

    if (processoEdicao) {
      atualizarProcesso(processoEdicao.id, {
        numeroProcesso: formData.numeroProcesso,
        exercicio: Number(formData.exercicio),
        objetoResumido: formData.objetoResumido,
        responsavel: formData.responsavel,
        departamento: formData.departamento,
        modalidade: formData.modalidade,
        dataRecebimento: formData.dataRecebimento,
        dataPrevistaConclusao: formData.dataPrevistaConclusao,
        dataPrevistaAssinatura: formData.dataPrevistaAssinatura || undefined,
        dataRealConclusao: formData.dataRealConclusao || undefined,
        etapaAtual: formData.etapaAtual,
        observacoes: formData.observacoes,
      });
    } else {
      adicionarProcesso({
        numeroProcesso: formData.numeroProcesso,
        exercicio: Number(formData.exercicio),
        objetoResumido: formData.objetoResumido,
        responsavel: formData.responsavel,
        departamento: formData.departamento,
        modalidade: formData.modalidade,
        dataRecebimento: formData.dataRecebimento,
        dataPrevistaConclusao: formData.dataPrevistaConclusao,
        dataPrevistaAssinatura: formData.dataPrevistaAssinatura || undefined,
        dataRealConclusao: formData.dataRealConclusao || undefined,
        etapaAtual: formData.etapaAtual,
        observacoes: formData.observacoes,
      });
    }

    setModalNovoAberto(false);
  };

  // Abrir Modal de Avanço de Etapa
  const abrirAvancoEtapa = (p: ProcessoDemanda) => {
    setProcessoParaAvancar(p);
    setFormAvancar({
      novaEtapa: p.etapaAtual,
      usuario: p.responsavel,
      observacao: '',
    });
    setModalAvancarAberto(true);
  };

  const handleConfirmarAvanco = (e: React.FormEvent) => {
    e.preventDefault();
    if (!processoParaAvancar) return;
    avancarEtapaProcesso(
      processoParaAvancar.id,
      formAvancar.novaEtapa,
      formAvancar.usuario,
      formAvancar.observacao
    );
    setModalAvancarAberto(false);
  };

  // Gerar Sequencial
  const handleGerarSequencial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formSeq.objeto || !formSeq.geradoPor) {
      mostrarToast('Objeto e Responsável são campos obrigatórios.', 'alerta');
      return;
    }

    gerarProximoSequencial({
      tipo: formSeq.tipo,
      ano: Number(formSeq.ano),
      processoOrigem: formSeq.processoOrigem || undefined,
      contratoOrigem: formSeq.contratoOrigem || undefined,
      fornecedor: formSeq.fornecedor || undefined,
      destinatario: formSeq.destinatario || undefined,
      objeto: formSeq.objeto,
      valorTotal: formSeq.valorTotal ? parseFloat(formSeq.valorTotal) : undefined,
      geradoPor: formSeq.geradoPor,
      observacoes: formSeq.observacoes || undefined,
    });

    setModalSequencialAberto(false);
    // Limpar form
    setFormSeq({
      tipo: 'OC',
      ano: 2026,
      processoOrigem: '',
      contratoOrigem: '',
      fornecedor: '',
      destinatario: '',
      objeto: '',
      valorTotal: '',
      geradoPor: '',
      observacoes: '',
    });
  };

  const copiarTexto = (texto: string) => {
    navigator.clipboard.writeText(texto);
    mostrarToast(`Copiado: "${texto}"`, 'sucesso');
  };

  // Filtragem dos processos
  const processosFiltrados = processos.filter((p) => {
    const matchBusca =
      p.numeroProcesso.toLowerCase().includes(busca.toLowerCase()) ||
      p.objetoResumido.toLowerCase().includes(busca.toLowerCase()) ||
      p.responsavel.toLowerCase().includes(busca.toLowerCase()) ||
      (p.departamento && p.departamento.toLowerCase().includes(busca.toLowerCase()));

    const matchEtapa = filtroEtapa === 'todos' || p.etapaAtual === filtroEtapa;
    const matchExercicio =
      filtroExercicio === 'todos' || String(p.exercicio) === filtroExercicio;

    if (!matchBusca || !matchEtapa || !matchExercicio) return false;

    if (filtroPrazo !== 'todos') {
      const analise = obterStatusPrazoProcesso(
        p.dataRecebimento,
        p.dataPrevistaConclusao,
        p.dataRealConclusao
      );
      if (filtroPrazo === 'dentro' && analise.atrasado) return false;
      if (filtroPrazo === 'atraso' && !analise.atrasado) return false;
    }

    return true;
  });

  return (
    <div className="space-y-6">
      {/* Navegação de Sub-abas */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex space-x-2">
          <button
            onClick={() => setSubAba('processos')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer flex items-center space-x-2 ${
              subAba === 'processos'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Layers className="w-4 h-4 text-emerald-400" />
            <span>Unificação de Processos & Demandas ({processos.length})</span>
          </button>
          <button
            onClick={() => setSubAba('sequenciais')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer flex items-center space-x-2 ${
              subAba === 'sequenciais'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Zap className="w-4 h-4 text-amber-400" />
            <span>Gerador Sequencial de OC, OF e PA ({sequenciais.length})</span>
          </button>
        </div>

        <div className="flex items-center space-x-2">
          {subAba === 'processos' ? (
            <>
              <button
                onClick={exportarProcessosCSV}
                className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold flex items-center space-x-1.5 transition cursor-pointer shadow-xs"
                title="Exportar para formato compatível com Excel"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span>Exportar Planilha (CSV)</span>
              </button>
              <button
                onClick={abrirNovoProcesso}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center space-x-1.5 transition cursor-pointer shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>Novo Processo</span>
              </button>
            </>
          ) : (
            <>
              <button
                onClick={exportarSequenciaisCSV}
                className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold flex items-center space-x-1.5 transition cursor-pointer shadow-xs"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span>Exportar Livro Sequencial (CSV)</span>
              </button>
              <button
                onClick={() => setModalSequencialAberto(true)}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center space-x-1.5 transition cursor-pointer shadow-sm"
              >
                <Zap className="w-4 h-4" />
                <span>Gerar Próximo Sequencial</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* CONTEÚDO DA SUB-ABA 1: PROCESSOS */}
      {subAba === 'processos' && (
        <div className="space-y-4">
          {/* Barra de Filtros */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar por número do processo, objeto, responsável ou departamento..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filtroEtapa}
                onChange={(e) => setFiltroEtapa(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-none"
              >
                <option value="todos">Todas as Etapas</option>
                <option value="Elaboração ETP/TR">Elaboração ETP/TR</option>
                <option value="Pesquisa de Preços">Pesquisa de Preços</option>
                <option value="Parecer Jurídico">Parecer Jurídico</option>
                <option value="Publicação de Edital">Publicação de Edital</option>
                <option value="Sessão Pública / Disputa">Sessão Pública / Disputa</option>
                <option value="Julgamento / Habilitação">Julgamento / Habilitação</option>
                <option value="Adjudicação / Homologação">Adjudicação / Homologação</option>
                <option value="Assinatura Contrato / Empenho">Assinatura Contrato / Empenho</option>
                <option value="Concluído">Concluído</option>
                <option value="Cancelado / Revogado">Cancelado / Revogado</option>
              </select>

              <select
                value={filtroPrazo}
                onChange={(e) => setFiltroPrazo(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-none"
              >
                <option value="todos">Status de Prazo (Todos)</option>
                <option value="dentro">Dentro do Prazo</option>
                <option value="atraso">Com Atraso</option>
              </select>

              <select
                value={filtroExercicio}
                onChange={(e) => setFiltroExercicio(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-none"
              >
                <option value="todos">Exercício (Todos)</option>
                <option value="2026">2026</option>
                <option value="2025">2025</option>
                <option value="2024">2024</option>
              </select>
            </div>
          </div>

          {/* Tabela de Processos */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-xs divide-y divide-slate-200">
                <thead className="bg-slate-50/80 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3 px-4">Processo / Ano</th>
                    <th className="py-3 px-4">Objeto Resumido</th>
                    <th className="py-3 px-4">Responsável / Setor</th>
                    <th className="py-3 px-4">Datas Chave</th>
                    <th className="py-3 px-4 text-center">Tempo em Dias Úteis</th>
                    <th className="py-3 px-4 text-center">Status de Entrega</th>
                    <th className="py-3 px-4">Etapa Atual</th>
                    <th className="py-3 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {processosFiltrados.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="text-center py-12 text-slate-400">
                        <FileText className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        Nenhum processo localizado com os filtros aplicados.
                      </td>
                    </tr>
                  ) : (
                    processosFiltrados.map((proc) => {
                      const analise = obterStatusPrazoProcesso(
                        proc.dataRecebimento,
                        proc.dataPrevistaConclusao,
                        proc.dataRealConclusao
                      );
                      const isConcluido = proc.etapaAtual === 'Concluído';

                      return (
                        <tr key={proc.id} className="hover:bg-slate-50/80 transition">
                          {/* Coluna 1: Processo / Exercício */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-bold text-slate-900 flex items-center space-x-1.5">
                              <span>{proc.numeroProcesso}</span>
                              <button
                                onClick={() => copiarTexto(proc.numeroProcesso)}
                                title="Copiar número"
                                className="text-slate-400 hover:text-slate-600 p-0.5 rounded cursor-pointer"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                            </div>
                            <div className="text-[11px] text-slate-500 font-medium">
                              Exercício {proc.exercicio} • {proc.modalidade}
                            </div>
                          </td>

                          {/* Coluna 2: Objeto Resumido */}
                          <td className="py-3.5 px-4 min-w-[240px] max-w-[320px]">
                            <p
                              className="font-medium text-slate-800 line-clamp-2"
                              title={proc.objetoResumido}
                            >
                              {proc.objetoResumido}
                            </p>
                            {proc.observacoes && (
                              <p className="text-[11px] text-slate-400 italic line-clamp-1 mt-0.5">
                                Obs: {proc.observacoes}
                              </p>
                            )}
                          </td>

                          {/* Coluna 3: Responsável / Fiscal */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-medium text-slate-800 flex items-center">
                              <User className="w-3 h-3 text-slate-400 mr-1.5" />
                              {proc.responsavel}
                            </div>
                            {proc.departamento && (
                              <div className="text-[11px] text-slate-400 truncate max-w-[160px]">
                                {proc.departamento}
                              </div>
                            )}
                          </td>

                          {/* Coluna 4: Datas Chave */}
                          <td className="py-3.5 px-4 whitespace-nowrap font-mono text-[11px] space-y-0.5">
                            <div className="text-slate-600">
                              <span className="text-slate-400 font-sans">Rec:</span>{' '}
                              {formatarDataBR(proc.dataRecebimento)}
                            </div>
                            <div className="text-slate-700 font-semibold">
                              <span className="text-slate-400 font-sans font-normal">Prev:</span>{' '}
                              {formatarDataBR(proc.dataPrevistaConclusao)}
                            </div>
                            {proc.dataRealConclusao && (
                              <div className="text-emerald-700 font-semibold">
                                <span className="text-emerald-600/70 font-sans font-normal">Real:</span>{' '}
                                {formatarDataBR(proc.dataRealConclusao)}
                              </div>
                            )}
                          </td>

                          {/* Coluna 5: Tempo Gasto em Dias Úteis */}
                          <td className="py-3.5 px-4 whitespace-nowrap text-center">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-extrabold bg-slate-100 text-slate-800 border border-slate-200">
                              <Clock className="w-3.5 h-3.5 text-slate-500 mr-1" />
                              {analise.diasUteisGastos} d.ú.
                            </span>
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              {isConcluido ? 'total realizado' : 'acumulados'}
                            </div>
                          </td>

                          {/* Coluna 6: Status de Entrega */}
                          <td className="py-3.5 px-4 whitespace-nowrap text-center">
                            {analise.atrasado ? (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                <AlertCircle className="w-3 h-3 mr-1 text-rose-600" />
                                Com Atraso
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-600" />
                                Dentro do Prazo
                              </span>
                            )}
                          </td>

                          {/* Coluna 7: Etapa Atual */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-block px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                                isConcluido
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-blue-50 text-blue-800 border-blue-200'
                              }`}
                            >
                              {proc.etapaAtual}
                            </span>
                          </td>

                          {/* Coluna 8: Ações */}
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end space-x-1.5">
                              <button
                                onClick={() => abrirAvancoEtapa(proc)}
                                className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] flex items-center space-x-1 transition cursor-pointer"
                                title="Avançar Etapa e Despachar"
                              >
                                <ArrowRight className="w-3 h-3 text-emerald-600" />
                                <span>Etapa</span>
                              </button>

                              <button
                                onClick={() => setProcessoHistorico(proc)}
                                className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 transition cursor-pointer"
                                title="Ver Histórico de Tramitação"
                              >
                                <History className="w-3.5 h-3.5" />
                              </button>

                              <button
                                onClick={() => abrirEditarProcesso(proc)}
                                className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 transition cursor-pointer"
                                title="Editar Processo"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>

                              <button
                                onClick={() => {
                                  removerProcesso(proc.id);
                                }}
                                className="p-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                                title="Excluir"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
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
        </div>
      )}

      {/* CONTEÚDO DA SUB-ABA 2: GERADOR SEQUENCIAL DE OC, OF E PA */}
      {subAba === 'sequenciais' && (
        <div className="space-y-6">
          {/* Card em Destaque do Gerador */}
          <div className="bg-gradient-to-r from-amber-50 via-white to-amber-50/40 p-6 rounded-2xl border border-amber-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-1">
              <div className="flex items-center space-x-2">
                <span className="p-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs flex items-center">
                  <Zap className="w-4 h-4 mr-1" /> Módulo Sequencial Oficial
                </span>
                <span className="text-xs text-amber-900 font-medium">Numeração Travada & Auditável</span>
              </div>
              <h2 className="text-xl font-bold text-slate-900">
                Gerador de Ordem de Compra (OC), Fornecimento (OF) e Processos (PA)
              </h2>
              <p className="text-xs text-slate-600 max-w-2xl">
                Garante numeração sequencial estrita por exercício anual. Evita duplicidade de
                emissões e padroniza as autorizações de fornecimento aos credores.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="bg-white p-3 rounded-xl border border-amber-200 shadow-xs text-center">
                <div className="text-[10px] text-slate-500 font-bold uppercase">Próxima OC</div>
                <div className="font-mono text-sm font-extrabold text-amber-700">
                  {obterProximoNumeroPrevisto('OC', 2026)}
                </div>
              </div>

              <div className="bg-white p-3 rounded-xl border border-amber-200 shadow-xs text-center">
                <div className="text-[10px] text-slate-500 font-bold uppercase">Próxima OF</div>
                <div className="font-mono text-sm font-extrabold text-blue-700">
                  {obterProximoNumeroPrevisto('OF', 2026)}
                </div>
              </div>

              <div className="bg-white p-3 rounded-xl border border-amber-200 shadow-xs text-center">
                <div className="text-[10px] text-slate-500 font-bold uppercase">Próximo PA</div>
                <div className="font-mono text-sm font-extrabold text-emerald-700">
                  {obterProximoNumeroPrevisto('PA', 2026)}
                </div>
              </div>

              <button
                onClick={() => setModalSequencialAberto(true)}
                className="px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center space-x-2 transition cursor-pointer shadow-md"
              >
                <Plus className="w-4 h-4" />
                <span>Emitir Nova Ordem</span>
              </button>
            </div>
          </div>

          {/* Livro Sequencial de Ordens Emitidas */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Livro de Registro de Numerações Emitidas ({sequenciais.length})
                </h3>
                <p className="text-xs text-slate-500">Histórico cronológico de emissões</p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-xs divide-y divide-slate-200">
                <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[11px]">
                  <tr>
                    <th className="py-3 px-4">Código / Tipo</th>
                    <th className="py-3 px-4">Objeto / Destinação</th>
                    <th className="py-3 px-4">Fornecedor / Destinatário</th>
                    <th className="py-3 px-4">Vínculo (Proc / Contrato)</th>
                    <th className="py-3 px-4 text-right">Valor Total</th>
                    <th className="py-3 px-4">Emissão / Usuário</th>
                    <th className="py-3 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sequenciais.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-10 text-slate-400">
                        Nenhuma ordem sequencial emitida até o momento.
                      </td>
                    </tr>
                  ) : (
                    sequenciais.map((seq) => (
                      <tr key={seq.id} className="hover:bg-slate-50 transition">
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`font-mono font-black text-xs px-2.5 py-1 rounded-md border ${
                              seq.tipo === 'OC'
                                ? 'bg-amber-50 text-amber-900 border-amber-200'
                                : seq.tipo === 'OF'
                                ? 'bg-blue-50 text-blue-900 border-blue-200'
                                : 'bg-emerald-50 text-emerald-900 border-emerald-200'
                            }`}
                          >
                            {seq.codigoFormatado}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 min-w-[200px] max-w-[300px]">
                          <div className="font-medium text-slate-900 line-clamp-2">{seq.objeto}</div>
                          {seq.observacoes && (
                            <div className="text-[11px] text-slate-400 italic mt-0.5 line-clamp-1">
                              {seq.observacoes}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {seq.fornecedor && (
                            <div className="font-semibold text-slate-800">{seq.fornecedor}</div>
                          )}
                          {seq.destinatario && (
                            <div className="text-[11px] text-slate-500">{seq.destinatario}</div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap text-slate-600 font-mono text-[11px]">
                          {seq.processoOrigem && <div>Proc: {seq.processoOrigem}</div>}
                          {seq.contratoOrigem && <div>Contr: {seq.contratoOrigem}</div>}
                          {!seq.processoOrigem && !seq.contratoOrigem && (
                            <span className="text-slate-400 font-sans italic">Sem vínculo direto</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap text-right font-extrabold text-slate-900">
                          {seq.valorTotal ? formatarMoeda(seq.valorTotal) : '-'}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap text-[11px]">
                          <div className="text-slate-800 font-medium">{seq.dataGeracao}</div>
                          <div className="text-slate-400">{seq.geradoPor}</div>
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end space-x-1.5">
                            <button
                              onClick={() => copiarTexto(seq.codigoFormatado)}
                              className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                              title="Copiar Código"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                mostrarToast(
                                  `Comprovante ${seq.codigoFormatado} • ${seq.fornecedor || seq.objeto} (${formatarMoeda(seq.valorTotal)})`,
                                  'info'
                                );
                              }}
                              className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                              title="Visualizar Comprovante"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => removerSequencial(seq.id)}
                              className="p-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                              title="Remover"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: NOVO OU EDITAR PROCESSO */}
      {modalNovoAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900 flex items-center">
                <FileText className="w-5 h-5 text-emerald-600 mr-2" />
                {processoEdicao ? 'Editar Processo de Demanda' : 'Cadastrar Novo Processo / Demanda'}
              </h3>
              <button
                onClick={() => setModalNovoAberto(false)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitProcesso} className="space-y-4 mt-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Número do Processo *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.numeroProcesso}
                    onChange={(e) => setFormData({ ...formData, numeroProcesso: e.target.value })}
                    placeholder="Ex: PA 042/2026"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Exercício (Ano) *
                  </label>
                  <input
                    type="number"
                    required
                    value={formData.exercicio}
                    onChange={(e) => setFormData({ ...formData, exercicio: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Modalidade *</label>
                  <select
                    value={formData.modalidade}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        modalidade: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    {modalidades.filter((m) => m.ativo).map((m) => (
                      <option key={m.id} value={m.nome}>
                        {m.nome}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Objeto Resumido *
                </label>
                <textarea
                  required
                  rows={2}
                  value={formData.objetoResumido}
                  onChange={(e) => setFormData({ ...formData, objetoResumido: e.target.value })}
                  placeholder="Descrição sucinta e clara da contratação pretendida..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Responsável / Fiscal *
                  </label>
                  <input
                    type="text"
                    required
                    list="lista-fiscais-proc"
                    value={formData.responsavel}
                    onChange={(e) => setFormData({ ...formData, responsavel: e.target.value })}
                    placeholder="Selecione ou digite o nome do fiscal / responsável"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                  <datalist id="lista-fiscais-proc">
                    {fiscais.filter((f) => f.ativo).map((f) => (
                      <option key={f.id} value={f.nome} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Departamento Requisitante
                  </label>
                  <input
                    type="text"
                    value={formData.departamento}
                    onChange={(e) => setFormData({ ...formData, departamento: e.target.value })}
                    placeholder="Ex: Secretaria de Saúde"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Data de Recebimento *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.dataRecebimento}
                    onChange={(e) => setFormData({ ...formData, dataRecebimento: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Data Prevista de Conclusão *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.dataPrevistaConclusao}
                    onChange={(e) =>
                      setFormData({ ...formData, dataPrevistaConclusao: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Data Prevista de Assinatura
                  </label>
                  <input
                    type="date"
                    value={formData.dataPrevistaAssinatura}
                    onChange={(e) =>
                      setFormData({ ...formData, dataPrevistaAssinatura: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Data Real de Conclusão (Opcional)
                  </label>
                  <input
                    type="date"
                    value={formData.dataRealConclusao}
                    onChange={(e) => setFormData({ ...formData, dataRealConclusao: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                  <span className="text-[10px] text-slate-400">Preencha apenas ao concluir</span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Etapa Atual *</label>
                  <select
                    value={formData.etapaAtual}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        etapaAtual: e.target.value as EtapaProcesso,
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    <option value="Elaboração ETP/TR">Elaboração ETP/TR</option>
                    <option value="Pesquisa de Preços">Pesquisa de Preços</option>
                    <option value="Parecer Jurídico">Parecer Jurídico</option>
                    <option value="Publicação de Edital">Publicação de Edital</option>
                    <option value="Sessão Pública / Disputa">Sessão Pública / Disputa</option>
                    <option value="Julgamento / Habilitação">Julgamento / Habilitação</option>
                    <option value="Adjudicação / Homologação">Adjudicação / Homologação</option>
                    <option value="Assinatura Contrato / Empenho">Assinatura Contrato / Empenho</option>
                    <option value="Concluído">Concluído</option>
                    <option value="Cancelado / Revogado">Cancelado / Revogado</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Observações / Histórico Inicial
                </label>
                <textarea
                  rows={2}
                  value={formData.observacoes}
                  onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })}
                  placeholder="Informações adicionais sobre o andamento..."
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
                  {processoEdicao ? 'Salvar Alterações' : 'Cadastrar Processo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: AVANÇAR ETAPA E REGISTRAR DESPACHO */}
      {modalAvancarAberto && processoParaAvancar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center">
                <ArrowRight className="w-4 h-4 text-emerald-600 mr-2" />
                Avançar Etapa: {processoParaAvancar.numeroProcesso}
              </h3>
              <button
                onClick={() => setModalAvancarAberto(false)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConfirmarAvanco} className="space-y-3 mt-3">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                <span className="font-semibold text-slate-500">Etapa Atual:</span>{' '}
                <strong className="text-blue-700">{processoParaAvancar.etapaAtual}</strong>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Selecione a Nova Etapa *
                </label>
                <select
                  required
                  value={formAvancar.novaEtapa}
                  onChange={(e) =>
                    setFormAvancar({ ...formAvancar, novaEtapa: e.target.value as EtapaProcesso })
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="Elaboração ETP/TR">Elaboração ETP/TR</option>
                  <option value="Pesquisa de Preços">Pesquisa de Preços</option>
                  <option value="Parecer Jurídico">Parecer Jurídico</option>
                  <option value="Publicação de Edital">Publicação de Edital</option>
                  <option value="Sessão Pública / Disputa">Sessão Pública / Disputa</option>
                  <option value="Julgamento / Habilitação">Julgamento / Habilitação</option>
                  <option value="Adjudicação / Homologação">Adjudicação / Homologação</option>
                  <option value="Assinatura Contrato / Empenho">Assinatura Contrato / Empenho</option>
                  <option value="Concluído">Concluído (Finalizar Processo)</option>
                  <option value="Cancelado / Revogado">Cancelado / Revogado</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Servidor Responsável pelo Despacho *
                </label>
                <input
                  type="text"
                  required
                  value={formAvancar.usuario}
                  onChange={(e) => setFormAvancar({ ...formAvancar, usuario: e.target.value })}
                  placeholder="Nome do servidor"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Despacho / Justificativa / Observação
                </label>
                <textarea
                  rows={3}
                  value={formAvancar.observacao}
                  onChange={(e) => setFormAvancar({ ...formAvancar, observacao: e.target.value })}
                  placeholder="Descreva o andamento realizado (ex: Minuta de edital aprovada pela procuradoria sem ressalvas)..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setModalAvancarAberto(false)}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer shadow-md"
                >
                  Confirmar Avanço
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: HISTÓRICO DE TRAMITAÇÃO */}
      {processoHistorico && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center">
                  <History className="w-4 h-4 text-emerald-600 mr-2" />
                  Histórico: {processoHistorico.numeroProcesso}
                </h3>
                <p className="text-xs text-slate-500">{processoHistorico.objetoResumido}</p>
              </div>
              <button
                onClick={() => setProcessoHistorico(null)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="relative border-l-2 border-emerald-500/40 ml-3 pl-4 space-y-4">
                {processoHistorico.historico.map((h, idx) => (
                  <div key={h.id || idx} className="relative">
                    <span className="absolute -left-[23px] top-1 w-3 h-3 rounded-full bg-emerald-600 ring-4 ring-emerald-50" />
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-900">{h.etapa}</span>
                        <span className="text-[11px] text-slate-500 font-mono">
                          {formatarDataBR(h.data)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 mt-1">{h.observacao}</p>
                      <div className="text-[10px] text-slate-400 mt-1">Por: {h.usuario}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 mt-4 flex justify-end">
              <button
                onClick={() => setProcessoHistorico(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                Fechar Histórico
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: GERAR NOVO SEQUENCIAL (OC / OF / PA) */}
      {modalSequencialAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900 flex items-center">
                  <Zap className="w-5 h-5 text-amber-500 mr-2" />
                  Gerar Sequencial Oficial (OC, OF ou PA)
                </h3>
                <p className="text-xs text-slate-500">
                  Próximo número calculado automaticamente:
                </p>
              </div>
              <button
                onClick={() => setModalSequencialAberto(false)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Banner com a numeração que será gerada */}
            <div className="my-4 p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold text-amber-800 uppercase">
                  Código Que Será Emitido:
                </span>
                <div className="font-mono text-2xl font-black text-amber-950">
                  {obterProximoNumeroPrevisto(formSeq.tipo, formSeq.ano)}
                </div>
              </div>
              <div className="text-right text-xs text-amber-800">
                <div>Exercício: <strong>{formSeq.ano}</strong></div>
                <div>Tipo: <strong>{formSeq.tipo === 'OC' ? 'Ordem de Compra' : formSeq.tipo === 'OF' ? 'Ordem de Fornecimento' : 'Processo Administrativo'}</strong></div>
              </div>
            </div>

            <form onSubmit={handleGerarSequencial} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Tipo de Numeração *
                  </label>
                  <select
                    value={formSeq.tipo}
                    onChange={(e) =>
                      setFormSeq({ ...formSeq, tipo: e.target.value as TipoSequencial })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  >
                    <option value="OC">OC - Ordem de Compra</option>
                    <option value="OF">OF - Ordem de Fornecimento</option>
                    <option value="PA">PA - Processo Administrativo</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Ano / Exercício *
                  </label>
                  <input
                    type="number"
                    required
                    value={formSeq.ano}
                    onChange={(e) => setFormSeq({ ...formSeq, ano: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Objeto / Finalidade da Ordem *
                </label>
                <textarea
                  required
                  rows={2}
                  value={formSeq.objeto}
                  onChange={(e) => setFormSeq({ ...formSeq, objeto: e.target.value })}
                  placeholder="Ex: Aquisição de 100 resmas de papel sulfite A4 e materiais de expediente..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Fornecedor / Credor
                  </label>
                  <input
                    type="text"
                    list="lista-fornecedores-seq"
                    value={formSeq.fornecedor}
                    onChange={(e) => setFormSeq({ ...formSeq, fornecedor: e.target.value })}
                    placeholder="Selecione ou digite a Razão Social"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                  <datalist id="lista-fornecedores-seq">
                    {fornecedores.map((f) => (
                      <option key={f.id} value={f.razaoSocial}>
                        {f.cnpj}
                      </option>
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Destinatário / Unidade Solicitante
                  </label>
                  <input
                    type="text"
                    value={formSeq.destinatario}
                    onChange={(e) => setFormSeq({ ...formSeq, destinatario: e.target.value })}
                    placeholder="Ex: Almoxarifado Central da Educação"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Processo Origem (PA)
                  </label>
                  <input
                    type="text"
                    value={formSeq.processoOrigem}
                    onChange={(e) => setFormSeq({ ...formSeq, processoOrigem: e.target.value })}
                    placeholder="Ex: PA 028/2026"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Contrato Origem
                  </label>
                  <input
                    type="text"
                    value={formSeq.contratoOrigem}
                    onChange={(e) => setFormSeq({ ...formSeq, contratoOrigem: e.target.value })}
                    placeholder="Ex: 018/2024"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Valor Total (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={formSeq.valorTotal}
                    onChange={(e) => setFormSeq({ ...formSeq, valorTotal: e.target.value })}
                    placeholder="0.00"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Emitido Por (Servidor) *
                  </label>
                  <input
                    type="text"
                    required
                    value={formSeq.geradoPor}
                    onChange={(e) => setFormSeq({ ...formSeq, geradoPor: e.target.value })}
                    placeholder="Nome do servidor emissor"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Observações Internas
                  </label>
                  <input
                    type="text"
                    value={formSeq.observacoes}
                    onChange={(e) => setFormSeq({ ...formSeq, observacoes: e.target.value })}
                    placeholder="Ex: Entrega em 5 dias úteis"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setModalSequencialAberto(false)}
                  className="px-3 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 transition cursor-pointer shadow-md"
                >
                  Confirmar e Gerar Sequencial
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
