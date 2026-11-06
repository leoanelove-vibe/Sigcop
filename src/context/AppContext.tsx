import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  Contrato,
  CredencialAcesso,
  EtapaProcesso,
  FiscalCadastro,
  FornecedorCadastro,
  ModalidadeCadastro,
  PrazoSLARegistro,
  ProcessoDemanda,
  RegistroSequencial,
  TipoSequencial,
} from '../types';
import {
  SEED_CONTRATOS,
  SEED_CREDENCIAS,
  SEED_FISCAIS,
  SEED_FORNECEDORES,
  SEED_MODALIDADES,
  SEED_PRAZOS_SLA,
  SEED_PROCESSOS,
  SEED_SEQUENCIAIS,
} from '../utils/seedData';

interface ToastNotification {
  id: string;
  tipo: 'sucesso' | 'info' | 'alerta' | 'erro';
  mensagem: string;
}

interface AppContextType {
  // Dados Principais
  processos: ProcessoDemanda[];
  contratos: Contrato[];
  sequenciais: RegistroSequencial[];
  credenciais: CredencialAcesso[];
  prazosSLA: PrazoSLARegistro[];

  // Dados Cadastrais (Tabelas Auxiliares)
  modalidades: ModalidadeCadastro[];
  fornecedores: FornecedorCadastro[];
  fiscais: FiscalCadastro[];

  // Ações de Modalidades
  adicionarModalidade: (mod: Omit<ModalidadeCadastro, 'id'>) => void;
  atualizarModalidade: (id: string, dados: Partial<ModalidadeCadastro>) => void;
  removerModalidade: (id: string) => void;

  // Ações de Fornecedores (Razão Social e CNPJ)
  adicionarFornecedor: (forn: Omit<FornecedorCadastro, 'id'>) => void;
  atualizarFornecedor: (id: string, dados: Partial<FornecedorCadastro>) => void;
  removerFornecedor: (id: string) => void;

  // Ações de Fiscais Designados
  adicionarFiscal: (fisc: Omit<FiscalCadastro, 'id'>) => void;
  atualizarFiscal: (id: string, dados: Partial<FiscalCadastro>) => void;
  removerFiscal: (id: string) => void;

  // Ações de Processos
  adicionarProcesso: (processo: Omit<ProcessoDemanda, 'id' | 'historico'>) => void;
  atualizarProcesso: (id: string, dados: Partial<ProcessoDemanda>) => void;
  removerProcesso: (id: string) => void;
  avancarEtapaProcesso: (id: string, novaEtapa: EtapaProcesso, usuario: string, observacao: string) => void;

  // Ações de Contratos
  adicionarContrato: (contrato: Omit<Contrato, 'id' | 'aditivos'>) => void;
  atualizarContrato: (id: string, dados: Partial<Contrato>) => void;
  removerContrato: (id: string) => void;
  adicionarAditivoContrato: (
    contratoId: string,
    aditivo: {
      tipo: 'Prorrogação de Vigência' | 'Acréscimo de Valor' | 'Supressão' | 'Reajuste / Repactuação' | 'Outros';
      novoFimVigencia?: string;
      valorAditivo?: number;
      justificativa: string;
    }
  ) => void;

  // Gerador Sequencial
  gerarProximoSequencial: (dados: {
    tipo: TipoSequencial;
    ano?: number;
    processoOrigem?: string;
    contratoOrigem?: string;
    fornecedor?: string;
    destinatario?: string;
    objeto: string;
    valorTotal?: number;
    geradoPor: string;
    observacoes?: string;
  }) => RegistroSequencial;
  removerSequencial: (id: string) => void;

  // Credenciais
  adicionarCredencial: (cred: Omit<CredencialAcesso, 'id' | 'atualizadoEm'>) => void;
  atualizarCredencial: (id: string, dados: Partial<CredencialAcesso>) => void;
  removerCredencial: (id: string) => void;

  // Utilitários de Planilha, Importação & Transição
  limparDadosFicticios: (opcoes?: {
    processos?: boolean;
    contratos?: boolean;
    sequenciais?: boolean;
    credenciais?: boolean;
    prazosSLA?: boolean;
    cadastros?: boolean;
  }) => void;
  importarProcessosEmLote: (
    novos: ProcessoDemanda[],
    modoDuplicado?: 'ignorar' | 'substituir'
  ) => { importados: number; duplicados: number };
  importarContratosEmLote: (
    novos: Contrato[],
    modoDuplicado?: 'ignorar' | 'substituir'
  ) => { importados: number; duplicados: number };
  importarSequenciaisEmLote: (
    novos: RegistroSequencial[],
    modoDuplicado?: 'ignorar' | 'substituir'
  ) => { importados: number; duplicados: number };
  importarCredenciaisEmLote: (
    novas: CredencialAcesso[],
    modoDuplicado?: 'ignorar' | 'substituir'
  ) => { importados: number; duplicados: number };
  importarPrazosSLAEmLote: (
    novos: PrazoSLARegistro[],
    modoDuplicado?: 'ignorar' | 'substituir'
  ) => { importados: number; duplicados: number };
  exportarProcessosCSV: () => void;
  exportarContratosCSV: () => void;
  exportarSequenciaisCSV: () => void;
  exportarBackupJSON: () => void;
  importarBackupJSON: (jsonStr: string) => boolean;
  restaurarDadosIniciais: () => void;

