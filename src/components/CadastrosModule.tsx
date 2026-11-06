import React, { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Copy,
  Database,
  Edit,
  Eye,
  FileText,
  Layers,
  Plus,
  Scale,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
  Briefcase,
  Mail,
  Phone,
  ShieldAlert,
  Tag,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  FiscalCadastro,
  FornecedorCadastro,
  ModalidadeCadastro,
} from '../types';
import { formatarMoeda } from '../utils/dateUtils';

type SubAbaCadastro = 'modalidades' | 'fornecedores' | 'fiscais';

/**
 * Formata automaticamente o CNPJ no padrão 00.000.000/0000-00
 */
export function formatarMascaraCNPJ(valor: string): string {
  const digitos = valor.replace(/\D/g, '').slice(0, 14);
  if (digitos.length <= 2) return digitos;
  if (digitos.length <= 5) return `${digitos.slice(0, 2)}.${digitos.slice(2)}`;
  if (digitos.length <= 8)
    return `${digitos.slice(0, 2)}.${digitos.slice(2, 5)}.${digitos.slice(5)}`;
  if (digitos.length <= 12)
    return `${digitos.slice(0, 2)}.${digitos.slice(2, 5)}.${digitos.slice(5, 8)}/${digitos.slice(8)}`;
  return `${digitos.slice(0, 2)}.${digitos.slice(2, 5)}.${digitos.slice(5, 8)}/${digitos.slice(8, 12)}-${digitos.slice(12, 14)}`;
}

