import React from 'react';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, removerToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col space-y-2 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => {
        let bg = 'bg-slate-900 text-white border-slate-700';
        let icon = <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />;

        if (toast.tipo === 'erro') {
          bg = 'bg-rose-900 text-white border-rose-700';
          icon = <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />;
        } else if (toast.tipo === 'alerta') {
          bg = 'bg-amber-900 text-white border-amber-700';
          icon = <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />;
        } else if (toast.tipo === 'info') {
          bg = 'bg-blue-900 text-white border-blue-700';
          icon = <Info className="w-4 h-4 text-blue-300 shrink-0" />;
        }

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto p-3.5 rounded-xl border shadow-xl flex items-center justify-between text-xs font-medium space-x-2.5 transition transform translate-y-0 ${bg}`}
          >
            <div className="flex items-center space-x-2">
              {icon}
              <span>{toast.mensagem}</span>
            </div>
            <button
              onClick={() => removerToast(toast.id)}
              className="text-slate-300 hover:text-white p-0.5 rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