  // Notificações Toast
  toasts: ToastNotification[];
  mostrarToast: (mensagem: string, tipo?: 'sucesso' | 'info' | 'alerta' | 'erro') => void;
  removerToast: (id: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const STORAGE_KEYS = {
  PROCESSOS: 'sigcop_processos_v1',
  CONTRATOS: 'sigcop_contratos_v1',
  SEQUENCIAIS: 'sigcop_sequenciais_v1',
  CREDENCIAS: 'sigcop_credenciais_v1',
  PRAZOS_SLA: 'sigcop_prazos_sla_v1',
  MODALIDADES: 'sigcop_modalidades_v1',
  FORNECEDORES: 'sigcop_fornecedores_v1',
  FISCAIS: 'sigcop_fiscais_v1',
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [processos, setProcessos] = useState<ProcessoDemanda[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.PROCESSOS);
      return saved ? JSON.parse(saved) : SEED_PROCESSOS;
    } catch {
      return SEED_PROCESSOS;
    }
  });

  const [contratos, setContratos] = useState<Contrato[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CONTRATOS);
      const list: Contrato[] = saved ? JSON.parse(saved) : SEED_CONTRATOS;
      return list.map((c) => {
        if (
          (c.fornecedor?.toUpperCase().includes('OTIS') || c.numeroPasta?.includes('92')) &&
          c.valorAnual < 100
        ) {
          return { ...c, valorAnual: 3972.0, valorMensal: 331.0 };
        }
        return c;
      });
    } catch {
      return SEED_CONTRATOS;
    }
  });

  const [sequenciais, setSequenciais] = useState<RegistroSequencial[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SEQUENCIAIS);
      return saved ? JSON.parse(saved) : SEED_SEQUENCIAIS;
    } catch {
      return SEED_SEQUENCIAIS;
    }
  });

  const [credenciais, setCredenciais] = useState<CredencialAcesso[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CREDENCIAS);
      return saved ? JSON.parse(saved) : SEED_CREDENCIAS;
    } catch {
      return SEED_CREDENCIAS;
    }
  });

  const [prazosSLA, setPrazosSLA] = useState<PrazoSLARegistro[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.PRAZOS_SLA);
      return saved ? JSON.parse(saved) : SEED_PRAZOS_SLA;
    } catch {
      return SEED_PRAZOS_SLA;
    }
  });

  const [modalidades, setModalidades] = useState<ModalidadeCadastro[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.MODALIDADES);
      return saved ? JSON.parse(saved) : SEED_MODALIDADES;
    } catch {
      return SEED_MODALIDADES;
    }
  });

  const [fornecedores, setFornecedores] = useState<FornecedorCadastro[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.FORNECEDORES);
      return saved ? JSON.parse(saved) : SEED_FORNECEDORES;
    } catch {
      return SEED_FORNECEDORES;
    }
  });

  const [fiscais, setFiscais] = useState<FiscalCadastro[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.FISCAIS);
      return saved ? JSON.parse(saved) : SEED_FISCAIS;
    } catch {
      return SEED_FISCAIS;
    }
  });

  const [toasts, setToasts] = useState<ToastNotification[]>([]);

  // Persistência automática
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PROCESSOS, JSON.stringify(processos));
    } catch (e) {
      console.error(e);
    }
  }, [processos]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CONTRATOS, JSON.stringify(contratos));
    } catch (e) {
      console.error(e);
    }
  }, [contratos]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SEQUENCIAIS, JSON.stringify(sequenciais));
    } catch (e) {
      console.error(e);
    }
  }, [sequenciais]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CREDENCIAS, JSON.stringify(credenciais));
    } catch (e) {
      console.error(e);
    }
  }, [credenciais]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PRAZOS_SLA, JSON.stringify(prazosSLA));
    } catch (e) {
      console.error(e);
    }
  }, [prazosSLA]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.MODALIDADES, JSON.stringify(modalidades));
    } catch (e) {
      console.error(e);
    }
  }, [modalidades]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.FORNECEDORES, JSON.stringify(fornecedores));
    } catch (e) {
      console.error(e);
    }
  }, [fornecedores]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.FISCAIS, JSON.stringify(fiscais));
    } catch (e) {
      console.error(e);
    }
  }, [fiscais]);

  const mostrarToast = (mensagem: string, tipo: 'sucesso' | 'info' | 'alerta' | 'erro' = 'sucesso') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, tipo, mensagem }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const removerToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // --- CRUD Modalidades ---
  const adicionarModalidade = (dados: Omit<ModalidadeCadastro, 'id'>) => {
    const nova: ModalidadeCadastro = {
      ...dados,
      id: `mod-${Date.now()}`,
    };
    setModalidades((prev) => [...prev, nova]);
    mostrarToast(`Modalidade "${nova.nome}" cadastrada com sucesso!`);
  };

  const atualizarModalidade = (id: string, dados: Partial<ModalidadeCadastro>) => {
    const antiga = modalidades.find((m) => m.id === id);
    setModalidades((prev) => prev.map((m) => (m.id === id ? { ...m, ...dados } : m)));
    if (antiga && dados.nome && dados.nome !== antiga.nome) {
      setProcessos((prev) =>
        prev.map((p) => (p.modalidade === antiga.nome ? { ...p, modalidade: dados.nome! } : p))
      );
      setContratos((prev) =>
        prev.map((c) => (c.tipoContratacao === antiga.nome ? { ...c, tipoContratacao: dados.nome! } : c))
      );
    }
    mostrarToast('Modalidade atualizada com sucesso!');
  };

  const removerModalidade = (id: string) => {
    setModalidades((prev) => prev.filter((m) => m.id !== id));
    mostrarToast('Modalidade excluída com sucesso.', 'info');
  };

  // --- CRUD Fornecedores ---
  const adicionarFornecedor = (dados: Omit<FornecedorCadastro, 'id'>) => {
    const novo: FornecedorCadastro = {
      ...dados,
      id: `forn-${Date.now()}`,
    };
    setFornecedores((prev) => [novo, ...prev]);
    mostrarToast(`Fornecedor "${novo.razaoSocial}" cadastrado com sucesso!`);
  };

  const atualizarFornecedor = (id: string, dados: Partial<FornecedorCadastro>) => {
    const antigo = fornecedores.find((f) => f.id === id);
    setFornecedores((prev) => prev.map((f) => (f.id === id ? { ...f, ...dados } : f)));
    if (antigo) {
      setContratos((prev) =>
        prev.map((c) => {
          if (c.fornecedor === antigo.razaoSocial || c.cnpjFornecedor === antigo.cnpj) {
            return {
              ...c,
              fornecedor: dados.razaoSocial ?? c.fornecedor,
              cnpjFornecedor: dados.cnpj ?? c.cnpjFornecedor,
            };
          }
          return c;
        })
      );
    }
    mostrarToast('Fornecedor atualizado com sucesso!');
  };

  const removerFornecedor = (id: string) => {
    setFornecedores((prev) => prev.filter((f) => f.id !== id));
    mostrarToast('Fornecedor excluído com sucesso.', 'info');
  };

  // --- CRUD Fiscais Designados ---
  const adicionarFiscal = (dados: Omit<FiscalCadastro, 'id'>) => {
    const novo: FiscalCadastro = {
      ...dados,
      id: `fisc-${Date.now()}`,
    };
    setFiscais((prev) => [novo, ...prev]);
    mostrarToast(`Fiscal "${novo.nome}" cadastrado com sucesso!`);
  };

  const atualizarFiscal = (id: string, dados: Partial<FiscalCadastro>) => {
    const antigo = fiscais.find((f) => f.id === id);
    setFiscais((prev) => prev.map((f) => (f.id === id ? { ...f, ...dados } : f)));
    if (antigo && dados.nome && dados.nome !== antigo.nome) {
      setContratos((prev) =>
        prev.map((c) => {
          const novoTitular = c.fiscalContrato === antigo.nome ? dados.nome! : c.fiscalContrato;
          const novoSub = c.fiscalSubstituto === antigo.nome ? dados.nome! : c.fiscalSubstituto;
          return { ...c, fiscalContrato: novoTitular, fiscalSubstituto: novoSub };
        })
      );
      setProcessos((prev) =>
        prev.map((p) => (p.responsavel === antigo.nome ? { ...p, responsavel: dados.nome! } : p))
      );
    }
    mostrarToast('Fiscal Designado atualizado com sucesso!');
  };

  const removerFiscal = (id: string) => {
    setFiscais((prev) => prev.filter((f) => f.id !== id));
    mostrarToast('Fiscal excluído com sucesso.', 'info');
  };

  // --- Processos ---
  const adicionarProcesso = (dados: Omit<ProcessoDemanda, 'id' | 'historico'>) => {
    const hoje = new Date().toISOString().split('T')[0];
    const novo: ProcessoDemanda = {
      ...dados,
      id: `proc-${Date.now()}`,
      historico: [
        {
          id: `h-${Date.now()}`,
          data: hoje,
          etapa: dados.etapaAtual,
          usuario: dados.responsavel,
          observacao: 'Abertura do registro de demanda no sistema.',
        },
      ],
    };
    setProcessos((prev) => [novo, ...prev]);
    mostrarToast(`Processo ${novo.numeroProcesso} cadastrado com sucesso!`);
  };

  const atualizarProcesso = (id: string, dados: Partial<ProcessoDemanda>) => {
    setProcessos((prev) =>
      prev.map((p) => {
        if (p.id === id) {
          return { ...p, ...dados };
        }
        return p;
      })
    );
    mostrarToast('Processo atualizado com sucesso!');
  };

  const removerProcesso = (id: string) => {
    setProcessos((prev) => prev.filter((p) => p.id !== id));
    mostrarToast('Processo removido com sucesso.', 'info');
  };

  const avancarEtapaProcesso = (
    id: string,
    novaEtapa: EtapaProcesso,
    usuario: string,
    observacao: string
  ) => {
    const hoje = new Date().toISOString().split('T')[0];
    setProcessos((prev) =>
      prev.map((p) => {
        if (p.id === id) {
          const novoHistorico = [
            ...p.historico,
            {
              id: `h-${Date.now()}`,
              data: hoje,
              etapa: novaEtapa,
              usuario: usuario || 'Gestor do Processo',
              observacao: observacao || `Etapa alterada para ${novaEtapa}.`,
            },
          ];
          const isConcluido = novaEtapa === 'Concluído';
          return {
            ...p,
            etapaAtual: novaEtapa,
            dataRealConclusao: isConcluido && !p.dataRealConclusao ? hoje : p.dataRealConclusao,
            historico: novoHistorico,
          };
        }
        return p;
      })
    );
    mostrarToast(`Etapa avançada para "${novaEtapa}".`);
  };

  // --- Contratos ---
  const adicionarContrato = (dados: Omit<Contrato, 'id' | 'aditivos'>) => {
    const novo: Contrato = {
      ...dados,
      id: `cont-${Date.now()}`,
      aditivos: [],
    };
    setContratos((prev) => [novo, ...prev]);

    // Sincroniza fornecedor caso não esteja cadastrado ainda
    if (dados.fornecedor && dados.cnpjFornecedor) {
      setFornecedores((prev) => {
        const existe = prev.some(
          (f) =>
            f.razaoSocial.trim().toLowerCase() === dados.fornecedor.trim().toLowerCase() ||
            f.cnpj.replace(/\D/g, '') === dados.cnpjFornecedor.replace(/\D/g, '')
        );
        if (!existe) {
          return [
            {
              id: `forn-${Date.now()}`,
              razaoSocial: dados.fornecedor.trim(),
              cnpj: dados.cnpjFornecedor.trim(),
            },
            ...prev,
          ];
        }
        return prev;
      });
    }

    // Sincroniza fiscal caso não esteja cadastrado ainda
    if (dados.fiscalContrato) {
      setFiscais((prev) => {
        const existe = prev.some(
          (f) => f.nome.trim().toLowerCase() === dados.fiscalContrato.trim().toLowerCase()
        );
        if (!existe) {
          return [
            {
              id: `fisc-${Date.now()}`,
              nome: dados.fiscalContrato.trim(),
              ativo: true,
            },
            ...prev,
          ];
        }
        return prev;
      });
    }

    mostrarToast(`Contrato nº ${novo.numeroContrato} cadastrado com sucesso!`);
  };

  const atualizarContrato = (id: string, dados: Partial<Contrato>) => {
    setContratos((prev) =>
      prev.map((c) => {
        if (c.id === id) {
          return { ...c, ...dados };
        }
        return c;
      })
    );
    mostrarToast('Contrato atualizado com sucesso!');
  };

  const removerContrato = (id: string) => {
    setContratos((prev) => prev.filter((c) => c.id !== id));
    mostrarToast('Contrato removido com sucesso.', 'info');
  };

  const adicionarAditivoContrato = (
    contratoId: string,
    aditivo: {
      tipo: 'Prorrogação de Vigência' | 'Acréscimo de Valor' | 'Supressão' | 'Reajuste / Repactuação' | 'Outros';
      novoFimVigencia?: string;
      valorAditivo?: number;
      justificativa: string;
    }
  ) => {
    const hoje = new Date().toISOString().split('T')[0];
    setContratos((prev) =>
      prev.map((c) => {
        if (c.id === contratoId) {
          const numAditivo = (c.aditivos?.length || 0) + 1;
          const novoAditivo = {
            id: `ad-${Date.now()}`,
            numero: numAditivo,
            tipo: aditivo.tipo,
            novoFimVigencia: aditivo.novoFimVigencia,
            valorAditivo: aditivo.valorAditivo,
            dataAssinatura: hoje,
            justificativa: aditivo.justificativa,
          };
          return {
            ...c,
            fimVigencia: aditivo.novoFimVigencia || c.fimVigencia,
            valorAnual: aditivo.valorAditivo ? c.valorAnual + aditivo.valorAditivo : c.valorAnual,
            aditivos: [...(c.aditivos || []), novoAditivo],
          };
        }
        return c;
      })
    );
    mostrarToast('Termo aditivo formalizado com sucesso!');
  };

  // --- Gerador Sequencial (OC, OF, PA) ---
  const gerarProximoSequencial = (dados: {
    tipo: TipoSequencial;
    ano?: number;
    processoOrigem?: string;
    contratoOrigem?: string;
    fornecedor?: string;
    destinatario?: string;
    objeto: string;
    valorTotal?: number;
    geradoPor: string;
    observacoes?: string;
  }): RegistroSequencial => {
    const anoAtual = dados.ano || new Date().getFullYear();
    const filtradosMesmoAnoTipo = sequenciais.filter(
      (s) => s.tipo === dados.tipo && s.ano === anoAtual
    );

    const maiorSequencial = filtradosMesmoAnoTipo.reduce(
      (max, cur) => (cur.numeroSequencial > max ? cur.numeroSequencial : max),
      0
    );
    const proximoNumero = maiorSequencial + 1;
    const numeroFormatado = String(proximoNumero).padStart(4, '0');
    const codigoFormatado = `${dados.tipo} ${numeroFormatado}/${anoAtual}`;

    const agora = new Date();
    const dataHoraStr = agora.toISOString().replace('T', ' ').substring(0, 16);

    const novoRegistro: RegistroSequencial = {
      id: `seq-${Date.now()}`,
      tipo: dados.tipo,
      numeroSequencial: proximoNumero,
      ano: anoAtual,
      codigoFormatado,
      processoOrigem: dados.processoOrigem,
      contratoOrigem: dados.contratoOrigem,
      fornecedor: dados.fornecedor,
      destinatario: dados.destinatario,
      objeto: dados.objeto,
      valorTotal: dados.valorTotal,
      dataGeracao: dataHoraStr,
      geradoPor: dados.geradoPor || 'Setor de Compras',
      observacoes: dados.observacoes,
    };

    setSequenciais((prev) => [novoRegistro, ...prev]);
    mostrarToast(`Sequencial oficial ${codigoFormatado} gerado com sucesso!`);
    return novoRegistro;
  };

  const removerSequencial = (id: string) => {
    setSequenciais((prev) => prev.filter((s) => s.id !== id));
    mostrarToast('Numeração sequencial excluída do histórico.', 'info');
  };

  // --- Credenciais ---
  const adicionarCredencial = (dados: Omit<CredencialAcesso, 'id' | 'atualizadoEm'>) => {
    const hoje = new Date().toISOString().split('T')[0];
    const nova: CredencialAcesso = {
      ...dados,
      id: `cred-${Date.now()}`,
      atualizadoEm: hoje,
    };
    setCredenciais((prev) => [nova, ...prev]);
    mostrarToast(`Acesso ao sistema "${nova.sistema}" salvo no cofre.`);
  };

  const atualizarCredencial = (id: string, dados: Partial<CredencialAcesso>) => {
    const hoje = new Date().toISOString().split('T')[0];
    setCredenciais((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...dados, atualizadoEm: hoje } : c))
    );
    mostrarToast('Credencial atualizada com sucesso.');
  };

  const removerCredencial = (id: string) => {
    setCredenciais((prev) => prev.filter((c) => c.id !== id));
    mostrarToast('Credencial removida com segurança.', 'info');
  };

  // --- Utilitários de Planilha (Exportação CSV) ---
  const baixarArquivo = (conteudo: string, nomeArquivo: string, tipo: string) => {
    const blob = new Blob([conteudo], { type: tipo });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = nomeArquivo;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportarProcessosCSV = () => {
    const cabecalho = [
      'ID',
      'Número do Processo',
      'Exercício',
      'Modalidade',
      'Objeto Resumido',
      'Responsável/Fiscal',
      'Departamento',
      'Data Recebimento',
      'Data Prevista Conclusão',
      'Data Prevista Assinatura',
      'Data Real Conclusão',
      'Etapa Atual',
      'Observações',
    ];

    const linhas = processos.map((p) => [
      p.id,
      `"${p.numeroProcesso.replace(/"/g, '""')}"`,
      p.exercicio,
      `"${p.modalidade}"`,
      `"${p.objetoResumido.replace(/"/g, '""')}"`,
      `"${p.responsavel.replace(/"/g, '""')}"`,
      `"${(p.departamento || '').replace(/"/g, '""')}"`,
      p.dataRecebimento,
      p.dataPrevistaConclusao,
      p.dataPrevistaAssinatura || '',
      p.dataRealConclusao || '',
      `"${p.etapaAtual}"`,
      `"${(p.observacoes || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = '\uFEFF' + [cabecalho.join(';'), ...linhas.map((l) => l.join(';'))].join('\r\n');
    baixarArquivo(csvContent, `SIGCOP_Processos_${new Date().toISOString().split('T')[0]}.csv`, 'text/csv;charset=utf-8;');
    mostrarToast('Planilha de processos exportada com sucesso!');
  };

  const exportarContratosCSV = () => {
    const cabecalho = [
      'Status',
      'Número da Pasta',
      'Número do Contrato/Ano',
      'Processo Origem',
      'Tipo de Contratação',
      'Objeto',
      'Fornecedor / Razão Social',
      'CNPJ',
      'Início da Vigência',
      'Fim da Vigência',
      'Duração (Meses)',
      'Valor Mensal (R$)',
      'Valor Anual (R$)',
      'Fiscal do Contrato',
      'Observações',
    ];

    const linhas = contratos.map((c) => [
      c.status,
      `"${c.numeroPasta}"`,
      `"${c.numeroContrato}"`,
      `"${c.processoOrigem}"`,
      `"${c.tipoContratacao}"`,
      `"${c.objeto.replace(/"/g, '""')}"`,
      `"${c.fornecedor.replace(/"/g, '""')}"`,
      `"${c.cnpjFornecedor}"`,
      c.inicioVigencia,
      c.fimVigencia,
      c.duracaoMeses,
      c.valorMensal.toFixed(2).replace('.', ','),
      c.valorAnual.toFixed(2).replace('.', ','),
      `"${c.fiscalContrato.replace(/"/g, '""')}"`,
      `"${(c.observacoes || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = '\uFEFF' + [cabecalho.join(';'), ...linhas.map((l) => l.join(';'))].join('\r\n');
    baixarArquivo(csvContent, `SIGCOP_Contratos_${new Date().toISOString().split('T')[0]}.csv`, 'text/csv;charset=utf-8;');
    mostrarToast('Planilha de contratos exportada com sucesso!');
  };

  const exportarSequenciaisCSV = () => {
    const cabecalho = [
      'Tipo',
      'Código Formatado',
      'Sequencial',
      'Ano',
      'Processo Origem',
      'Contrato Origem',
      'Fornecedor',
      'Destinatário',
      'Objeto',
      'Valor Total',
      'Data de Geração',
      'Gerado Por',
      'Observações',
    ];

    const linhas = sequenciais.map((s) => [
      s.tipo,
      `"${s.codigoFormatado}"`,
      s.numeroSequencial,
      s.ano,
      `"${(s.processoOrigem || '').replace(/"/g, '""')}"`,
      `"${(s.contratoOrigem || '').replace(/"/g, '""')}"`,
      `"${(s.fornecedor || '').replace(/"/g, '""')}"`,
      `"${(s.destinatario || '').replace(/"/g, '""')}"`,
      `"${s.objeto.replace(/"/g, '""')}"`,
      s.valorTotal ? s.valorTotal.toFixed(2).replace('.', ',') : '',
      `"${s.dataGeracao}"`,
      `"${s.geradoPor.replace(/"/g, '""')}"`,
      `"${(s.observacoes || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = '\uFEFF' + [cabecalho.join(';'), ...linhas.map((l) => l.join(';'))].join('\r\n');
    baixarArquivo(csvContent, `SIGCOP_Ordens_Sequenciais_${new Date().toISOString().split('T')[0]}.csv`, 'text/csv;charset=utf-8;');
    mostrarToast('Planilha de ordens sequenciais exportada!');
  };

  const exportarBackupJSON = () => {
    const backup = {
      sigcopVersion: '1.1.0',
      exportadoEm: new Date().toISOString(),
      processos,
      contratos,
      sequenciais,
      credenciais,
      modalidades,
      fornecedores,
      fiscais,
    };
    const jsonStr = JSON.stringify(backup, null, 2);
    baixarArquivo(jsonStr, `SIGCOP_Backup_Completo_${new Date().toISOString().split('T')[0]}.json`, 'application/json');
    mostrarToast('Arquivo de backup JSON gerado com sucesso!');
  };

  const importarBackupJSON = (jsonStr: string): boolean => {
    try {
      const data = JSON.parse(jsonStr);
      if (Array.isArray(data.processos)) setProcessos(data.processos);
      if (Array.isArray(data.contratos)) setContratos(data.contratos);
      if (Array.isArray(data.sequenciais)) setSequenciais(data.sequenciais);
      if (Array.isArray(data.credenciais)) setCredenciais(data.credenciais);
      if (Array.isArray(data.modalidades)) setModalidades(data.modalidades);
      if (Array.isArray(data.fornecedores)) setFornecedores(data.fornecedores);
      if (Array.isArray(data.fiscais)) setFiscais(data.fiscais);
      mostrarToast('Dados importados e sincronizados com sucesso!');
      return true;
    } catch (err) {
      console.error(err);
      mostrarToast('Erro ao importar arquivo JSON: formato inválido.', 'erro');
      return false;
    }
  };

  // --- Limpeza de Dados Fictícios / Reset Controlado ---
  const limparDadosFicticios = (opcoes?: {
    processos?: boolean;
    contratos?: boolean;
    sequenciais?: boolean;
    credenciais?: boolean;
    prazosSLA?: boolean;
    cadastros?: boolean;
  }) => {
    const opts = {
      processos: opcoes?.processos ?? true,
      contratos: opcoes?.contratos ?? true,
      sequenciais: opcoes?.sequenciais ?? true,
      credenciais: opcoes?.credenciais ?? false,
      prazosSLA: opcoes?.prazosSLA ?? true,
      cadastros: opcoes?.cadastros ?? false,
    };

    if (opts.processos) setProcessos([]);
    if (opts.contratos) setContratos([]);
    if (opts.sequenciais) setSequenciais([]);
    if (opts.credenciais) setCredenciais([]);
    if (opts.prazosSLA) setPrazosSLA([]);
    if (opts.cadastros) {
      setFornecedores([]);
      setFiscais([]);
    }

    mostrarToast('Tabelas de dados limpas com sucesso. Pronto para carga real.', 'info');
  };

  // --- Carga em Lote de Processos com Prevenção de Duplicidade ---
  const importarProcessosEmLote = (
    novos: ProcessoDemanda[],
    modoDuplicado: 'ignorar' | 'substituir' = 'substituir'
  ): { importados: number; duplicados: number } => {
    let importados = 0;
    let duplicados = 0;

    setProcessos((prev) => {
      const mapa = new Map<string, ProcessoDemanda>();
      prev.forEach((p) => {
        const chave = p.numeroProcesso.trim().toLowerCase();
        mapa.set(chave, p);
      });

      novos.forEach((novo) => {
        const chave = novo.numeroProcesso.trim().toLowerCase();
        if (mapa.has(chave)) {
          duplicados++;
          if (modoDuplicado === 'substituir') {
            const existente = mapa.get(chave)!;
            mapa.set(chave, {
              ...novo,
              id: existente.id,
              historico: [...(existente.historico || []), ...(novo.historico || [])],
            });
            importados++;
          }
        } else {
          mapa.set(chave, novo);
          importados++;
        }
      });

      return Array.from(mapa.values());
    });

    mostrarToast(
      `${importados} processo(s) processado(s) com sucesso (${duplicados} duplicidade(s) tratada(s)).`,
      'sucesso'
    );
    return { importados, duplicados };
  };

  // --- Carga em Lote de Sequenciais (OC/OF/PA) ---
  const importarSequenciaisEmLote = (
    novos: RegistroSequencial[],
    modoDuplicado: 'ignorar' | 'substituir' = 'substituir'
  ): { importados: number; duplicados: number } => {
    let importados = 0;
    let duplicados = 0;

    setSequenciais((prev) => {
      const mapa = new Map<string, RegistroSequencial>();
      prev.forEach((s) => {
        mapa.set(s.codigoFormatado.trim().toUpperCase(), s);
      });

      novos.forEach((novo) => {
        const chave = novo.codigoFormatado.trim().toUpperCase();
        if (mapa.has(chave)) {
          duplicados++;
          if (modoDuplicado === 'substituir') {
            const existente = mapa.get(chave)!;
            mapa.set(chave, { ...novo, id: existente.id });
            importados++;
          }
        } else {
          mapa.set(chave, novo);
          importados++;
        }
      });

      return Array.from(mapa.values());
    });

    mostrarToast(
      `${importados} ordem(ns) sequencial(is) adicionada(s) ao gerador (${duplicados} duplicidade(s) tratada(s)).`,
      'sucesso'
    );
    return { importados, duplicados };
  };

  // --- Carga em Lote de Prazos & SLA ---
  const importarPrazosSLAEmLote = (
    novos: PrazoSLARegistro[],
    modoDuplicado: 'ignorar' | 'substituir' = 'substituir'
  ): { importados: number; duplicados: number } => {
    let importados = 0;
    let duplicados = 0;

    setPrazosSLA((prev) => {
      const mapa = new Map<string, PrazoSLARegistro>();
      prev.forEach((p) => {
        mapa.set(p.numeroProcesso.trim().toLowerCase(), p);
      });

      novos.forEach((novo) => {
        const chave = novo.numeroProcesso.trim().toLowerCase();
        if (mapa.has(chave)) {
          duplicados++;
          if (modoDuplicado === 'substituir') {
            const existente = mapa.get(chave)!;
            mapa.set(chave, { ...novo, id: existente.id });
            importados++;
          }
        } else {
          mapa.set(chave, novo);
          importados++;
        }
      });

      return Array.from(mapa.values());
    });

    setProcessos((prev) =>
      prev.map((proc) => {
        const match = novos.find(
          (n) => n.numeroProcesso.trim().toLowerCase() === proc.numeroProcesso.trim().toLowerCase()
        );
        if (match) {
          return {
            ...proc,
            dataRecebimento: match.dataRecebimento || proc.dataRecebimento,
            dataPrevistaConclusao: match.dataPrevistaConclusao || proc.dataPrevistaConclusao,
            dataRealConclusao: match.dataRealConclusao || proc.dataRealConclusao,
          };
        }
        return proc;
      })
    );

    mostrarToast(
      `${importados} registro(s) de SLA importado(s) com sucesso (${duplicados} duplicidade(s) tratada(s)).`,
      'sucesso'
    );
    return { importados, duplicados };
  };

  // --- Carga em Lote de Contratos com Prevenção de Duplicidade ---
  const importarContratosEmLote = (
    novos: Contrato[],
    modoDuplicado: 'ignorar' | 'substituir' = 'substituir'
  ): { importados: number; duplicados: number } => {
    let importados = 0;
    let duplicados = 0;

    setContratos((prev) => {
      const mapa = new Map<string, Contrato>();
      prev.forEach((c) => {
        const chave = `${c.numeroContrato.trim().toLowerCase()}_${c.ano}`;
        mapa.set(chave, c);
      });

      novos.forEach((novo) => {
        const chave = `${novo.numeroContrato.trim().toLowerCase()}_${novo.ano}`;
        if (mapa.has(chave)) {
          duplicados++;
          if (modoDuplicado === 'substituir') {
            const existente = mapa.get(chave)!;
            mapa.set(chave, {
              ...novo,
              id: existente.id,
              aditivos: [...(existente.aditivos || []), ...(novo.aditivos || [])],
            });
            importados++;
          }
        } else {
          mapa.set(chave, novo);
          importados++;
        }
      });

      return Array.from(mapa.values());
    });

    // Sincroniza automaticamente Fornecedores e Fiscais importados
    setFornecedores((prev) => {
      const lista = [...prev];
      novos.forEach((c) => {
        if (c.fornecedor && c.fornecedor !== 'Não informado') {
          const existe = lista.some(
            (f) => f.razaoSocial.trim().toLowerCase() === c.fornecedor.trim().toLowerCase()
          );
          if (!existe) {
            lista.push({
              id: `forn-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
              razaoSocial: c.fornecedor.trim(),
              cnpj: c.cnpjFornecedor || '00.000.000/0000-00',
            });
          }
        }
      });
      return lista;
    });

    setFiscais((prev) => {
      const lista = [...prev];
      novos.forEach((c) => {
        if (c.fiscalContrato && c.fiscalContrato !== 'A designar') {
          const existe = lista.some(
            (f) => f.nome.trim().toLowerCase() === c.fiscalContrato.trim().toLowerCase()
          );
          if (!existe) {
            lista.push({
              id: `fisc-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
              nome: c.fiscalContrato.trim(),
              ativo: true,
            });
          }
        }
      });
      return lista;
    });

    mostrarToast(
      `${importados} contrato(s) carregado(s) com sucesso (${duplicados} duplicidade(s) tratada(s)).`,
      'sucesso'
    );
    return { importados, duplicados };
  };

  // --- Carga em Lote de Credenciais com Prevenção de Duplicidade ---
  const importarCredenciaisEmLote = (
    novas: CredencialAcesso[],
    modoDuplicado: 'ignorar' | 'substituir' = 'substituir'
  ): { importados: number; duplicados: number } => {
    let importados = 0;
    let duplicados = 0;

    setCredenciais((prev) => {
      const mapa = new Map<string, CredencialAcesso>();
      prev.forEach((c) => {
        const chave = `${c.sistema.trim().toLowerCase()}_${c.login.trim().toLowerCase()}`;
        mapa.set(chave, c);
      });

      novas.forEach((nova) => {
        const chave = `${nova.sistema.trim().toLowerCase()}_${nova.login.trim().toLowerCase()}`;
        if (mapa.has(chave)) {
          duplicados++;
          if (modoDuplicado === 'substituir') {
            const existente = mapa.get(chave)!;
            mapa.set(chave, { ...nova, id: existente.id });
            importados++;
          }
        } else {
          mapa.set(chave, nova);
          importados++;
        }
      });

      return Array.from(mapa.values());
    });

    mostrarToast(`${importados} credencial(is) adicionada(s) ao cofre.`, 'sucesso');
    return { importados, duplicados };
  };

  const restaurarDadosIniciais = () => {
    setProcessos(SEED_PROCESSOS);
    setContratos(SEED_CONTRATOS);
    setSequenciais(SEED_SEQUENCIAIS);
    setCredenciais(SEED_CREDENCIAS);
    setPrazosSLA(SEED_PRAZOS_SLA);
    setModalidades(SEED_MODALIDADES);
    setFornecedores(SEED_FORNECEDORES);
    setFiscais(SEED_FISCAIS);
    mostrarToast('Base de dados restaurada com os registros demonstrativos oficiais.', 'info');
  };

  return (
    <AppContext.Provider
      value={{
        processos,
        contratos,
        sequenciais,
        credenciais,
        prazosSLA,
        modalidades,
        fornecedores,
        fiscais,
        adicionarModalidade,
        atualizarModalidade,
        removerModalidade,
        adicionarFornecedor,
        atualizarFornecedor,
        removerFornecedor,
        adicionarFiscal,
        atualizarFiscal,
        removerFiscal,
        adicionarProcesso,
        atualizarProcesso,
        removerProcesso,
        avancarEtapaProcesso,
        adicionarContrato,
        atualizarContrato,
        removerContrato,
        adicionarAditivoContrato,
        gerarProximoSequencial,
        removerSequencial,
        adicionarCredencial,
        atualizarCredencial,
        removerCredencial,
        limparDadosFicticios,
        importarProcessosEmLote,
        importarContratosEmLote,
        importarSequenciaisEmLote,
        importarCredenciaisEmLote,
        importarPrazosSLAEmLote,
        exportarProcessosCSV,
        exportarContratosCSV,
        exportarSequenciaisCSV,
        exportarBackupJSON,
        importarBackupJSON,
        restaurarDadosIniciais,
        toasts,
        mostrarToast,
        removerToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp deve ser utilizado dentro de um AppProvider');
  }
  return context;
};
