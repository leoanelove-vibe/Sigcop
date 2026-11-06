import React, { useState } from 'react';
import { AppProvider } from './context/AppContext';
import { Header } from './components/Header';
import { Dashboard } from './components/Dashboard';
import { ProcessosModule } from './components/ProcessosModule';
import { ContratosModule } from './components/ContratosModule';
import { CadastrosModule } from './components/CadastrosModule';
import { CredenciaisModule } from './components/CredenciaisModule';
import { ImportacaoModule } from './components/ImportacaoModule';
import { BackupModal } from './components/BackupModal';
import { ToastContainer } from './components/ToastContainer';
import { Building2, ShieldCheck, Scale } from 'lucide-react';
import { AbaSistema } from './types';

function AppContent() {
  const [abaAtiva, setAbaAtiva] = useState<AbaSistema>('dashboard');
  const [backupModalAberto, setBackupModalAberto] = useState(false);

  return (
    <div className="min-h-screen bg-slate-100/70 text-slate-900 flex flex-col font-sans antialiased selection:bg-emerald-500 selection:text-white">
      {/* Header com Navegação e Alertas Globais */}
      <Header
        abaAtiva={abaAtiva}
        setAbaAtiva={setAbaAtiva}
        abrirBackupModal={() => setBackupModalAberto(true)}
      />

      {/* Conteúdo Principal */}
      <main className="flex-1 w-full max-w-full mx-auto px-2 sm:px-4 lg:px-6 py-5">
        {abaAtiva === 'dashboard' && (
          <Dashboard
            setAbaAtiva={setAbaAtiva}
            abrirModalNovoProcesso={() => {
              setAbaAtiva('processos');
            }}
            abrirModalNovoContrato={() => {
              setAbaAtiva('contratos');
            }}
            abrirModalGeradorSequencial={() => {
              setAbaAtiva('processos');
            }}
          />
        )}

        {abaAtiva === 'processos' && <ProcessosModule />}

        {abaAtiva === 'contratos' && <ContratosModule />}

        {abaAtiva === 'cadastros' && <CadastrosModule />}

        {abaAtiva === 'credenciais' && <CredenciaisModule />}

        {abaAtiva === 'importacao' && <ImportacaoModule />}
      </main>

      {/* Rodapé Institucional */}
      <footer className="bg-white border-t border-slate-200 mt-12 py-5 text-xs text-slate-500">
        <div className="w-full max-w-full mx-auto px-2 sm:px-4 lg:px-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <Building2 className="w-4 h-4 text-emerald-600" />
            <span className="font-bold text-slate-700">SIGCOP</span>
            <span>• Sistema de Gestão Pública de Contratos e Processos Licitatórios</span>
          </div>

          <div className="flex items-center space-x-4 text-[11px]">
            <span className="flex items-center">
              <Scale className="w-3.5 h-3.5 mr-1 text-slate-400" /> Em conformidade com a Lei nº
              14.133/2021
            </span>
            <span className="flex items-center">
              <ShieldCheck className="w-3.5 h-3.5 mr-1 text-emerald-600" /> Dados seguros e auditáveis
            </span>
          </div>
        </div>
      </footer>

      {/* Modal de Backup e Exportação */}
      <BackupModal
        aberto={backupModalAberto}
        fechar={() => setBackupModalAberto(false)}
      />

      {/* Container de Toasts */}
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