export const CadastrosModule: React.FC = () => {
  const {
    modalidades,
    fornecedores,
    fiscais,
    processos,
    contratos,
    adicionarModalidade,
    atualizarModalidade,
    removerModalidade,
    adicionarFornecedor,
    atualizarFornecedor,
    removerFornecedor,
    adicionarFiscal,
    atualizarFiscal,
    removerFiscal,
    mostrarToast,
  } = useApp();

  const [subAba, setSubAba] = useState<SubAbaCadastro>('fornecedores');
  const [busca, setBusca] = useState('');

  // --- Estados de Modais: Modalidades ---
  const [modalModalidadeAberto, setModalModalidadeAberto] = useState(false);
  const [modalidadeEdicao, setModalidadeEdicao] = useState<ModalidadeCadastro | null>(null);
  const [modalidadeDetalhe, setModalidadeDetalhe] = useState<ModalidadeCadastro | null>(null);
  const [modalidadeExclusao, setModalidadeExclusao] = useState<ModalidadeCadastro | null>(null);
  const [formModalidade, setFormModalidade] = useState({
    nome: '',
    fundamentoLegal: '',
    descricao: '',
    ativo: true,
  });

  // --- Estados de Modais: Fornecedores (Estritamente 2 campos: Razão Social e CNPJ) ---
  const [modalFornecedorAberto, setModalFornecedorAberto] = useState(false);
  const [fornecedorEdicao, setFornecedorEdicao] = useState<FornecedorCadastro | null>(null);
  const [fornecedorDetalhe, setFornecedorDetalhe] = useState<FornecedorCadastro | null>(null);
  const [fornecedorExclusao, setFornecedorExclusao] = useState<FornecedorCadastro | null>(null);
  const [formFornecedor, setFormFornecedor] = useState({
    razaoSocial: '',
    cnpj: '',
  });

  // --- Estados de Modais: Fiscais Designados ---
  const [modalFiscalAberto, setModalFiscalAberto] = useState(false);
  const [fiscalEdicao, setFiscalEdicao] = useState<FiscalCadastro | null>(null);
  const [fiscalDetalhe, setFiscalDetalhe] = useState<FiscalCadastro | null>(null);
  const [fiscalExclusao, setFiscalExclusao] = useState<FiscalCadastro | null>(null);
  const [formFiscal, setFormFiscal] = useState({
    nome: '',
    cargoMatricula: '',
    departamento: '',
    email: '',
    telefone: '',
    ativo: true,
  });

  const copiarTexto = (texto: string) => {
    try {
      navigator.clipboard.writeText(texto);
    } catch {
      const el = document.createElement('textarea');
      el.value = texto;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    mostrarToast(`Copiado: "${texto}"`, 'sucesso');
  };

  // --- Listas Filtradas ---
  const modalidadesFiltradas = useMemo(() => {
    const t = busca.trim().toLowerCase();
    if (!t) return modalidades;
    return modalidades.filter(
      (m) =>
        m.nome.toLowerCase().includes(t) ||
        (m.fundamentoLegal && m.fundamentoLegal.toLowerCase().includes(t)) ||
        (m.descricao && m.descricao.toLowerCase().includes(t))
    );
  }, [modalidades, busca]);

  const fornecedoresFiltrados = useMemo(() => {
    const t = busca.trim().toLowerCase();
    if (!t) return fornecedores;
    return fornecedores.filter(
      (f) =>
        f.razaoSocial.toLowerCase().includes(t) ||
        f.cnpj.toLowerCase().includes(t) ||
        f.cnpj.replace(/\D/g, '').includes(t.replace(/\D/g, ''))
    );
  }, [fornecedores, busca]);

  const fiscaisFiltrados = useMemo(() => {
    const t = busca.trim().toLowerCase();
    if (!t) return fiscais;
    return fiscais.filter(
      (f) =>
        f.nome.toLowerCase().includes(t) ||
        (f.cargoMatricula && f.cargoMatricula.toLowerCase().includes(t)) ||
        (f.departamento && f.departamento.toLowerCase().includes(t)) ||
        (f.email && f.email.toLowerCase().includes(t))
    );
  }, [fiscais, busca]);

  // --- Handlers Modalidade ---
  const abrirNovaModalidade = () => {
    setModalidadeEdicao(null);
    setFormModalidade({
      nome: '',
      fundamentoLegal: 'Lei nº 14.133/2021',
      descricao: '',
      ativo: true,
    });
    setModalModalidadeAberto(true);
  };

  const abrirEditarModalidade = (m: ModalidadeCadastro) => {
    setModalidadeEdicao(m);
    setFormModalidade({
      nome: m.nome,
      fundamentoLegal: m.fundamentoLegal || '',
      descricao: m.descricao || '',
      ativo: m.ativo,
    });
    setModalModalidadeAberto(true);
  };

  const salvarModalidade = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formModalidade.nome.trim()) {
      mostrarToast('Informe o nome da modalidade.', 'alerta');
      return;
    }
    if (modalidadeEdicao) {
      atualizarModalidade(modalidadeEdicao.id, {
        nome: formModalidade.nome.trim(),
        fundamentoLegal: formModalidade.fundamentoLegal.trim() || undefined,
        descricao: formModalidade.descricao.trim() || undefined,
        ativo: formModalidade.ativo,
      });
    } else {
      adicionarModalidade({
        nome: formModalidade.nome.trim(),
        fundamentoLegal: formModalidade.fundamentoLegal.trim() || undefined,
        descricao: formModalidade.descricao.trim() || undefined,
        ativo: formModalidade.ativo,
      });
    }
    setModalModalidadeAberto(false);
  };

  // --- Handlers Fornecedor (Estritamente 2 campos: Razão Social e CNPJ) ---
  const abrirNovoFornecedor = () => {
    setFornecedorEdicao(null);
    setFormFornecedor({
      razaoSocial: '',
      cnpj: '',
    });
    setModalFornecedorAberto(true);
  };

  const abrirEditarFornecedor = (f: FornecedorCadastro) => {
    setFornecedorEdicao(f);
    setFormFornecedor({
      razaoSocial: f.razaoSocial,
      cnpj: f.cnpj,
    });
    setModalFornecedorAberto(true);
  };

  const salvarFornecedor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formFornecedor.razaoSocial.trim() || !formFornecedor.cnpj.trim()) {
      mostrarToast('Preencha a Razão Social e o CNPJ do fornecedor.', 'alerta');
      return;
    }
    if (fornecedorEdicao) {
      atualizarFornecedor(fornecedorEdicao.id, {
        razaoSocial: formFornecedor.razaoSocial.trim(),
        cnpj: formFornecedor.cnpj.trim(),
      });
    } else {
      adicionarFornecedor({
        razaoSocial: formFornecedor.razaoSocial.trim(),
        cnpj: formFornecedor.cnpj.trim(),
      });
    }
    setModalFornecedorAberto(false);
  };

  // --- Handlers Fiscal Designado ---
  const abrirNovoFiscal = () => {
    setFiscalEdicao(null);
    setFormFiscal({
      nome: '',
      cargoMatricula: '',
      departamento: '',
      email: '',
      telefone: '',
      ativo: true,
    });
    setModalFiscalAberto(true);
  };

  const abrirEditarFiscal = (f: FiscalCadastro) => {
    setFiscalEdicao(f);
    setFormFiscal({
      nome: f.nome,
      cargoMatricula: f.cargoMatricula || '',
      departamento: f.departamento || '',
      email: f.email || '',
      telefone: f.telefone || '',
      ativo: f.ativo,
    });
    setModalFiscalAberto(true);
  };

  const salvarFiscal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formFiscal.nome.trim()) {
      mostrarToast('Informe o nome completo do Fiscal Designado.', 'alerta');
      return;
    }
    if (fiscalEdicao) {
      atualizarFiscal(fiscalEdicao.id, {
        nome: formFiscal.nome.trim(),
        cargoMatricula: formFiscal.cargoMatricula.trim() || undefined,
        departamento: formFiscal.departamento.trim() || undefined,
        email: formFiscal.email.trim() || undefined,
        telefone: formFiscal.telefone.trim() || undefined,
        ativo: formFiscal.ativo,
      });
    } else {
      adicionarFiscal({
        nome: formFiscal.nome.trim(),
        cargoMatricula: formFiscal.cargoMatricula.trim() || undefined,
        departamento: formFiscal.departamento.trim() || undefined,
        email: formFiscal.email.trim() || undefined,
        telefone: formFiscal.telefone.trim() || undefined,
        ativo: formFiscal.ativo,
      });
    }
    setModalFiscalAberto(false);
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho Institucional do Módulo de Cadastros */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
              <Database className="w-3.5 h-3.5 mr-1 text-emerald-700" />
              Gestão de Informações Cadastrais
            </span>
            <span className="text-xs text-slate-500 font-medium">Base Unificada de Processos & Contratos</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-1">
            Cadastros Base: Modalidades, Fornecedores e Fiscais
          </h1>
          <p className="text-xs text-slate-600 mt-1 max-w-2xl">
            Visualize, inclua, edite ou exclua as informações cadastrais utilizadas nos formulários de
            processos licitatórios, ordens sequenciais e instrumentos contratuais.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {subAba === 'modalidades' && (
            <button
              onClick={abrirNovaModalidade}
              className="flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold transition cursor-pointer shadow-md shadow-emerald-700/20 active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>Incluir Modalidade</span>
            </button>
          )}
          {subAba === 'fornecedores' && (
            <button
              onClick={abrirNovoFornecedor}
              className="flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold transition cursor-pointer shadow-md shadow-emerald-700/20 active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>Incluir Fornecedor</span>
            </button>
          )}
          {subAba === 'fiscais' && (
            <button
              onClick={abrirNovoFiscal}
              className="flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold transition cursor-pointer shadow-md shadow-emerald-700/20 active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>Incluir Fiscal Designado</span>
            </button>
          )}
        </div>
      </div>

      {/* Cards de Seleção Rápida (3 Categorias Cadastrais) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Card 1: Modalidades */}
        <div
          onClick={() => {
            setSubAba('modalidades');
            setBusca('');
          }}
          className={`p-5 rounded-2xl border transition cursor-pointer relative overflow-hidden group ${
            subAba === 'modalidades'
              ? 'bg-slate-900 text-white border-slate-900 shadow-md ring-2 ring-emerald-500'
              : 'bg-white hover:border-emerald-300 text-slate-900 border-slate-200/90 shadow-xs'
          }`}
        >
          <div className="flex items-start justify-between">
            <div>
              <p
                className={`text-[11px] font-extrabold uppercase tracking-wider ${
                  subAba === 'modalidades' ? 'text-emerald-400' : 'text-emerald-700'
                }`}
              >
                1. Modalidades Licitatórias
              </p>
              <h3 className="text-3xl font-black mt-1 tracking-tight">{modalidades.length}</h3>
              <p
                className={`text-xs font-medium mt-1.5 ${
                  subAba === 'modalidades' ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                {modalidades.filter((m) => m.ativo).length} modalidades ativas no sistema
              </p>
            </div>
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center transition group-hover:scale-105 ${
                subAba === 'modalidades'
                  ? 'bg-slate-800 text-emerald-400'
                  : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              <Scale className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Card 2: Fornecedores */}
        <div
          onClick={() => {
            setSubAba('fornecedores');
            setBusca('');
          }}
          className={`p-5 rounded-2xl border transition cursor-pointer relative overflow-hidden group ${
            subAba === 'fornecedores'
              ? 'bg-slate-900 text-white border-slate-900 shadow-md ring-2 ring-emerald-500'
              : 'bg-white hover:border-emerald-300 text-slate-900 border-slate-200/90 shadow-xs'
          }`}
        >
          <div className="flex items-start justify-between">
            <div>
              <p
                className={`text-[11px] font-extrabold uppercase tracking-wider ${
                  subAba === 'fornecedores' ? 'text-emerald-400' : 'text-blue-700'
                }`}
              >
                2. Fornecedores / Credores
              </p>
              <h3 className="text-3xl font-black mt-1 tracking-tight">{fornecedores.length}</h3>
              <p
                className={`text-xs font-medium mt-1.5 ${
                  subAba === 'fornecedores' ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                Cadastro simplificado (Razão Social e CNPJ)
              </p>
            </div>
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center transition group-hover:scale-105 ${
                subAba === 'fornecedores'
                  ? 'bg-slate-800 text-emerald-400'
                  : 'bg-blue-50 text-blue-700'
              }`}
            >
              <Building2 className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Card 3: Fiscais Designados */}
        <div
          onClick={() => {
            setSubAba('fiscais');
            setBusca('');
          }}
          className={`p-5 rounded-2xl border transition cursor-pointer relative overflow-hidden group ${
            subAba === 'fiscais'
              ? 'bg-slate-900 text-white border-slate-900 shadow-md ring-2 ring-emerald-500'
              : 'bg-white hover:border-emerald-300 text-slate-900 border-slate-200/90 shadow-xs'
          }`}
        >
          <div className="flex items-start justify-between">
            <div>
              <p
                className={`text-[11px] font-extrabold uppercase tracking-wider ${
                  subAba === 'fiscais' ? 'text-emerald-400' : 'text-amber-700'
                }`}
              >
                3. Fiscais Designados
              </p>
              <h3 className="text-3xl font-black mt-1 tracking-tight">{fiscais.length}</h3>
              <p
                className={`text-xs font-medium mt-1.5 ${
                  subAba === 'fiscais' ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                {fiscais.filter((f) => f.ativo).length} servidores habilitados para fiscalização
              </p>
            </div>
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center transition group-hover:scale-105 ${
                subAba === 'fiscais'
                  ? 'bg-slate-800 text-emerald-400'
                  : 'bg-amber-50 text-amber-700'
              }`}
            >
              <UserCheck className="w-6 h-6" />
            </div>
          </div>
        </div>
      </div>

      {/* Barra de Sub-abas + Busca Rápida */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setSubAba('modalidades');
              setBusca('');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition cursor-pointer ${
              subAba === 'modalidades'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>Modalidades ({modalidades.length})</span>
          </button>

          <button
            onClick={() => {
              setSubAba('fornecedores');
              setBusca('');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition cursor-pointer ${
              subAba === 'fornecedores'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Fornecedores ({fornecedores.length})</span>
          </button>

          <button
            onClick={() => {
              setSubAba('fiscais');
              setBusca('');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition cursor-pointer ${
              subAba === 'fiscais'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Fiscal Designado ({fiscais.length})</span>
          </button>
        </div>

        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder={
              subAba === 'modalidades'
                ? 'Buscar por nome da modalidade ou fundamento legal...'
                : subAba === 'fornecedores'
                ? 'Buscar por Razão Social ou CNPJ...'
                : 'Buscar por nome do fiscal, cargo, matrícula ou setor...'
            }
            className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
          />
          {busca && (
            <button
              onClick={() => setBusca('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* =========================================================================
          TABELA 1: MODALIDADES
         ========================================================================= */}
      {subAba === 'modalidades' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Modalidades de Licitação e Contratação ({modalidadesFiltradas.length})
              </h3>
              <p className="text-xs text-slate-500">
                Opções disponibilizadas na abertura de Processos e Contratos
              </p>
            </div>
            <button
              onClick={abrirNovaModalidade}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center space-x-1 transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nova Modalidade</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-xs divide-y divide-slate-200">
              <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[11px]">
                <tr>
                  <th className="py-3 px-4">Modalidade</th>
                  <th className="py-3 px-4">Fundamento Legal</th>
                  <th className="py-3 px-4">Descrição / Aplicação</th>
                  <th className="py-3 px-4 text-center">Vínculos Ativos</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {modalidadesFiltradas.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      Nenhuma modalidade encontrada.
                    </td>
                  </tr>
                ) : (
                  modalidadesFiltradas.map((mod) => {
                    const qtdProc = processos.filter(
                      (p) => p.modalidade.toLowerCase() === mod.nome.toLowerCase()
                    ).length;
                    const qtdCont = contratos.filter(
                      (c) => c.tipoContratacao.toLowerCase() === mod.nome.toLowerCase()
                    ).length;

                    return (
                      <tr key={mod.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-bold text-slate-900 text-sm flex items-center space-x-1.5">
                            <Tag className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>{mod.nome}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[11px] border border-slate-200">
                            {mod.fundamentoLegal || 'Lei nº 14.133/2021'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 max-w-md">
                          <p className="text-slate-600 line-clamp-2">
                            {mod.descricao || 'Sem descrição complementar.'}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          <div className="inline-flex items-center space-x-1.5 text-[11px] font-semibold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg">
                            <span>{qtdProc} proc.</span>
                            <span>•</span>
                            <span>{qtdCont} contr.</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          {mod.ativo ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Ativa
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-500 border border-slate-200">
                              Inativa
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center space-x-1.5">
                            <button
                              onClick={() => setModalidadeDetalhe(mod)}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                              title="Visualizar Detalhes"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => abrirEditarModalidade(mod)}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-700 transition cursor-pointer"
                              title="Editar Modalidade"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setModalidadeExclusao(mod)}
                              className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                              title="Excluir Modalidade"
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
      )}

      {/* =========================================================================
          TABELA 2: FORNECEDORES (CADASTRO COM APENAS 2 CAMPOS: RAZÃO SOCIAL E CNPJ)
         ========================================================================= */}
      {subAba === 'fornecedores' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Cadastro de Fornecedores e Empresas Contratadas ({fornecedoresFiltrados.length})
              </h3>
              <p className="text-xs text-slate-500">
                Cadastro objetivo composto por Razão Social e CNPJ para rápido vínculo em contratos e ordens
              </p>
            </div>
            <button
              onClick={abrirNovoFornecedor}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center space-x-1 transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Novo Fornecedor</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-xs divide-y divide-slate-200">
              <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[11px]">
                <tr>
                  <th className="py-3 px-4">Razão Social</th>
                  <th className="py-3 px-4">CNPJ</th>
                  <th className="py-3 px-4 text-center">Contratos Vinculados</th>
                  <th className="py-3 px-4 text-right">Valor Anual Contratado</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {fornecedoresFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400">
                      Nenhum fornecedor encontrado com os termos informados.
                    </td>
                  </tr>
                ) : (
                  fornecedoresFiltrados.map((forn) => {
                    const contratosVinculados = contratos.filter(
                      (c) =>
                        c.fornecedor.trim().toLowerCase() === forn.razaoSocial.trim().toLowerCase() ||
                        (c.cnpjFornecedor &&
                          forn.cnpj &&
                          c.cnpjFornecedor.replace(/\D/g, '') === forn.cnpj.replace(/\D/g, ''))
                    );
                    const totalContratado = contratosVinculados.reduce(
                      (acc, cur) => acc + (cur.valorAnual || 0),
                      0
                    );

                    return (
                      <tr key={forn.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900 text-sm flex items-center space-x-2">
                            <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
                            <span>{forn.razaoSocial}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="inline-flex items-center space-x-1.5 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200 font-mono text-xs font-semibold text-slate-800">
                            <span>{forn.cnpj}</span>
                            <button
                              onClick={() => copiarTexto(forn.cnpj)}
                              className="text-slate-400 hover:text-slate-700 p-0.5 rounded cursor-pointer"
                              title="Copiar CNPJ"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold ${
                              contratosVinculados.length > 0
                                ? 'bg-blue-50 text-blue-800 border border-blue-200'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {contratosVinculados.length} contrato(s)
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold text-slate-900">
                          {totalContratado > 0 ? formatarMoeda(totalContratado) : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center space-x-1.5">
                            <button
                              onClick={() => setFornecedorDetalhe(forn)}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                              title="Visualizar Ficha do Fornecedor"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => abrirEditarFornecedor(forn)}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-700 transition cursor-pointer"
                              title="Editar Fornecedor"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setFornecedorExclusao(forn)}
                              className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                              title="Excluir Fornecedor"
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
      )}

      {/* =========================================================================
          TABELA 3: FISCAL DESIGNADO
         ========================================================================= */}
      {subAba === 'fiscais' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Servidores e Fiscais de Contrato Designados ({fiscaisFiltrados.length})
              </h3>
              <p className="text-xs text-slate-500">
                Responsáveis pelo acompanhamento de processos e fiscalização titular/substituta de contratos
              </p>
            </div>
            <button
              onClick={abrirNovoFiscal}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center space-x-1 transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Novo Fiscal Designado</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-xs divide-y divide-slate-200">
              <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[11px]">
                <tr>
                  <th className="py-3 px-4">Nome do Fiscal Designado</th>
                  <th className="py-3 px-4">Cargo / Matrícula</th>
                  <th className="py-3 px-4">Departamento / Lotação</th>
                  <th className="py-3 px-4">Contato</th>
                  <th className="py-3 px-4 text-center">Atuação Atual</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {fiscaisFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      Nenhum fiscal designado encontrado.
                    </td>
                  </tr>
                ) : (
                  fiscaisFiltrados.map((fisc) => {
                    const qtdContratos = contratos.filter(
                      (c) =>
                        c.fiscalContrato.trim().toLowerCase() === fisc.nome.trim().toLowerCase() ||
                        (c.fiscalSubstituto &&
                          c.fiscalSubstituto.trim().toLowerCase() === fisc.nome.trim().toLowerCase())
                    ).length;
                    const qtdProcessos = processos.filter(
                      (p) => p.responsavel.trim().toLowerCase() === fisc.nome.trim().toLowerCase()
                    ).length;

                    return (
                      <tr key={fisc.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-bold text-slate-900 text-sm flex items-center space-x-2">
                            <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>{fisc.nome}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-slate-700 font-medium">
                          {fisc.cargoMatricula || '—'}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-slate-600">
                          {fisc.departamento || '—'}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-[11px] text-slate-500">
                          {fisc.email && <div>{fisc.email}</div>}
                          {fisc.telefone && <div className="font-mono">{fisc.telefone}</div>}
                          {!fisc.email && !fisc.telefone && '—'}
                        </td>
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          <div className="inline-flex items-center space-x-1.5 text-[11px] font-semibold bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg">
                            <span>{qtdContratos} contr.</span>
                            <span>•</span>
                            <span>{qtdProcessos} proc.</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          {fisc.ativo ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Ativo
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-500 border border-slate-200">
                              Inativo
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center space-x-1.5">
                            <button
                              onClick={() => setFiscalDetalhe(fisc)}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                              title="Visualizar Ficha do Fiscal"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => abrirEditarFiscal(fisc)}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-700 transition cursor-pointer"
                              title="Editar Fiscal Designado"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setFiscalExclusao(fisc)}
                              className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                              title="Excluir Fiscal Designado"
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
      )}

      {/* =========================================================================
          MODAL CRIAR / EDITAR: FORNECEDOR (ESTRITAMENTE 2 CAMPOS: RAZÃO SOCIAL E CNPJ)
         ========================================================================= */}
      {modalFornecedorAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center">
                <Building2 className="w-5 h-5 text-emerald-600 mr-2" />
                {fornecedorEdicao ? 'Editar Fornecedor' : 'Incluir Novo Fornecedor'}
              </h3>
              <button
                onClick={() => setModalFornecedorAberto(false)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={salvarFornecedor} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Razão Social *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Empresa Brasileira de Serviços Ltda"
                  value={formFornecedor.razaoSocial}
                  onChange={(e) =>
                    setFormFornecedor({ ...formFornecedor, razaoSocial: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  CNPJ *
                </label>
                <input
                  type="text"
                  required
                  placeholder="00.000.000/0000-00"
                  value={formFornecedor.cnpj}
                  onChange={(e) =>
                    setFormFornecedor({
                      ...formFornecedor,
                      cnpj: formatarMascaraCNPJ(e.target.value),
                    })
                  }
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setModalFornecedorAberto(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer shadow-md"
                >
                  {fornecedorEdicao ? 'Salvar Alterações' : 'Cadastrar Fornecedor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL CRIAR / EDITAR: MODALIDADE
         ========================================================================= */}
      {modalModalidadeAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center">
                <Scale className="w-5 h-5 text-emerald-600 mr-2" />
                {modalidadeEdicao ? 'Editar Modalidade' : 'Incluir Nova Modalidade'}
              </h3>
              <button
                onClick={() => setModalModalidadeAberto(false)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={salvarModalidade} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nome da Modalidade *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Pregão Eletrônico, Dispensa, Concorrência..."
                  value={formModalidade.nome}
                  onChange={(e) => setFormModalidade({ ...formModalidade, nome: e.target.value })}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Fundamento Legal (Opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ex: Art. 28, I da Lei nº 14.133/2021"
                  value={formModalidade.fundamentoLegal}
                  onChange={(e) =>
                    setFormModalidade({ ...formModalidade, fundamentoLegal: e.target.value })
                  }
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Descrição / Hipóteses de Uso (Opcional)
                </label>
                <textarea
                  rows={3}
                  placeholder="Descreva quando esta modalidade deve ser utilizada..."
                  value={formModalidade.descricao}
                  onChange={(e) =>
                    setFormModalidade({ ...formModalidade, descricao: e.target.value })
                  }
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <label className="flex items-center space-x-2 cursor-pointer text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={formModalidade.ativo}
                  onChange={(e) =>
                    setFormModalidade({ ...formModalidade, ativo: e.target.checked })
                  }
                  className="rounded text-emerald-600 focus:ring-emerald-500"
                />
                <span>Modalidade ativa para seleção em novos processos e contratos</span>
              </label>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setModalModalidadeAberto(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer shadow-md"
                >
                  {modalidadeEdicao ? 'Salvar Alterações' : 'Cadastrar Modalidade'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL CRIAR / EDITAR: FISCAL DESIGNADO
         ========================================================================= */}
      {modalFiscalAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center">
                <UserCheck className="w-5 h-5 text-emerald-600 mr-2" />
                {fiscalEdicao ? 'Editar Fiscal Designado' : 'Incluir Novo Fiscal Designado'}
              </h3>
              <button
                onClick={() => setModalFiscalAberto(false)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={salvarFiscal} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nome Completo do Servidor / Fiscal *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Marcos Vinicius Tavares"
                  value={formFiscal.nome}
                  onChange={(e) => setFormFiscal({ ...formFiscal, nome: e.target.value })}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Cargo / Matrícula / Portaria
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Fiscal • Mat. 10428-1"
                    value={formFiscal.cargoMatricula}
                    onChange={(e) =>
                      setFormFiscal({ ...formFiscal, cargoMatricula: e.target.value })
                    }
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Departamento / Secretaria
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Secretaria de Administração"
                    value={formFiscal.departamento}
                    onChange={(e) =>
                      setFormFiscal({ ...formFiscal, departamento: e.target.value })
                    }
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    E-mail Institucional
                  </label>
                  <input
                    type="email"
                    placeholder="servidor@municipio.gov.br"
                    value={formFiscal.email}
                    onChange={(e) => setFormFiscal({ ...formFiscal, email: e.target.value })}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Telefone / Ramal
                  </label>
                  <input
                    type="text"
                    placeholder="(00) 0000-0000"
                    value={formFiscal.telefone}
                    onChange={(e) => setFormFiscal({ ...formFiscal, telefone: e.target.value })}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              <label className="flex items-center space-x-2 cursor-pointer text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={formFiscal.ativo}
                  onChange={(e) => setFormFiscal({ ...formFiscal, ativo: e.target.checked })}
                  className="rounded text-emerald-600 focus:ring-emerald-500"
                />
                <span>Fiscal habilitado para designação em processos e contratos</span>
              </label>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setModalFiscalAberto(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer shadow-md"
                >
                  {fiscalEdicao ? 'Salvar Alterações' : 'Cadastrar Fiscal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAIS DE VISUALIZAÇÃO DE DETALHES (FICHA CADASTRAL)
         ========================================================================= */}
      {fornecedorDetalhe && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <span className="text-[10px] font-bold uppercase text-blue-600">
                  Ficha Cadastral do Fornecedor
                </span>
                <h3 className="text-lg font-black text-slate-900">{fornecedorDetalhe.razaoSocial}</h3>
              </div>
              <button
                onClick={() => setFornecedorDetalhe(null)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="text-slate-400 block">Razão Social:</span>
                  <strong className="text-slate-900 text-sm">{fornecedorDetalhe.razaoSocial}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block">CNPJ:</span>
                  <strong className="text-slate-900 font-mono text-sm">{fornecedorDetalhe.cnpj}</strong>
                </div>
              </div>

              <div>
                <span className="font-bold text-slate-700 uppercase text-[10px] block mb-2">
                  Contratos Vinculados a este Fornecedor:
                </span>
                {contratos.filter(
                  (c) =>
                    c.fornecedor.trim().toLowerCase() ===
                      fornecedorDetalhe.razaoSocial.trim().toLowerCase() ||
                    c.cnpjFornecedor === fornecedorDetalhe.cnpj
                ).length === 0 ? (
                  <p className="text-slate-400 italic">Nenhum contrato vinculado no momento.</p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {contratos
                      .filter(
                        (c) =>
                          c.fornecedor.trim().toLowerCase() ===
                            fornecedorDetalhe.razaoSocial.trim().toLowerCase() ||
                          c.cnpjFornecedor === fornecedorDetalhe.cnpj
                      )
                      .map((c) => (
                        <div
                          key={c.id}
                          className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between"
                        >
                          <div>
                            <div className="font-bold text-slate-900">
                              Contrato Nº {c.numeroContrato} ({c.status})
                            </div>
                            <div className="text-[11px] text-slate-500 line-clamp-1">{c.objeto}</div>
                          </div>
                          <div className="font-bold text-emerald-700 shrink-0 ml-2">
                            {formatarMoeda(c.valorAnual)}
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 mt-4 flex justify-end space-x-2">
              <button
                onClick={() => {
                  const f = fornecedorDetalhe;
                  setFornecedorDetalhe(null);
                  abrirEditarFornecedor(f);
                }}
                className="px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-bold cursor-pointer"
              >
                Editar Dados
              </button>
              <button
                onClick={() => setFornecedorDetalhe(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {modalidadeDetalhe && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <span className="text-[10px] font-bold uppercase text-emerald-600">
                  Detalhes da Modalidade Licitatória
                </span>
                <h3 className="text-lg font-black text-slate-900">{modalidadeDetalhe.nome}</h3>
              </div>
              <button
                onClick={() => setModalidadeDetalhe(null)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-400 block">Fundamento Legal:</span>
                <strong className="text-slate-900">
                  {modalidadeDetalhe.fundamentoLegal || 'Lei nº 14.133/2021'}
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-400 block">Descrição:</span>
                <p className="text-slate-800 mt-1 leading-relaxed">
                  {modalidadeDetalhe.descricao || 'Sem descrição detalhada.'}
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 mt-4 flex justify-end space-x-2">
              <button
                onClick={() => {
                  const m = modalidadeDetalhe;
                  setModalidadeDetalhe(null);
                  abrirEditarModalidade(m);
                }}
                className="px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-bold cursor-pointer"
              >
                Editar Modalidade
              </button>
              <button
                onClick={() => setModalidadeDetalhe(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {fiscalDetalhe && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <span className="text-[10px] font-bold uppercase text-emerald-600">
                  Ficha do Fiscal Designado
                </span>
                <h3 className="text-lg font-black text-slate-900">{fiscalDetalhe.nome}</h3>
              </div>
              <button
                onClick={() => setFiscalDetalhe(null)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-2 gap-3">
                <div>
                  <span className="text-slate-400 block">Cargo / Matrícula:</span>
                  <strong className="text-slate-900">{fiscalDetalhe.cargoMatricula || '—'}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block">Lotação / Secretaria:</span>
                  <strong className="text-slate-900">{fiscalDetalhe.departamento || '—'}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block">E-mail:</span>
                  <strong className="text-slate-900">{fiscalDetalhe.email || '—'}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block">Telefone:</span>
                  <strong className="text-slate-900">{fiscalDetalhe.telefone || '—'}</strong>
                </div>
              </div>

              <div>
                <span className="font-bold text-slate-700 uppercase text-[10px] block mb-1.5">
                  Contratos sob Fiscalização ({
                    contratos.filter(
                      (c) =>
                        c.fiscalContrato.trim().toLowerCase() ===
                          fiscalDetalhe.nome.trim().toLowerCase() ||
                        (c.fiscalSubstituto &&
                          c.fiscalSubstituto.trim().toLowerCase() ===
                            fiscalDetalhe.nome.trim().toLowerCase())
                    ).length
                  }):
                </span>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {contratos
                    .filter(
                      (c) =>
                        c.fiscalContrato.trim().toLowerCase() ===
                          fiscalDetalhe.nome.trim().toLowerCase() ||
                        (c.fiscalSubstituto &&
                          c.fiscalSubstituto.trim().toLowerCase() ===
                            fiscalDetalhe.nome.trim().toLowerCase())
                    )
                    .map((c) => (
                      <div
                        key={c.id}
                        className="p-2 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between"
                      >
                        <div>
                          <span className="font-bold text-slate-900">Contrato Nº {c.numeroContrato}</span>
                          <span className="text-slate-500 ml-2">({c.fornecedor})</span>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">
                          {c.fiscalContrato.trim().toLowerCase() ===
                          fiscalDetalhe.nome.trim().toLowerCase()
                            ? 'Titular'
                            : 'Substituto'}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 mt-4 flex justify-end space-x-2">
              <button
                onClick={() => {
                  const f = fiscalDetalhe;
                  setFiscalDetalhe(null);
                  abrirEditarFiscal(f);
                }}
                className="px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-bold cursor-pointer"
              >
                Editar Fiscal
              </button>
              <button
                onClick={() => setFiscalDetalhe(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAIS DE CONFIRMAÇÃO DE EXCLUSÃO (IN-PAGE MODALS)
         ========================================================================= */}
      {modalidadeExclusao && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center space-x-3 pb-3 border-b border-slate-100">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Excluir Modalidade</h3>
                <p className="text-xs text-slate-500">Confirmação de exclusão cadastral</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 mt-4 leading-relaxed">
              Deseja realmente excluir a modalidade{' '}
              <strong className="text-slate-900">"{modalidadeExclusao.nome}"</strong>?
            </p>
            <div className="pt-4 border-t border-slate-100 mt-4 flex justify-end space-x-2">
              <button
                onClick={() => setModalidadeExclusao(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  removerModalidade(modalidadeExclusao.id);
                  setModalidadeExclusao(null);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer shadow-md"
              >
                Confirmar Exclusão
              </button>
            </div>
          </div>
        </div>
      )}

      {fornecedorExclusao && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center space-x-3 pb-3 border-b border-slate-100">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Excluir Fornecedor</h3>
                <p className="text-xs text-slate-500">Confirmação de exclusão cadastral</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 mt-4 leading-relaxed">
              Deseja realmente remover o fornecedor{' '}
              <strong className="text-slate-900">"{fornecedorExclusao.razaoSocial}"</strong> (CNPJ:{' '}
              <span className="font-mono">{fornecedorExclusao.cnpj}</span>)?
            </p>
            <div className="pt-4 border-t border-slate-100 mt-4 flex justify-end space-x-2">
              <button
                onClick={() => setFornecedorExclusao(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  removerFornecedor(fornecedorExclusao.id);
                  setFornecedorExclusao(null);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer shadow-md"
              >
                Confirmar Exclusão
              </button>
            </div>
          </div>
        </div>
      )}

      {fiscalExclusao && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center space-x-3 pb-3 border-b border-slate-100">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Excluir Fiscal Designado</h3>
                <p className="text-xs text-slate-500">Confirmação de exclusão cadastral</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 mt-4 leading-relaxed">
              Deseja realmente excluir o fiscal designado{' '}
              <strong className="text-slate-900">"{fiscalExclusao.nome}"</strong> da base cadastral?
            </p>
            <div className="pt-4 border-t border-slate-100 mt-4 flex justify-end space-x-2">
              <button
                onClick={() => setFiscalExclusao(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  removerFiscal(fiscalExclusao.id);
                  setFiscalExclusao(null);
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
