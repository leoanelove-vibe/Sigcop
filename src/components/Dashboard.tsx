import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  FolderGit2,
  Plus,
  ShieldAlert,
  TrendingUp,
  ArrowRight,
  Sparkles,
  Zap,
  Database,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatarDataBR,
  formatarMoeda,
  obterSemaforoContrato,
  obterStatusPrazoProcesso,
} from '../utils/dateUtils';
import { AbaSistema, EtapaProcesso } from '../types';

interface DashboardProps {
  setAbaAtiva: (aba: AbaSistema) => void;
  abrirModalNovoProcesso: () => void;
  abrirModalNovoContrato: () => void;
  abrirModalGeradorSequencial: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  setAbaAtiva,
  abrirModalNovoProcesso,
  abrirModalNovoContrato,
  abrirModalGeradorSequencial,
}) => {
  const { contratos, processos, sequenciais, modalidades, fornecedores, fiscais } = useApp();

  // Análise Semafórica de Contratos
  let totalVerdes = 0;
  let totalAmarelos = 0;
  let totalVermelhos = 0;
  let valorTotalAnual = 0;

  contratos.forEach((c) => {
    if (c.status === 'Ativo') {
      valorTotalAnual += c.valorAnual || 0;
    }
    const sem = obterSemaforoContrato(c.fimVigencia);
    if (sem.status === 'verde') totalVerdes++;
    else if (sem.status === 'amarelo') totalAmarelos++;
    else if (sem.status === 'vermelho') totalVermelhos++;
  });

  // Contratos Críticos que precisam de atenção imediata
  const contratosAtencaoUrgente = contratos
    .filter((c) => {
      const sem = obterSemaforoContrato(c.fimVigencia);
      return sem.status === 'vermelho' || sem.status === 'amarelo';
    })
    .sort((a, b) => {
      const semA = obterSemaforoContrato(a.fimVigencia).diasRestantes;
      const semB = obterSemaforoContrato(b.fimVigencia).diasRestantes;
      return semA - semB;
    });

  // Análise de Desempenho de Prazos de Processos
  let concluidosNoPrazo = 0;
  let concluidosComAtraso = 0;
  let emAndamentoNoPrazo = 0;
  let emAndamentoComAtraso = 0;

  processos.forEach((p) => {
    const analise = obterStatusPrazoProcesso(
      p.dataRecebimento,
      p.dataPrevistaConclusao,
      p.dataRealConclusao
    );
    if (p.etapaAtual === 'Concluído') {
      if (analise.atrasado) concluidosComAtraso++;
      else concluidosNoPrazo++;
    } else if (p.etapaAtual !== 'Cancelado / Revogado') {
      if (analise.atrasado) emAndamentoComAtraso++;
      else emAndamentoNoPrazo++;
    }
  });

  const totalConcluidos = concluidosNoPrazo + concluidosComAtraso;
  const taxaSucessoConcluidos =
    totalConcluidos > 0 ? Math.round((concluidosNoPrazo / totalConcluidos) * 100) : 100;

  const totalAtivos = emAndamentoNoPrazo + emAndamentoComAtraso;

  // Distribuição por Etapas
  const etapasLista: EtapaProcesso[] = [
    'Elaboração ETP/TR',
    'Pesquisa de Preços',
    'Parecer Jurídico',
    'Publicação de Edital',
    'Sessão Pública / Disputa',
    'Julgamento / Habilitação',
    'Adjudicação / Homologação',
    'Assinatura Contrato / Empenho',
    'Concluído',
  ];

  const contagemEtapas = etapasLista.map((etapa) => {
    const qtd = processos.filter((p) => p.etapaAtual === etapa).length;
    return { etapa, qtd };
  });

  return (
    <div className="space-y-6">
      {/* Top Banner de Ações Rápidas */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 p-6 rounded-2xl border border-slate-700/60 shadow-lg text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              <Sparkles className="w-3 h-3 mr-1" /> Painel Executivo
            </span>
            <span className="text-slate-400 text-xs">Visão Unificada em Tempo Real</span>
          </div>
          <h1 className="text-2xl font-bold text-white mt-1">
            Controle de Processos, Licitações & Gestão de Contratos
          </h1>
          <p className="text-sm text-slate-300 mt-1 max-w-2xl">
            Monitore vigências, automatize semáforos de prorrogação e acompanhe a eficiência dos
            prazos do departamento com conformidade legal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setAbaAtiva('cadastros')}
            className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-medium text-xs transition cursor-pointer"
          >
            <Database className="w-4 h-4 text-emerald-400" />
            <span>Cadastros ({modalidades.length + fornecedores.length + fiscais.length})</span>
          </button>
          <button
            onClick={abrirModalGeradorSequencial}
            className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition cursor-pointer shadow-md"
          >
            <Zap className="w-4 h-4 text-slate-950" />
            <span>Gerar Sequencial (OC/OF/PA)</span>
          </button>
          <button
            onClick={abrirModalNovoProcesso}
            className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-medium text-xs transition cursor-pointer"
          >
            <Plus className="w-4 h-4 text-emerald-400" />
            <span>Novo Processo</span>
          </button>
          <button
            onClick={abrirModalNovoContrato}
            className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs transition cursor-pointer shadow-md"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Contrato</span>
          </button>
        </div>
      </div>

      {/* Grid de Métricas Principais */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Contratos Críticos (< 30 dias ou Vencidos) */}
        <div
          onClick={() => setAbaAtiva('contratos')}
          className="bg-white p-5 rounded-xl border border-rose-200/80 shadow-sm hover:shadow-md transition cursor-pointer relative overflow-hidden group"
        >
          <div className="absolute top-0 right-0 w-24 h-24 bg-rose-50 rounded-bl-full -z-0 opacity-60 group-hover:scale-105 transition-transform" />
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-rose-700 uppercase tracking-wider">
                Vencimento Crítico (&lt; 30d)
              </p>
              <h3 className="text-3xl font-extrabold text-slate-900 mt-1">{totalVermelhos}</h3>
              <p className="text-xs text-rose-600 font-medium mt-1 flex items-center">
                <AlertTriangle className="w-3.5 h-3.5 mr-1 text-rose-500" />
                Vencidos ou &lt; 30 dias
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-rose-100 flex items-center justify-center text-rose-600">
              <ShieldAlert className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Card 2: Contratos em Alerta (30 a 90 dias) */}
        <div
          onClick={() => setAbaAtiva('contratos')}
          className="bg-white p-5 rounded-xl border border-amber-200/80 shadow-sm hover:shadow-md transition cursor-pointer relative overflow-hidden group"
        >
          <div className="absolute top-0 right-0 w-24 h-24 bg-amber-50 rounded-bl-full -z-0 opacity-60 group-hover:scale-105 transition-transform" />
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-amber-700 uppercase tracking-wider">
                Alerta de Prorrogação (30-90d)
              </p>
              <h3 className="text-3xl font-extrabold text-slate-900 mt-1">{totalAmarelos}</h3>
              <p className="text-xs text-amber-700 font-medium mt-1 flex items-center">
                <Clock className="w-3.5 h-3.5 mr-1 text-amber-500" />
                Iniciar aditivo / nova licitação
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center text-amber-600">
              <AlertTriangle className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Card 3: Processos em Andamento e SLA */}
        <div
          onClick={() => setAbaAtiva('processos')}
          className="bg-white p-5 rounded-xl border border-blue-200/80 shadow-sm hover:shadow-md transition cursor-pointer relative overflow-hidden group"
        >
          <div className="absolute top-0 right-0 w-24 h-24 bg-blue-50 rounded-bl-full -z-0 opacity-60 group-hover:scale-105 transition-transform" />
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-blue-700 uppercase tracking-wider">
                Processos em Tramitação
              </p>
              <h3 className="text-3xl font-extrabold text-slate-900 mt-1">{totalAtivos}</h3>
              <div className="flex items-center space-x-2 mt-1">
                <span className="text-xs text-emerald-600 font-medium">
                  {emAndamentoNoPrazo} no prazo
                </span>
                {emAndamentoComAtraso > 0 && (
                  <span className="text-xs text-rose-600 font-medium">
                    • {emAndamentoComAtraso} atrasados
                  </span>
                )}
              </div>
            </div>
            <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center text-blue-600">
              <FolderGit2 className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Card 4: Valor Anual Sob Gestão */}
        <div
          onClick={() => setAbaAtiva('contratos')}
          className="bg-white p-5 rounded-xl border border-emerald-200/80 shadow-sm hover:shadow-md transition cursor-pointer relative overflow-hidden group"
        >
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-50 rounded-bl-full -z-0 opacity-60 group-hover:scale-105 transition-transform" />
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-emerald-700 uppercase tracking-wider">
                Valor Total Contratado / Ano
              </p>
              <h3 className="text-2xl font-extrabold text-slate-900 mt-1">
                {formatarMoeda(valorTotalAnual)}
              </h3>
              <p className="text-xs text-emerald-600 font-medium mt-1">
                {contratos.filter((c) => c.status === 'Ativo').length} contratos ativos no órgão
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-600">
              <TrendingUp className="w-6 h-6" />
            </div>
          </div>
        </div>
      </div>

      {/* Seção Central: Semáforo de Vencimentos & Desempenho de Prazos */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Coluna 1 & 2: Tabela de Alertas Imediatos de Vencimento de Contratos */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-lg font-bold text-slate-900 flex items-center">
                <ShieldAlert className="w-5 h-5 text-rose-600 mr-2" />
                Alerta Semafórico de Vigências (Atenção Prioritária)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Contratos que exigem ação preventiva imediata (&lt; 90 dias para expiração)
              </p>
            </div>
            <button
              onClick={() => setAbaAtiva('contratos')}
              className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 flex items-center transition cursor-pointer"
            >
              Ver todos ({contratos.length}) <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </button>
          </div>

          {contratosAtencaoUrgente.length === 0 ? (
            <div className="text-center py-10">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">
                Nenhum contrato em situação crítica no momento!
              </p>
              <p className="text-xs text-slate-500">
                Todos os contratos ativos possuem mais de 90 dias de vigência restante.
              </p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 overflow-x-auto">
              <table className="min-w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-400 font-semibold border-b border-slate-100">
                    <th className="pb-3 pl-1">Semáforo</th>
                    <th className="pb-3">Contrato / Pasta</th>
                    <th className="pb-3">Fornecedor</th>
                    <th className="pb-3">Vigência Final</th>
                    <th className="pb-3">Valor Anual</th>
                    <th className="pb-3 text-right pr-1">Ação Sugerida</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {contratosAtencaoUrgente.slice(0, 5).map((contrato) => {
                    const sem = obterSemaforoContrato(contrato.fimVigencia);
                    return (
                      <tr key={contrato.id} className="hover:bg-slate-50 transition">
                        <td className="py-3 pl-1 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${sem.badgeClass}`}
                          >
                            <span className={`w-2 h-2 rounded-full mr-1.5 ${sem.dotClass}`} />
                            {sem.label}
                          </span>
                        </td>
                        <td className="py-3">
                          <div className="font-bold text-slate-900">
                            Nº {contrato.numeroContrato}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            {contrato.numeroPasta}
                          </div>
                        </td>
                        <td className="py-3">
                          <div className="font-medium text-slate-800 max-w-[180px] truncate" title={contrato.fornecedor}>
                            {contrato.fornecedor}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Proc: {contrato.processoOrigem}
                          </div>
                        </td>
                        <td className="py-3 whitespace-nowrap font-medium text-slate-700">
                          {formatarDataBR(contrato.fimVigencia)}
                        </td>
                        <td className="py-3 whitespace-nowrap font-semibold text-slate-900">
                          {formatarMoeda(contrato.valorAnual)}
                        </td>
                        <td className="py-3 text-right pr-1 whitespace-nowrap">
                          {sem.status === 'vermelho' ? (
                            <span className="inline-block text-[11px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                              Novo Processo / Emergencial
                            </span>
                          ) : (
                            <span className="inline-block text-[11px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                              Formalizar Aditivo
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Coluna 3: Desempenho de Prazos (SLA) & Regras do Semáforo */}
        <div className="space-y-6">
          {/* Card Indicador de Cumprimento de Prazos */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-base font-bold text-slate-900 flex items-center mb-1">
              <Clock className="w-4 h-4 text-emerald-600 mr-2" />
              Desempenho de Prazos (SLA)
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Cálculo baseado em dias úteis das entregas
            </p>

            <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-xs font-semibold text-slate-700">Processos Concluídos</span>
                <span className="text-xs font-bold text-slate-900">
                  {concluidosNoPrazo}/{totalConcluidos} no prazo ({taxaSucessoConcluidos}%)
                </span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-emerald-500 h-2.5 rounded-full transition-all duration-500"
                  style={{ width: `${taxaSucessoConcluidos}%` }}
                />
              </div>

              <div className="pt-2 border-t border-slate-200/80 grid grid-cols-2 gap-2 text-center">
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <div className="text-xs text-slate-500">No Prazo</div>
                  <div className="text-base font-bold text-emerald-600">
                    {concluidosNoPrazo + emAndamentoNoPrazo}
                  </div>
                </div>
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <div className="text-xs text-slate-500">Com Atraso</div>
                  <div className="text-base font-bold text-rose-600">
                    {concluidosComAtraso + emAndamentoComAtraso}
                  </div>
                </div>
              </div>
            </div>

            {/* Legenda do Semáforo Conforme Regra de Negócio */}
            <div className="mt-5 space-y-2 border-t border-slate-100 pt-4">
              <div className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Regras Semafóricas do Sistema:
              </div>
              <div className="flex items-start space-x-2 text-xs text-slate-600">
                <span className="w-3 h-3 rounded-full bg-emerald-500 mt-0.5 shrink-0" />
                <span>
                  <strong>Verde (&gt; 90 dias):</strong> Vigência regular com margem confortável.
                </span>
              </div>
              <div className="flex items-start space-x-2 text-xs text-slate-600">
                <span className="w-3 h-3 rounded-full bg-amber-500 mt-0.5 shrink-0" />
                <span>
                  <strong>Amarelo (30 a 90 dias):</strong> Alerta de prorrogação ou abertura de nova
                  licitação.
                </span>
              </div>
              <div className="flex items-start space-x-2 text-xs text-slate-600">
                <span className="w-3 h-3 rounded-full bg-rose-500 mt-0.5 shrink-0" />
                <span>
                  <strong>Vermelho (&lt; 30 dias / Vencido):</strong> Risco de descontinuidade do
                  serviço.
                </span>
              </div>
            </div>
          </div>

          {/* Card Resumo do Gerador Sequencial */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-bold text-slate-900 flex items-center">
                <Zap className="w-4 h-4 text-amber-500 mr-2" />
                Últimos Sequenciais Emitidos
              </h4>
              <button
                onClick={() => setAbaAtiva('processos')}
                className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 cursor-pointer"
              >
                Gerenciador
              </button>
            </div>
            <div className="space-y-2">
              {sequenciais.slice(0, 3).map((s) => (
                <div
                  key={s.id}
                  className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-mono font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
                      {s.codigoFormatado}
                    </span>
                    <p className="text-[11px] text-slate-600 truncate max-w-[200px] mt-1">
                      {s.objeto}
                    </p>
                  </div>
                  <span className="text-[10px] text-slate-400">{s.dataGeracao.split(' ')[0]}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Seção Inferior: Funil de Etapas dos Processos */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-lg font-bold text-slate-900 flex items-center">
              <FolderGit2 className="w-5 h-5 text-emerald-600 mr-2" />
              Distribuição dos Processos por Etapa de Tramitação
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Acompanhamento do fluxo licitatório segundo a Lei 14.133/2021
            </p>
          </div>
          <button
            onClick={() => setAbaAtiva('processos')}
            className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 flex items-center transition cursor-pointer"
          >
            Acessar Módulo de Processos <ArrowRight className="w-3.5 h-3.5 ml-1" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-9 gap-2.5">
          {contagemEtapas.map(({ etapa, qtd }) => {
            const isConcluido = etapa === 'Concluído';
            return (
              <div
                key={etapa}
                className={`p-3 rounded-xl border text-center transition ${
                  qtd > 0
                    ? isConcluido
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950 font-medium'
                      : 'bg-blue-50/70 border-blue-200 text-blue-950 font-medium shadow-xs'
                    : 'bg-slate-50 border-slate-100 text-slate-400'
                }`}
              >
                <div
                  className={`text-2xl font-black ${
                    qtd > 0 ? (isConcluido ? 'text-emerald-700' : 'text-blue-700') : 'text-slate-300'
                  }`}
                >
                  {qtd}
                </div>
                <div className="text-[11px] leading-tight mt-1 line-clamp-2" title={etapa}>
                  {etapa}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
