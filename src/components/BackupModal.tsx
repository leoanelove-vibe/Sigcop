import React, { useRef } from 'react';
import {
  Download,
  FileSpreadsheet,
  HardDriveDownload,
  RotateCcw,
  Upload,
  X,
  FileJson,
  CheckCircle,
  Database,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

interface BackupModalProps {
  aberto: boolean;
  fechar: () => void;
}

export const BackupModal: React.FC<BackupModalProps> = ({ aberto, fechar }) => {
  const {
    exportarProcessosCSV,
    exportarContratosCSV,
    exportarSequenciaisCSV,
    exportarBackupJSON,
    importarBackupJSON,
    restaurarDadosIniciais,
    mostrarToast,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!aberto) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        const ok = importarBackupJSON(content);
        if (ok) fechar();
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center">
              <Database className="w-5 h-5 text-emerald-600 mr-2" />
              Substituição de Planilhas & Gerenciador de Dados
            </h3>
            <p className="text-xs text-slate-500">
              Exporte para Excel ou faça backup para sincronização
            </p>
          </div>
          <button
            onClick={fechar}
            className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 mt-4">
          {/* Seção 1: Exportação de Planilhas Excel / CSV */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wide flex items-center">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600 mr-1.5" />
              Exportar para Planilhas (CSV / Excel)
            </span>
            <p className="text-xs text-slate-500">
              Gera arquivos compatíveis com Excel e LibreOffice com codificação UTF-8 e separador de ponto e vírgula.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              <button
                onClick={exportarProcessosCSV}
                className="p-2.5 rounded-lg bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-slate-800 text-xs font-semibold flex flex-col items-center justify-center transition cursor-pointer"
              >
                <span>Planilha de</span>
                <span className="text-emerald-700 font-bold">Processos</span>
              </button>

              <button
                onClick={exportarContratosCSV}
                className="p-2.5 rounded-lg bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-slate-800 text-xs font-semibold flex flex-col items-center justify-center transition cursor-pointer"
              >
                <span>Planilha de</span>
                <span className="text-emerald-700 font-bold">Contratos</span>
              </button>

              <button
                onClick={exportarSequenciaisCSV}
                className="p-2.5 rounded-lg bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-slate-800 text-xs font-semibold flex flex-col items-center justify-center transition cursor-pointer"
              >
                <span>Livro de</span>
                <span className="text-amber-700 font-bold">Ordens OC/OF</span>
              </button>
            </div>
          </div>

          {/* Seção 2: Backup Completo JSON */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wide flex items-center">
              <FileJson className="w-4 h-4 text-blue-600 mr-1.5" />
              Backup Completo & Migração (JSON)
            </span>
            <p className="text-xs text-slate-500">
              Salva todos os processos, contratos, ordens e cofre de senhas em um único arquivo para portabilidade.
            </p>

            <div className="flex space-x-2 pt-1">
              <button
                onClick={exportarBackupJSON}
                className="flex-1 py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center space-x-1.5 transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Baixar Backup Completo</span>
              </button>

              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 py-2 px-3 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold flex items-center justify-center space-x-1.5 transition cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Restaurar / Importar</span>
              </button>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept=".json"
                className="hidden"
              />
            </div>
          </div>

          {/* Seção 3: Restaurar Demonstração Inicial */}
          <div className="pt-2 flex items-center justify-between border-t border-slate-100">
            <button
              onClick={() => {
                restaurarDadosIniciais();
                fechar();
              }}
              className="text-xs text-slate-500 hover:text-slate-800 flex items-center space-x-1 cursor-pointer transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restaurar dados de exemplo</span>
            </button>

            <button
              onClick={fechar}
              className="px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
