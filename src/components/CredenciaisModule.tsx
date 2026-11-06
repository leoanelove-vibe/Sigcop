import React, { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FolderLock,
  KeyRound,
  Lock,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Edit,
  Globe,
  Info,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CategoriaCredencial, CredencialAcesso } from '../types';

export const CredenciaisModule: React.FC = () => {
  const { credenciais, adicionarCredencial, atualizarCredencial, removerCredencial, mostrarToast } =
    useApp();

  const [busca, setBusca] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState<string>('todos');

  // Senhas reveladas temporariamente (por ID)
  const [senhasReveladas, setSenhasReveladas] = useState<{ [id: string]: boolean }>({});

  // Modais
  const [modalNovoAberto, setModalNovoAberto] = useState(false);
  const [credencialEdicao, setCredencialEdicao] = useState<CredencialAcesso | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    sistema: '',
    categoria: 'Compras Públicas & Licitações' as CategoriaCredencial,
    login: '',
    senha: '',
    link: '',
    responsavel: '',
    observacoes: '',
  });

  const toggleRevelarSenha = (id: string) => {
    setSenhasReveladas((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const copiarSenha = (senha: string, sistema: string) => {
    navigator.clipboard.writeText(senha);
    mostrarToast(`Senha do sistema "${sistema}" copiada com segurança!`, 'sucesso');
  };

  const abrirNovaCredencial = () => {
    setFormData({
      sistema: '',
      categoria: 'Compras Públicas & Licitações',
      login: '',
      senha: '',
      link: '',
      responsavel: 'Setor de Licitações',
      observacoes: '',
    });
    setCredencialEdicao(null);
    setModalNovoAberto(true);
  };

  const abrirEditarCredencial = (c: CredencialAcesso) => {
    setCredencialEdicao(c);
    setFormData({
      sistema: c.sistema,
      categoria: c.categoria,
      login: c.login,
      senha: c.senha,
      link: c.link,
      responsavel: c.responsavel,
      observacoes: c.observacoes || '',
    });
    setModalNovoAberto(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.sistema || !formData.login || !formData.senha) {
      mostrarToast('Sistema, Login e Senha são campos obrigatórios.', 'alerta');
      return;
    }

    if (credencialEdicao) {
      atualizarCredencial(credencialEdicao.id, {
        sistema: formData.sistema,
        categoria: formData.categoria,
        login: formData.login,
        senha: formData.senha,
        link: formData.link,
        responsavel: formData.responsavel,
        observacoes: formData.observacoes,
      });
    } else {
      adicionarCredencial({
        sistema: formData.sistema,
        categoria: formData.categoria,
        login: formData.login,
        senha: formData.senha,
        link: formData.link,
        responsavel: formData.responsavel,
        observacoes: formData.observacoes,
      });
    }

    setModalNovoAberto(false);
  };

  const credenciaisFiltradas = credenciais.filter((c) => {
    if (filtroCategoria !== 'todos' && c.categoria !== filtroCategoria) return false;
    if (busca) {
      const term = busca.toLowerCase();
      const match =
        c.sistema.toLowerCase().includes(term) ||
        c.login.toLowerCase().includes(term) ||
        c.responsavel.toLowerCase().includes(term) ||
        (c.observacoes && c.observacoes.toLowerCase().includes(term));
      if (!match) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Top Banner de Segurança */}
      <div className="bg-slate-900 rounded-2xl p-6 text-white border border-slate-800 shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="p-1 rounded bg-emerald-500/20 text-emerald-400 text-xs font-bold border border-emerald-500/30 flex items-center">
              <ShieldCheck className="w-3.5 h-3.5 mr-1" /> Cofre Departamental Seguro
            </span>
            <span className="text-xs text-slate-400">Controle Interno de Contratações</span>
          </div>
          <h2 className="text-xl font-bold text-white mt-1">
            Gestão de Acessos & Senhas de Portais Governamentais
          </h2>
          <p className="text-xs text-slate-300 mt-1 max-w-2xl">
            Centralize logins e links dos sistemas oficiais (Compras.gov.br, PNCP, Tribunais de
            Contas, SEI, Bancos). As senhas permanecem ocultas por padrão.
          </p>
        </div>

        <button
          onClick={abrirNovaCredencial}
          className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center space-x-2 transition cursor-pointer shadow-md"
        >
          <Plus className="w-4 h-4" />
          <span>Nova Credencial</span>
        </button>
      </div>

      {/* Barra de Filtros */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar por sistema, usuário, responsável ou observação..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
          />
        </div>

        <select
          value={filtroCategoria}
          onChange={(e) => setFiltroCategoria(e.target.value)}
          className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-none"
        >
          <option value="todos">Todas as Categorias ({credenciais.length})</option>
          <option value="Compras Públicas & Licitações">Compras Públicas & Licitações</option>
          <option value="Tribunais de Contas & Fiscalização">Tribunais de Contas & Fiscalização</option>
          <option value="Sistemas Financeiros & Bancários">Sistemas Financeiros & Bancários</option>
          <option value="Gestão Interna & Processos (SEI/1Doc)">Gestão Interna & Processos (SEI/1Doc)</option>
          <option value="Outros Portais">Outros Portais</option>
        </select>
      </div>

      {/* Tabela de Credenciais em Lista Tabular Compacta */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left border-collapse text-xs sm:text-sm">
            <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200 select-none">
              <tr>
                <th className="py-3 px-4">SISTEMA / EMPRESA</th>
                <th className="py-3 px-4">USUÁRIO / LOGIN</th>
                <th className="py-3 px-4">SENHA</th>
                <th className="py-3 px-4">LINK / PORTAL</th>
                <th className="py-3 px-4 text-center">AÇÕES</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {credenciaisFiltradas.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <Lock className="w-8 h-8 mx-auto mb-2 opacity-40 text-slate-400" />
                    <p className="font-semibold text-slate-600 text-sm">Nenhuma credencial encontrada</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Tente ajustar sua busca ou adicione uma nova credencial ao cofre.
                    </p>
                  </td>
                </tr>
              ) : (
                credenciaisFiltradas.map((cred) => {
                  const isRevelada = !!senhasReveladas[cred.id];

                  return (
                    <tr
                      key={cred.id}
                      className="hover:bg-emerald-50/40 transition-colors group even:bg-slate-50/40"
                    >
                      {/* COLUNA 1: SISTEMA / EMPRESA */}
                      <td className="py-3 px-4 align-middle">
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-900 text-sm tracking-tight group-hover:text-emerald-950">
                            {cred.sistema}
                          </span>
                          <div className="flex items-center space-x-1.5 mt-0.5">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200/80">
                              {cred.categoria}
                            </span>
                            {cred.responsavel && (
                              <span className="text-[10px] text-slate-400">
                                • Resp: {cred.responsavel}
                              </span>
                            )}
                          </div>
                          {cred.observacoes && (
                            <span className="text-[11px] text-slate-400 line-clamp-1 mt-0.5 italic">
                              {cred.observacoes}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* COLUNA 2: USUÁRIO / LOGIN */}
                      <td className="py-3 px-4 align-middle whitespace-nowrap">
                        <div className="inline-flex items-center space-x-1.5 bg-slate-50 hover:bg-slate-100/90 px-2.5 py-1 rounded-lg border border-slate-200/80 transition">
                          <span className="font-mono text-xs font-semibold text-slate-800 select-all">
                            {cred.login}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(cred.login);
                              mostrarToast('Login copiado com sucesso!', 'sucesso');
                            }}
                            className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-white cursor-pointer transition shadow-2xs"
                            title="Copiar Usuário / Login"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>

                      {/* COLUNA 3: SENHA */}
                      <td className="py-3 px-4 align-middle whitespace-nowrap">
                        <div className="inline-flex items-center space-x-2 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200/80">
                          <span className="font-mono text-xs font-bold text-slate-900 select-all tracking-wider min-w-[70px]">
                            {isRevelada ? cred.senha : '••••••••••••'}
                          </span>
                          <div className="flex items-center space-x-1 border-l border-slate-200 pl-1.5">
                            <button
                              type="button"
                              onClick={() => toggleRevelarSenha(cred.id)}
                              className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-white cursor-pointer transition shadow-2xs"
                              title={isRevelada ? 'Ocultar Senha' : 'Ver Senha'}
                            >
                              {isRevelada ? (
                                <EyeOff className="w-3.5 h-3.5 text-amber-600" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => copiarSenha(cred.senha, cred.sistema)}
                              className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center space-x-1 cursor-pointer transition shadow-xs active:scale-95"
                              title="Copiar Senha"
                            >
                              <Copy className="w-3 h-3" />
                              <span>Copiar</span>
                            </button>
                          </div>
                        </div>
                      </td>

                      {/* COLUNA 4: LINK / PORTAL */}
                      <td className="py-3 px-4 align-middle whitespace-nowrap">
                        {cred.link ? (
                          <a
                            href={cred.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center px-3 py-1 rounded-lg text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 transition cursor-pointer group/link shadow-2xs"
                            title={`Acessar portal: ${cred.link}`}
                          >
                            <span>Abrir Portal</span>
                            <ExternalLink className="w-3.5 h-3.5 ml-1.5 group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5 transition-transform" />
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400 italic">Sem link direto</span>
                        )}
                      </td>

                      {/* COLUNA 5: AÇÕES */}
                      <td className="py-3 px-4 align-middle whitespace-nowrap text-center">
                        <div className="inline-flex items-center space-x-1 justify-center">
                          <button
                            type="button"
                            onClick={() => toggleRevelarSenha(cred.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                            title={isRevelada ? 'Ocultar Senha' : 'Ver Senha'}
                          >
                            {isRevelada ? (
                              <EyeOff className="w-4 h-4 text-amber-600" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => abrirEditarCredencial(cred)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 transition cursor-pointer"
                            title="Editar Credencial"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removerCredencial(cred.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                            title="Excluir Credencial"
                          >
                            <Trash2 className="w-4 h-4" />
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

        {/* Rodapé da Tabela com contador discreto */}
        <div className="bg-slate-50/80 px-4 py-2.5 border-t border-slate-200 text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            Exibindo <strong>{credenciaisFiltradas.length}</strong> de{' '}
            <strong>{credenciais.length}</strong> credenciais cadastradas no cofre
          </span>
          <span className="flex items-center text-[11px] text-emerald-700 font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 mr-1 text-emerald-600" /> Senhas protegidas por padrão
          </span>
        </div>
      </div>

      {/* MODAL: NOVA/EDITAR CREDENCIAL */}
      {modalNovoAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center">
                <KeyRound className="w-4 h-4 text-emerald-600 mr-2" />
                {credencialEdicao ? 'Editar Credencial' : 'Cadastrar Nova Credencial de Sistema'}
              </h3>
              <button
                onClick={() => setModalNovoAberto(false)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 mt-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nome do Sistema / Portal *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Compras.gov.br ou PNCP"
                  value={formData.sistema}
                  onChange={(e) => setFormData({ ...formData, sistema: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Categoria *</label>
                <select
                  value={formData.categoria}
                  onChange={(e) =>
                    setFormData({ ...formData, categoria: e.target.value as CategoriaCredencial })
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="Compras Públicas & Licitações">Compras Públicas & Licitações</option>
                  <option value="Tribunais de Contas & Fiscalização">
                    Tribunais de Contas & Fiscalização
                  </option>
                  <option value="Sistemas Financeiros & Bancários">
                    Sistemas Financeiros & Bancários
                  </option>
                  <option value="Gestão Interna & Processos (SEI/1Doc)">
                    Gestão Interna & Processos (SEI/1Doc)
                  </option>
                  <option value="Outros Portais">Outros Portais</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Login / Usuário *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: uasg_pregoeiro"
                    value={formData.login}
                    onChange={(e) => setFormData({ ...formData, login: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Senha *</label>
                  <input
                    type="text"
                    required
                    placeholder="Senha de acesso"
                    value={formData.senha}
                    onChange={(e) => setFormData({ ...formData, senha: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Link / URL do Portal (Opcional)
                </label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={formData.link}
                  onChange={(e) => setFormData({ ...formData, link: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Servidor Responsável pela Conta
                </label>
                <input
                  type="text"
                  placeholder="Ex: Equipe de Pregão"
                  value={formData.responsavel}
                  onChange={(e) => setFormData({ ...formData, responsavel: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Observações</label>
                <textarea
                  rows={2}
                  placeholder="Notas sobre token, certificado digital, perfil de acesso..."
                  value={formData.observacoes}
                  onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setModalNovoAberto(false)}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer shadow-md"
                >
                  {credencialEdicao ? 'Salvar Credencial' : 'Salvar no Cofre'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
