import React from 'react';
import {
  FileText,
  FolderGit2,
  KeyRound,
  LayoutDashboard,
  Download,
  Building2,
  AlertTriangle,
  FileUp,
  Database,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { obterSemaforoContrato } from '../utils/dateUtils';
import { AbaSistema } from '../types';

interface HeaderProps {
  abaAtiva: AbaSistema;
  setAbaAtiva: (aba: AbaSistema) => void;
  abrirBackupModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({ abaAtiva, setAbaAtiva, abrirBackupModal }) => {
  const { contratos, processos, modalidades, fornecedores, fiscais } = useApp();

  // Contratos que requerem atenção urgente (< 90 dias)
  const contratosCriticos = contratos.filter((c) => {
    const sem = obterSemaforoContrato(c.fimVigencia);
    return sem.status === 'vermelho';
  });

  const contratosAtencao = contratos.filter((c) => {
    const sem = obterSemaforoContrato(c.fimVigencia);
    return sem.status === 'amarelo';
  });

  const processosAtrasados = processos.filter((p) => {
    if (p.etapaAtual === 'Concluído' || p.etapaAtual === 'Cancelado / Revogado') return false;
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const prev = new Date(p.dataPrevistaConclusao + 'T00:00:00');
    return hoje > prev;
  });

  const totalCadastros = modalidades.length + fornecedores.length + fiscais.length;
  const anoCorrente = 2026;

  return (
    <header className="bg-slate-900 border-b border-slate-800 text-white sticky top-0 z-30 shadow-md">
      {/* Top Banner Institucional */}
      <div className="w-full max-w-full mx-auto px-2 sm:px-4 lg:px-6">
        <div className="flex items-center justify-between h-16 border-b border-slate-800/80">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-600 flex items-center justify-center shadow-lg shadow-emerald-900/30">
              <Building2 className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-extrabold tracking-tight text-xl text-white">SIGCOP</span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  Lei 14.133/2021
                </span>
                <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                  Exercício {anoCorrente}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Sistema Integrado de Gestão Pública de Compras, Processos e Contratos
              </p>
            </div>
          </div>

          {/* Quick Badges & Actions */}
          <div className="flex items-center space-x-2 sm:space-x-3">
            {contratosCriticos.length > 0 && (
              <button
                onClick={() => setAbaAtiva('contratos')}
                className="hidden md:flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-medium hover:bg-rose-500/25 transition cursor-pointer"
                title="Contratos vencidos ou com vencimento em menos de 30 dias"
              >
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                <span>{contratosCriticos.length} Contrato(s) Crítico(s)</span>
              </button>
            )}

            {contratosAtencao.length > 0 && (
              <button
                onClick={() => setAbaAtiva('contratos')}
                className="hidden lg:flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-medium hover:bg-amber-500/25 transition cursor-pointer"
                title="Contratos entre 30 e 90 dias do vencimento (necessitam de prorrogação ou nova licitação)"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                <span>{contratosAtencao.length} em Alerta (30-90d)</span>
              </button>
            )}

            {processosAtrasados.length > 0 && (
              <button
                onClick={() => setAbaAtiva('processos')}
                className="hidden sm:flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-orange-500/15 border border-orange-500/30 text-orange-300 text-xs font-medium hover:bg-orange-500/25 transition cursor-pointer"
              >
                <span>{processosAtrasados.length} Proc. Atrasado(s)</span>
              </button>
            )}

            <button
              onClick={abrirBackupModal}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 transition cursor-pointer shadow-sm"
              title="Exportar dados para Excel/CSV ou Restaurar Backup"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Exportar / Planilhas</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex space-x-1 py-2 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setAbaAtiva('dashboard')}
            className={`flex items-center space-x-2 px-3.5 py-2 rounded-lg text-sm font-medium transition cursor-pointer whitespace-nowrap ${
              abaAtiva === 'dashboard'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Painel / Dashboard</span>
          </button>

          <button
            onClick={() => setAbaAtiva('processos')}
            className={`flex items-center space-x-2 px-3.5 py-2 rounded-lg text-sm font-medium transition cursor-pointer whitespace-nowrap ${
              abaAtiva === 'processos'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <FolderGit2 className="w-4 h-4" />
            <span>Processos & Sequenciais (OC/OF/PA)</span>
            {processos.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[11px] bg-slate-700 text-slate-200 font-semibold">
                {processos.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setAbaAtiva('contratos')}
            className={`flex items-center space-x-2 px-3.5 py-2 rounded-lg text-sm font-medium transition cursor-pointer whitespace-nowrap ${
              abaAtiva === 'contratos'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Gestão de Contratos & Vencimentos</span>
            {contratos.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[11px] bg-slate-700 text-slate-200 font-semibold">
                {contratos.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setAbaAtiva('cadastros')}
            className={`flex items-center space-x-2 px-3.5 py-2 rounded-lg text-sm font-medium transition cursor-pointer whitespace-nowrap ${
              abaAtiva === 'cadastros'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Database className="w-4 h-4 text-emerald-400" />
            <span>Cadastros Base</span>
            {totalCadastros > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[11px] bg-slate-700 text-slate-200 font-semibold">
                {totalCadastros}
              </span>
            )}
          </button>

          <button
            onClick={() => setAbaAtiva('credenciais')}
            className={`flex items-center space-x-2 px-3.5 py-2 rounded-lg text-sm font-medium transition cursor-pointer whitespace-nowrap ${
              abaAtiva === 'credenciais'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <KeyRound className="w-4 h-4" />
            <span>Cofre de Acessos & Senhas</span>
          </button>

          <button
            onClick={() => setAbaAtiva('importacao')}
            className={`flex items-center space-x-2 px-3.5 py-2 rounded-lg text-sm font-medium transition cursor-pointer whitespace-nowrap ${
              abaAtiva === 'importacao'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <FileUp className="w-4 h-4 text-blue-400" />
            <span>Importar Planilhas</span>
          </button>
        </div>
      </div>
    </header>
  );
};
