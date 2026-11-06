import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Clock,
  Database,
  Download,
  FileCheck,
  FileSpreadsheet,
  FileText,
  FileUp,
  Filter,
  HelpCircle,
  Info,
  KeyRound,
  Layers,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Table,
  Trash2,
  UploadCloud,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  DEFINICOES_CAMPOS,
  ItemProcessoSequencial,
  ResultadoParsePlanilha,
  StatusMapeamentoColuna,
  TipoPlanilhaImportacao,
  extrairLinhasArquivo,
  gerarModeloCSV,
  inferirMapeamentoColunas,
  inspecionarArquivoExcel,
  parsePlanilhaContratos,
  parsePlanilhaCredenciais,
  parsePlanilhaPrazosSLA,
  parsePlanilhaProcessosESequenciais,
} from '../utils/spreadsheetParser';
import { Contrato, CredencialAcesso, PrazoSLARegistro, ProcessoDemanda, RegistroSequencial } from '../types';
import { formatarDataBR, formatarMoeda, obterSemaforoContrato } from '../utils/dateUtils';

type EtapaWizard = 'passo1_selecao' | 'passo2_upload' | 'passo3_sucesso';

interface ConfiguracaoOpcao {
  id: TipoPlanilhaImportacao;
  titulo: string;
  subtitulo: string;
  icone: any;
  corBg: string;
  corBorda: string;
  corTexto: string;
  tabelaAlvo: string;
  avisoUpload: string;
  descricaoTabela: string;
  colunasEsperadas: { nome: string; descricao?: string; obrigatorio?: boolean }[];
}

const OPCOES_IMPORTACAO: ConfiguracaoOpcao[] = [
  {
    id: 'contratos',
    titulo: 'Contratos & Vigências',
    subtitulo: 'Gestão contratual, pastas físicas, renovações e semáforo de vigências',
    icone: FileCheck,
    corBg: 'bg-emerald-50 hover:bg-emerald-100/70',
    corBorda: 'border-emerald-300 hover:border-emerald-500',
    corTexto: 'text-emerald-800',
    tabelaAlvo: 'contratos',
    avisoUpload: 'Faça o upload da planilha de gestão de contratos.',
    descricaoTabela: 'Salvar dados exclusivamente na tabela: contratos',
    colunasEsperadas: [
      { nome: 'STATUS', obrigatorio: false, descricao: 'Ativo, Inativo, Suspenso ou Rescindido' },
      { nome: 'Número da Pasta Física', obrigatorio: false, descricao: 'Ex: CX-04 / 2026 ou Pasta 92' },
      { nome: 'Número do contrato', obrigatorio: false, descricao: 'Ex: 018/2024 (Fallback automático se vazio)' },
      { nome: 'Processos', descricao: 'Processo de origem (aceita quebras de linha)' },
      { nome: 'TIP.CONTRATO', descricao: 'Pregão, Dispensa, Inexigibilidade, Adesão' },
      { nome: 'OBJETO', obrigatorio: false, descricao: 'Descrição dos serviços ou bens' },
      { nome: 'EMPRESA', obrigatorio: false, descricao: 'Razão social da contratada' },
      { nome: 'INICIO VIGÊNCIA PERÍODO 12 MESES', descricao: 'Data de início (DD/MM/AAAA)' },
      { nome: 'FINAL VIGÊNCIA PERÍODO 12 MESES', descricao: 'Vigência anual (DD/MM/AAAA)' },
      { nome: 'FINAL VIGÊNCIA GLOBAL DO CONTRATO', descricao: 'Término global (DD/MM/AAAA)' },
      { nome: 'VALID.', descricao: 'Duração em meses (ex: 12)' },
      { nome: 'VALOR MENSAL', descricao: 'R$ formatado ou numérico' },
      { nome: 'VALOR ANUAL', descricao: 'R$ formatado ou numérico' },
      { nome: 'VIGÊNCIA ANUAL (Dias que faltam...)', descricao: 'Dias restantes anual' },
      { nome: 'VIGÊNCIA GLOBAL DO CONTRATO (DIAS PARA VENCER)', descricao: 'Dias global' },
      { nome: 'OBSERVAÇÃO', descricao: 'Notas e histórico contratual' },
      { nome: 'FISCAL DO CONTRATO', descricao: 'Nome do servidor fiscal titular' },
    ],
  },
  {
    id: 'processos_sequenciais',
    titulo: 'Processos & Sequenciais (OC/OF/PA)',
    subtitulo: 'Processos de compras, demandas e gerador sequencial de ordens',
    icone: Layers,
    corBg: 'bg-indigo-50 hover:bg-indigo-100/70',
    corBorda: 'border-indigo-300 hover:border-indigo-500',
    corTexto: 'text-indigo-800',
    tabelaAlvo: 'processos e gerador_sequenciais',
    avisoUpload: 'Faça o upload da planilha contendo processos e ordens de fornecimento.',
    descricaoTabela: 'Salvar dados exclusivamente na tabela: processos e gerador_sequenciais',
    colunasEsperadas: [
      { nome: 'Número do Processo', obrigatorio: true, descricao: 'PA 042/2026 ou numeração oficial' },
      { nome: 'Exercício', descricao: 'Ano orçamentário (ex: 2026)' },
      { nome: 'Objeto Resumido', obrigatorio: true, descricao: 'Descrição suscinta da contratação' },
      { nome: 'Responsável / Fiscal', descricao: 'Servidor / Comprador / Pregoeiro' },
      { nome: 'Departamento', descricao: 'Secretaria solicitante' },
      { nome: 'Modalidade', descricao: 'Pregão, Dispensa, Inexigibilidade, etc.' },
      { nome: 'Data Recebimento', descricao: 'Abertura da demanda (DD/MM/AAAA)' },
      { nome: 'Data Prevista Conclusão', descricao: 'Prazo limite estimado (DD/MM/AAAA)' },
      { nome: 'Data Real Conclusão', descricao: 'Data efetiva de conclusão' },
      { nome: 'Etapa Atual', descricao: 'ETP/TR, Parecer Jurídico, Publicação, etc.' },
      { nome: 'Tipo Sequencial (OC/OF/PA)', descricao: 'Opcional: Tipo da ordem oficial' },
      { nome: 'Número Sequencial', descricao: 'Opcional: Número sequencial emitido' },
      { nome: 'Código Formatado', descricao: 'Opcional: Ex: OC 0012/2026' },
      { nome: 'Valor Total', descricao: 'Opcional: Valor da ordem' },
      { nome: 'Observações', descricao: 'Histórico e anotações do processo' },
    ],
  },
  {
    id: 'cofre_senhas',
    titulo: 'Cofre de Senhas',
    subtitulo: 'Portais governamentais, compras públicas, tribunais e acessos oficiais',
    icone: KeyRound,
    corBg: 'bg-amber-50 hover:bg-amber-100/70',
    corBorda: 'border-amber-300 hover:border-amber-500',
    corTexto: 'text-amber-800',
    tabelaAlvo: 'cofre_senhas',
    avisoUpload: 'Faça o upload do arquivo contendo as credenciais.',
    descricaoTabela: 'Salvar dados exclusivamente na tabela: cofre_senhas (estritamente 4 colunas)',
    colunasEsperadas: [
      { nome: 'empresa', obrigatorio: true, descricao: 'Nome da Empresa, Sistema ou Portal oficial' },
      { nome: 'link', obrigatorio: false, descricao: 'URL/Site de acesso (com https:// automático)' },
      { nome: 'login', obrigatorio: true, descricao: 'Usuário, Login, E-mail ou CPF de acesso' },
      { nome: 'senha', obrigatorio: true, descricao: 'Senha de acesso criptografada/protegida' },
    ],
  },
  {
    id: 'prazos_sla',
    titulo: 'Prazos & SLA (Demanda/Execução)',
    subtitulo: 'Acompanhamento de atendimento, dias úteis gastos e prazos regulamentares',
    icone: Clock,
    corBg: 'bg-sky-50 hover:bg-sky-100/70',
    corBorda: 'border-sky-300 hover:border-sky-500',
    corTexto: 'text-sky-800',
    tabelaAlvo: 'prazos_sla',
    avisoUpload: 'Faça o upload da planilha de acompanhamento de prazos da demanda.',
    descricaoTabela: 'Salvar dados exclusivamente na tabela: prazos_sla',
    colunasEsperadas: [
      { nome: 'Número do Processo', obrigatorio: true, descricao: 'Identificador do processo/demanda' },
      { nome: 'Exercício', descricao: 'Ano de exercício da demanda' },
      { nome: 'Objeto da Demanda', obrigatorio: true, descricao: 'Finalidade da solicitação' },
      { nome: 'Responsável', descricao: 'Fiscal, servidor ou pregoeiro encarregado' },
      { nome: 'Departamento', descricao: 'Secretaria ou setor de origem' },
      { nome: 'Data Recebimento', descricao: 'Data de entrada no departamento (DD/MM/AAAA)' },
      { nome: 'Data Prevista Conclusão', descricao: 'Prazo estipulado para conclusão (DD/MM/AAAA)' },
      { nome: 'Data Real Conclusão', descricao: 'Data em que o processo foi finalizado' },
      { nome: 'Etapa Atual', descricao: 'Fase atual de tramitação' },
      { nome: 'Tempo Gasto Dias Úteis', descricao: 'Dias úteis (calculado automaticamente se vazio)' },
      { nome: 'Status de Entrega', descricao: 'Dentro do Prazo, Com Atraso ou Em Andamento' },
      { nome: 'Observações', descricao: 'Justificativas e notas de tramitação' },
    ],
  },
];

export const ImportacaoModule: React.FC = () => {
  const {
    contratos,
    processos,
    credenciais,
    sequenciais,
    prazosSLA,
    limparDadosFicticios,
    importarProcessosEmLote,
    importarContratosEmLote,
    importarSequenciaisEmLote,
    importarCredenciaisEmLote,
    importarPrazosSLAEmLote,
    mostrarToast,
  } = useApp();

  // Estado do Wizard Guiado
  const [etapaWizard, setEtapaWizard] = useState<EtapaWizard>('passo1_selecao');
  const [tipoSelecionado, setTipoSelecionado] = useState<TipoPlanilhaImportacao | null>(null);

  // Modo de Duplicidade
  const [modoDuplicado, setModoDuplicado] = useState<'substituir' | 'ignorar'>('substituir');

  // Estado de Arrastar/Soltar (Drag & Drop)
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Arquivo Carregado e Buffer em Memória
  const [bufferArquivo, setBufferArquivo] = useState<ArrayBuffer | null>(null);
  const [nomeArquivo, setNomeArquivo] = useState<string>('');
  const [tamanhoArquivo, setTamanhoArquivo] = useState<string>('');
  const [abasDisponiveis, setAbasDisponiveis] = useState<string[]>([]);
  const [abaSelecionada, setAbaSelecionada] = useState<string>('');

  // Colunas detectadas na planilha e linhas em memória
  const [colunasDetectadas, setColunasDetectadas] = useState<string[]>([]);
  const [linhasMemoria, setLinhasMemoria] = useState<Record<string, any>[]>([]);

  // Mapeamento de Colunas (De-Para) e status de conferência e validação
  const [mapeamentoCustomizado, setMapeamentoCustomizado] = useState<Record<string, string>>({});
  const [statusMapeamentos, setStatusMapeamentos] = useState<StatusMapeamentoColuna[]>([]);
  const [painelMapeamentoAberto, setPainelMapeamentoAberto] = useState(false);
  const [mapeamentoValidado, setMapeamentoValidado] = useState(false);
  const [filtroConferencia, setFiltroConferencia] = useState<'todas' | 'fora_padrao' | 'obrigatorias'>('todas');
  const [modalConferenciaPendente, setModalConferenciaPendente] = useState(false);

  // Resultado do Parse
  const [resultadoParse, setResultadoParse] = useState<ResultadoParsePlanilha<any> | null>(null);
  const [processando, setProcessando] = useState(false);

  // Resumo de Sucesso após Salvar
  const [resumoSucesso, setResumoSucesso] = useState<{
    texto: string;
    contagem: number;
    tabela: string;
    tipoTitulo: string;
  } | null>(null);

  // Modal de Confirmação de Reset (Limpeza de Dados Fictícios)
  const [modalResetAberto, setModalResetAberto] = useState(false);
  const [opcoesReset, setOpcoesReset] = useState({
    processos: true,
    contratos: true,
    sequenciais: true,
    credenciais: false,
    prazosSLA: true,
  });

  const opcaoAtual = OPCOES_IMPORTACAO.find((o) => o.id === tipoSelecionado) || null;

  // Iniciar Importação de um Tipo Específico (Passo 1 -> Passo 2)
  const iniciarImportacaoTipo = (tipo: TipoPlanilhaImportacao) => {
    setTipoSelecionado(tipo);
    setEtapaWizard('passo2_upload');
    setResultadoParse(null);
    setNomeArquivo('');
    setBufferArquivo(null);
    setResumoSucesso(null);
    setColunasDetectadas([]);
    setLinhasMemoria([]);
    setMapeamentoCustomizado({});
    setStatusMapeamentos([]);
    setPainelMapeamentoAberto(false);
    setMapeamentoValidado(false);
    setFiltroConferencia('todas');
    setModalConferenciaPendente(false);
  };

  // Voltar ao Passo 1 (Seleção de Planilha)
  const voltarParaPasso1 = () => {
    setEtapaWizard('passo1_selecao');
    setTipoSelecionado(null);
    setResultadoParse(null);
    setNomeArquivo('');
    setBufferArquivo(null);
    setResumoSucesso(null);
    setColunasDetectadas([]);
    setLinhasMemoria([]);
    setMapeamentoCustomizado({});
    setStatusMapeamentos([]);
    setPainelMapeamentoAberto(false);
    setMapeamentoValidado(false);
    setFiltroConferencia('todas');
    setModalConferenciaPendente(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Função isolada para executar o parse na opção selecionada
  const executarParse = (
    buffer: ArrayBuffer,
    tipo: TipoPlanilhaImportacao,
    aba?: string,
    mapOverride?: Record<string, string>
  ) => {
    setProcessando(true);
    try {
      const { linhas, abaLida, nomesAbas, colunasDetectadas: cols } = extrairLinhasArquivo(buffer, aba);
      setAbasDisponiveis(nomesAbas);
      setAbaSelecionada(abaLida);
      setLinhasMemoria(linhas);
      setColunasDetectadas(cols);

      if (linhas.length === 0) {
        mostrarToast(`A aba "${abaLida}" está vazia ou sem linhas de dados.`, 'alerta');
        setResultadoParse(null);
        setProcessando(false);
        return;
      }

      // Infere mapeamento e checa conformidade
      const statusInferido = inferirMapeamentoColunas(
        tipo,
        cols,
        linhas.slice(0, 5),
        mapOverride
      );
      setStatusMapeamentos(statusInferido);

      const mapAtivo: Record<string, string> = { ...(mapOverride || {}) };
      const temForaDoPadrao = statusInferido.some((s) => s.porcentagemConfianca < 100);
      if (!mapOverride) {
        statusInferido.forEach((s) => {
          mapAtivo[s.campoId] = s.colunaSelecionada;
        });
        setMapeamentoCustomizado(mapAtivo);
        // Se alguma coluna estiver fora do padrão de 100%, abre a tela de conferência automaticamente
        setPainelMapeamentoAberto(temForaDoPadrao);
        setMapeamentoValidado(!temForaDoPadrao);
        if (temForaDoPadrao) {
          setFiltroConferencia('fora_padrao');
        } else {
          setFiltroConferencia('todas');
        }
      } else {
        setMapeamentoValidado(true);
      }

      let res: ResultadoParsePlanilha<any>;
      if (tipo === 'contratos') {
        res = parsePlanilhaContratos(linhas, abaLida, mapAtivo);
      } else if (tipo === 'processos_sequenciais' || tipo === 'processos') {
        res = parsePlanilhaProcessosESequenciais(linhas, abaLida, mapAtivo);
      } else if (tipo === 'cofre_senhas') {
        res = parsePlanilhaCredenciais(linhas, abaLida, mapAtivo);
      } else if (tipo === 'prazos_sla') {
        res = parsePlanilhaPrazosSLA(linhas, abaLida, mapAtivo);
      } else {
        res = parsePlanilhaContratos(linhas, abaLida, mapAtivo);
      }

      res.colunasDetectadas = cols;
      res.statusMapeamento = statusInferido;
      setResultadoParse(res);

      let totalValidos = 0;
      if (tipo === 'processos_sequenciais') {
        const itens = res.dadosValidos as ItemProcessoSequencial[];
        totalValidos = itens.length;
      } else {
        totalValidos = res.dadosValidos.length;
      }

      mostrarToast(
        `Aba "${abaLida}": ${totalValidos} registro(s) reconhecido(s) com sucesso.`,
        'sucesso'
      );
    } catch (err) {
      console.error('Erro ao executar parse da planilha:', err);
      const detalhe = err instanceof Error ? `: ${err.message}` : '';
      mostrarToast(`Falha ao processar planilha na aba selecionada${detalhe}`, 'erro');
      setResultadoParse(null);
    } finally {
      setProcessando(false);
    }
  };

  // Alteração de coluna selecionada pelo usuário na tela de conferência
  const handleAlterarMapeamentoColuna = (campoId: string, novaColuna: string) => {
    const novoMap = { ...mapeamentoCustomizado, [campoId]: novaColuna };
    setMapeamentoCustomizado(novoMap);
    setMapeamentoValidado(false); // Necessita clicar em "Validar e Recalcular" para oficializar
    if (tipoSelecionado && linhasMemoria.length > 0) {
      const novoStatus = inferirMapeamentoColunas(
        tipoSelecionado,
        colunasDetectadas,
        linhasMemoria.slice(0, 5),
        novoMap
      );
      setStatusMapeamentos(novoStatus);
    }
  };

  // Aplica o mapeamento e recalcula a prévia dos dados
  const handleAplicarMapeamento = () => {
    if (!bufferArquivo || !tipoSelecionado) return;
    executarParse(bufferArquivo, tipoSelecionado, abaSelecionada, mapeamentoCustomizado);
    setMapeamentoValidado(true);
    mostrarToast('Mapeamento conferido e validado com sucesso! A prévia foi recalculada.', 'sucesso');
  };

  // Restaura o mapeamento automático padrão baseado nos sinônimos
  const handleRestaurarMapeamentoAutomatico = () => {
    if (!bufferArquivo || !tipoSelecionado) return;
    const statusAuto = inferirMapeamentoColunas(
      tipoSelecionado,
      colunasDetectadas,
      linhasMemoria.slice(0, 5)
    );
    setStatusMapeamentos(statusAuto);
    const mapAuto: Record<string, string> = {};
    statusAuto.forEach((s) => {
      mapAuto[s.campoId] = s.colunaSelecionada;
    });
    setMapeamentoCustomizado(mapAuto);
    const temFora = statusAuto.some((s) => s.porcentagemConfianca < 100);
    setMapeamentoValidado(!temFora);
    if (temFora) {
      setFiltroConferencia('fora_padrao');
      setPainelMapeamentoAberto(true);
    }
    executarParse(bufferArquivo, tipoSelecionado, abaSelecionada, mapAuto);
    mostrarToast('Mapeamento automático restaurado com base nos sinônimos.', 'info');
  };

  // Manipulador de Arquivo Selecionado
  const processarArquivo = async (file: File) => {
    if (!tipoSelecionado) return;

    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext !== 'xlsx' && ext !== 'xls' && ext !== 'csv') {
      mostrarToast('Formato não suportado. Por favor, envie um arquivo .xlsx, .xls ou .csv.', 'erro');
      return;
    }

    setNomeArquivo(file.name);
    setTamanhoArquivo(`${(file.size / 1024).toFixed(1)} KB`);

    try {
      const buffer = await file.arrayBuffer();
      setBufferArquivo(buffer);

      const infoAbas = inspecionarArquivoExcel(buffer, tipoSelecionado);
      setAbasDisponiveis(infoAbas.nomesAbas);
      setAbaSelecionada(infoAbas.abaPadrao);

      executarParse(buffer, tipoSelecionado, infoAbas.abaPadrao);
    } catch (err) {
      console.error(err);
      mostrarToast('Erro ao ler arquivo.', 'erro');
    }
  };

  const trocarAba = (novaAba: string) => {
    setAbaSelecionada(novaAba);
    if (bufferArquivo && tipoSelecionado) {
      executarParse(bufferArquivo, tipoSelecionado, novaAba);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processarArquivo(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processarArquivo(file);
    }
  };

  // Confirmar e Salvar no Banco
  const handleConfirmarImportacao = (forcarSalvar = false) => {
    if (!resultadoParse || !tipoSelecionado || !opcaoAtual) {
      mostrarToast('Nenhum dado válido para importar.', 'alerta');
      return;
    }

    // Validação estrita: confere se alguma coluna obrigatória ficou sem mapeamento
    const colunasObrigatoriasFaltando = statusMapeamentos.filter((s) => s.obrigatorio && !s.colunaSelecionada);
    if (colunasObrigatoriasFaltando.length > 0) {
      setPainelMapeamentoAberto(true);
      setFiltroConferencia('obrigatorias');
      mostrarToast(
        `Atenção: A(s) coluna(s) obrigatória(s) [${colunasObrigatoriasFaltando.map((c) => c.campoLabel).join(', ')}] não foi mapeada. Ajuste na tela de conferência antes de salvar.`,
        'alerta'
      );
      return;
    }

    // Conferência de colunas fora do padrão (< 100%) que não foram explicitamente validadas
    const colunasFora = statusMapeamentos.filter((s) => s.porcentagemConfianca < 100);
    if (colunasFora.length > 0 && !mapeamentoValidado && !forcarSalvar) {
      setModalConferenciaPendente(true);
      return;
    }

    if (resultadoParse.dadosValidos.length === 0) {
      setPainelMapeamentoAberto(true);
      mostrarToast('Nenhum registro válido encontrado. Confira o mapeamento das colunas na tela de conferência.', 'alerta');
      return;
    }

    let qtdImportada = 0;

    if (tipoSelecionado === 'contratos') {
      const { importados } = importarContratosEmLote(
        resultadoParse.dadosValidos as Contrato[],
        modoDuplicado
      );
      qtdImportada = importados;
      setResumoSucesso({
        texto: `Sucesso! ${importados} contratos foram importados com sucesso.`,
        contagem: importados,
        tabela: 'contratos',
        tipoTitulo: 'Contratos & Vigências',
      });
    } else if (tipoSelecionado === 'processos_sequenciais' || tipoSelecionado === 'processos') {
      const itens = resultadoParse.dadosValidos as ItemProcessoSequencial[];
      const procs = itens.map((i) => i.processo);
      const seqs = itens
        .map((i) => i.sequencial)
        .filter((s): s is RegistroSequencial => Boolean(s));

      const resProc = importarProcessosEmLote(procs, modoDuplicado);
      if (seqs.length > 0) {
        importarSequenciaisEmLote(seqs, modoDuplicado);
      }
      qtdImportada = resProc.importados;
      setResumoSucesso({
        texto: `Sucesso! ${resProc.importados} processos e ${seqs.length} ordens sequenciais foram importados com sucesso.`,
        contagem: resProc.importados,
        tabela: 'processos e gerador_sequenciais',
        tipoTitulo: 'Processos & Sequenciais (OC/OF/PA)',
      });
    } else if (tipoSelecionado === 'cofre_senhas') {
      const { importados } = importarCredenciaisEmLote(
        resultadoParse.dadosValidos as CredencialAcesso[],
        modoDuplicado
      );
      qtdImportada = importados;
      setResumoSucesso({
        texto: `Sucesso! ${importados} credenciais de acesso foram importadas com sucesso.`,
        contagem: importados,
        tabela: 'cofre_senhas',
        tipoTitulo: 'Cofre de Senhas',
      });
    } else if (tipoSelecionado === 'prazos_sla') {
      const { importados } = importarPrazosSLAEmLote(
        resultadoParse.dadosValidos as PrazoSLARegistro[],
        modoDuplicado
      );
      qtdImportada = importados;
      setResumoSucesso({
        texto: `Sucesso! ${importados} registros de acompanhamento de prazos e SLA foram importados com sucesso.`,
        contagem: importados,
        tabela: 'prazos_sla',
        tipoTitulo: 'Prazos & SLA (Demanda/Execução)',
      });
    }

    setEtapaWizard('passo3_sucesso');
    mostrarToast(`Carga na tabela "${opcaoAtual.tabelaAlvo}" concluída com sucesso!`, 'sucesso');
  };

  // Download do Modelo de Planilha
  const handleBaixarModelo = (tipo: TipoPlanilhaImportacao) => {
    const csvContent = gerarModeloCSV(tipo);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Modelo_SIGCOP_${tipo.toUpperCase()}_OFICIAL.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    mostrarToast('Planilha modelo com colunas oficiais baixada com sucesso!', 'sucesso');
  };

  // Executar Reset Controlado
  const handleExecutarReset = () => {
    limparDadosFicticios(opcoesReset);
    setModalResetAberto(false);
  };

  return (
    <div className="space-y-6">
      {/* =========================================================================
          CABEÇALHO DA SEÇÃO DE TRANSIÇÃO E IMPORTAÇÃO
         ========================================================================= */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-800 border border-blue-200">
              <FileUp className="w-3.5 h-3.5 mr-1 text-blue-700" />
              Módulo de Importação • Assistente Passo a Passo
            </span>
            <span className="text-xs text-slate-500 font-medium">Carga Isolada e Guiada</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-1">
            Transição e Carga de Planilhas Reais
          </h1>
          <p className="text-xs text-slate-600 mt-1 max-w-2xl">
            Importe uma planilha por vez com isolamento total de dados, conferência de colunas e
            ativação automática dos semáforos de vigência e controle de prazos.
          </p>
        </div>

        {/* Botão de Reset Controlado / Limpeza de Dados Fictícios */}
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setModalResetAberto(true)}
            className="flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold transition cursor-pointer shadow-xs active:scale-95"
            title="Limpar dados mockados para iniciar a carga real"
          >
            <Trash2 className="w-4 h-4 text-rose-600" />
            <span>Reset de Dados Fictícios</span>
          </button>
        </div>
      </div>

      {/* =========================================================================
          PASSO 1: SELEÇÃO DA PLANILHA (WIZARD - PERGUNTA SIMPLES E CLARA)
         ========================================================================= */}
      {etapaWizard === 'passo1_selecao' && (
        <div className="space-y-6">
          <div className="bg-white p-7 rounded-2xl border border-slate-200 shadow-sm space-y-6">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-800 mb-1">
                <HelpCircle className="w-6 h-6" />
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                Qual planilha você deseja importar agora?
              </h2>
              <p className="text-xs sm:text-sm text-slate-600">
                Selecione o tipo de dados abaixo para abrir a tela de upload específica com mapeamento
                isolado e sem risco de conflito entre colunas.
              </p>
            </div>

            {/* Grid dos 4 Cards Interativos Solicitados */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              {OPCOES_IMPORTACAO.map((opcao) => {
                const Icone = opcao.icone;
                return (
                  <button
                    key={opcao.id}
                    type="button"
                    onClick={() => iniciarImportacaoTipo(opcao.id)}
                    className={`p-5 rounded-2xl border-2 text-left transition-all duration-200 cursor-pointer flex flex-col justify-between group shadow-xs hover:shadow-md hover:scale-[1.01] active:scale-[0.99] ${opcao.corBg} ${opcao.corBorda}`}
                  >
                    <div>
                      <div className="flex items-center justify-between pb-3 border-b border-slate-200/60">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-black uppercase tracking-wider bg-white/90 shadow-xs border border-slate-200/80 text-slate-700">
                          {opcao.tabelaAlvo}
                        </span>
                        <div className="w-9 h-9 rounded-xl bg-white flex items-center justify-center shadow-xs group-hover:scale-110 transition-transform text-slate-800">
                          <Icone className="w-5 h-5" />
                        </div>
                      </div>

                      <div className="mt-3.5">
                        <h3 className="text-base sm:text-lg font-black text-slate-900 group-hover:text-emerald-950 flex items-center">
                          <span>{opcao.titulo}</span>
                          <ArrowRight className="w-4 h-4 ml-2 opacity-0 group-hover:opacity-100 -translate-x-1 group-hover:translate-x-0 transition-all text-slate-900" />
                        </h3>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                          {opcao.subtitulo}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-200/50 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                      <span>{opcao.colunasEsperadas.length} colunas mapeadas</span>
                      <span className="text-emerald-700 font-bold group-hover:underline">
                        Clique para importar →
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Resumo dos Registros Atuais no Sistema */}
          <div className="bg-slate-50 rounded-2xl border border-slate-200/80 p-5 space-y-3">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center">
              <Database className="w-4 h-4 text-emerald-600 mr-1.5" />
              Estado Atual das Tabelas no Banco:
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
              <div className="bg-white p-3 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-500 font-bold uppercase">Contratos</span>
                <div className="text-xl font-black text-slate-900 mt-0.5">{contratos.length}</div>
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-500 font-bold uppercase">Processos</span>
                <div className="text-xl font-black text-slate-900 mt-0.5">{processos.length}</div>
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-500 font-bold uppercase">Sequenciais</span>
                <div className="text-xl font-black text-slate-900 mt-0.5">{sequenciais.length}</div>
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-500 font-bold uppercase">Cofre de Senhas</span>
                <div className="text-xl font-black text-slate-900 mt-0.5">{credenciais.length}</div>
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-200 col-span-2 sm:col-span-1">
                <span className="text-[10px] text-slate-500 font-bold uppercase">Prazos & SLA</span>
                <div className="text-xl font-black text-slate-900 mt-0.5">{prazosSLA.length}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          PASSO 2: UPLOAD E MAPEAMENTO ISOLADO
         ========================================================================= */}
      {etapaWizard === 'passo2_upload' && opcaoAtual && (
        <div className="space-y-6">
          {/* Barra Superior do Passo 2: Voltar + Stepper + Download do Modelo */}
          <div className="bg-white p-4.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center space-x-3">
              <button
                type="button"
                onClick={voltarParaPasso1}
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Trocar tipo de planilha</span>
              </button>

              <div className="hidden sm:flex items-center space-x-1.5 text-xs text-slate-500">
                <span className="font-semibold text-slate-400">Passo 1</span>
                <span>→</span>
                <span className="font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded-md">
                  Passo 2: Upload de {opcaoAtual.titulo}
                </span>
              </div>
            </div>

            <button
              onClick={() => handleBaixarModelo(opcaoAtual.id)}
              className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center space-x-1.5 cursor-pointer bg-emerald-50 hover:bg-emerald-100/80 px-3 py-1.5 rounded-xl border border-emerald-200 transition"
              title="Baixar planilha modelo com as colunas oficiais"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Baixar Planilha Modelo (.CSV)</span>
            </button>
          </div>

          {/* Aviso Específico Solicitado pelo Usuário */}
          <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                <Info className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-black text-blue-950">{opcaoAtual.avisoUpload}</h4>
                <p className="text-xs text-blue-800 mt-0.5">{opcaoAtual.descricaoTabela}</p>
              </div>
            </div>

            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-blue-200/80 text-blue-900 border border-blue-300 self-start sm:self-auto">
              Gravação 100% Isolada
            </span>
          </div>

          {/* Painel de Colunas Esperadas Antes do Envio */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <label className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center">
                <Table className="w-4 h-4 text-emerald-600 mr-1.5" />
                Colunas Esperadas pelo Sistema ({opcaoAtual.colunasEsperadas.length} colunas):
              </label>
              <span className="text-[11px] text-slate-500">
                Tolerância a maiúsculas, minúsculas, acentos e espaços extras
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 pt-1">
              {opcaoAtual.colunasEsperadas.map((col, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-slate-900 truncate">
                      {col.nome}
                    </span>
                    {col.obrigatorio && (
                      <span className="text-[9px] font-extrabold uppercase px-1 rounded bg-rose-100 text-rose-700">
                        Obrigatório
                      </span>
                    )}
                  </div>
                  {col.descricao && (
                    <span className="text-[10px] text-slate-500 mt-1 line-clamp-1">
                      {col.descricao}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Área de Upload com Drag & Drop */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`p-8 rounded-2xl border-2 border-dashed transition-all cursor-pointer flex flex-col items-center justify-center text-center ${
              isDragging
                ? 'border-emerald-500 bg-emerald-50/60 ring-4 ring-emerald-500/20'
                : 'border-slate-300 hover:border-emerald-500 bg-white hover:bg-slate-50/50 shadow-xs'
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".xlsx,.xls,.csv"
              className="hidden"
            />

            <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 mb-3 shadow-inner">
              <UploadCloud className="w-8 h-8" />
            </div>

            <h3 className="text-base font-extrabold text-slate-900">
              Arraste e solte o arquivo da planilha ({opcaoAtual.titulo})
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-md">
              Formatos aceitos: <strong>.xlsx</strong>, <strong>.xls</strong> ou <strong>.csv</strong>.
              O leitor identificará automaticamente a aba correta e processará as colunas.
            </p>

            {nomeArquivo && (
              <div className="mt-4 px-3.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900 flex items-center space-x-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span>{nomeArquivo}</span>
                <span className="text-emerald-600 font-normal">({tamanhoArquivo})</span>
              </div>
            )}
          </div>

          {/* Seletor de Abas se Múltiplas Abas Forem Detectadas */}
          {abasDisponiveis.length > 1 && (
            <div className="bg-white p-4.5 rounded-2xl border border-slate-200 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center">
                  <Table className="w-4 h-4 text-emerald-600 mr-1.5" />
                  Múltiplas Abas Detectadas no Arquivo ({abasDisponiveis.length} abas):
                </label>
                <span className="text-xs text-slate-500">
                  Aba ativa: <strong className="text-emerald-700">{abaSelecionada}</strong>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {abasDisponiveis.map((aba) => (
                  <button
                    key={aba}
                    type="button"
                    onClick={() => trocarAba(aba)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center space-x-1.5 ${
                      abaSelecionada === aba
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                    }`}
                  >
                    <span>{aba}</span>
                    {abaSelecionada === aba && <CheckCircle2 className="w-3.5 h-3.5" />}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* =========================================================================
              PASSO 3: PRÉVIA DOS DADOS E CONFIRMAÇÃO NO BANCO
             ========================================================================= */}
          {resultadoParse && (() => {
            const totalCampos = statusMapeamentos.length;
            const total100 = statusMapeamentos.filter((s) => s.porcentagemConfianca === 100).length;
            const colunasFora = statusMapeamentos.filter((s) => s.porcentagemConfianca < 100);
            const conformidade = totalCampos > 0 ? Math.round((total100 / totalCampos) * 100) : 100;
            const obrigatoriasPendentes = statusMapeamentos.filter((s) => s.obrigatorio && !s.colunaSelecionada);
            const totalObrigatorias = statusMapeamentos.filter((s) => s.obrigatorio).length;

            const colunasEmUso = new Set(
              Object.entries(mapeamentoCustomizado)
                .filter(([_, v]) => Boolean(v))
                .map(([_, v]) => v)
            );

            const camposFiltrados = statusMapeamentos.filter((s) => {
              if (filtroConferencia === 'fora_padrao') return s.porcentagemConfianca < 100;
              if (filtroConferencia === 'obrigatorias') return s.obrigatorio;
              return true;
            });

            return (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                      Leitura Concluída • Aba: {resultadoParse.abaLida || 'Principal'}
                    </span>
                    <span className="text-xs text-slate-500 font-medium">
                      {resultadoParse.dadosValidos.length} de {resultadoParse.totalLinhasLidas} linhas válidas
                    </span>
                  </div>
                  <h3 className="text-lg font-black text-slate-900 mt-1">
                    Prévia das Primeiras Linhas (Conferência de Mapeamento)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Confira se as colunas estão corretas antes de salvar definitivamente no banco de dados.
                  </p>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => {
                      setResultadoParse(null);
                      setNomeArquivo('');
                      setBufferArquivo(null);
                    }}
                    className="px-3.5 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={() => handleConfirmarImportacao()}
                    className={`px-5 py-2.5 rounded-xl text-white text-xs font-extrabold flex items-center space-x-1.5 transition cursor-pointer shadow-md active:scale-95 ${
                      mapeamentoValidado || colunasFora.length === 0
                        ? 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-700/20'
                        : 'bg-amber-600 hover:bg-amber-500 shadow-amber-700/20 ring-2 ring-amber-300'
                    }`}
                  >
                    {mapeamentoValidado || colunasFora.length === 0 ? (
                      <CheckCheck className="w-4 h-4 text-emerald-100" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-100" />
                    )}
                    <span>
                      {mapeamentoValidado || colunasFora.length === 0
                        ? `Confirmar e Salvar no Banco (${opcaoAtual.tabelaAlvo})`
                        : `Conferir e Salvar no Banco (${colunasFora.length} fora do padrão)`}
                    </span>
                  </button>
                </div>
              </div>

              {/* =========================================================================
                  CONFERÊNCIA E VALIDAÇÃO DE COLUNAS FORA DO PADRÃO (ANTES DE SALVAR)
                 ========================================================================= */}
              <div className="space-y-4">
                    {/* Banner de Status de Reconhecimento e Conformidade */}
                    <div
                      className={`p-4 rounded-2xl border transition-all ${
                        colunasFora.length > 0
                          ? 'bg-amber-50/90 border-amber-300 text-amber-900'
                          : 'bg-emerald-50/80 border-emerald-300 text-emerald-950'
                      }`}
                    >
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div className="flex items-start space-x-3">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                              colunasFora.length > 0
                                ? 'bg-amber-500 text-white'
                                : 'bg-emerald-600 text-white'
                            }`}
                          >
                            {colunasFora.length > 0 ? (
                              <AlertTriangle className="w-5 h-5" />
                            ) : (
                              <CheckCheck className="w-5 h-5" />
                            )}
                          </div>

                          <div>
                            <div className="flex items-center space-x-2">
                              <h4 className="text-sm font-black">
                                {colunasFora.length > 0
                                  ? `Atenção: ${colunasFora.length} coluna(s) fora do padrão oficial (Conferência Recomendada)`
                                  : 'Conformidade de Colunas: 100% no Padrão Oficial'}
                              </h4>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                                  colunasFora.length > 0
                                    ? 'bg-amber-200 text-amber-950 border border-amber-300'
                                    : 'bg-emerald-200 text-emerald-950 border border-emerald-300'
                                }`}
                              >
                                {conformidade}% no padrão
                              </span>
                              {mapeamentoValidado && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-emerald-200 text-emerald-900 border border-emerald-300">
                                  ✓ Validado pelo Usuário
                                </span>
                              )}
                            </div>

                            <p className="text-xs mt-1 leading-relaxed opacity-90">
                              {colunasFora.length > 0
                                ? 'Algumas colunas da sua planilha possuem nomes diferentes do padrão ou não foram mapeadas automaticamente. Ajuste na tela abaixo antes de confirmar o salvamento.'
                                : 'Todas as colunas necessárias foram reconhecidas com correspondência exata. Se desejar personalizar o mapeamento de algum campo, use a tela de conferência.'}
                            </p>

                            {obrigatoriasPendentes.length > 0 && (
                              <div className="mt-2 text-xs font-bold text-rose-700 flex items-center space-x-1">
                                <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                <span>
                                  Pendente(s) obrigatória(s):{' '}
                                  {obrigatoriasPendentes.map((o) => o.campoLabel).join(', ')}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Botão para alternar a Tela de Conferência */}
                        <div className="flex items-center space-x-2 shrink-0 self-end md:self-center">
                          <button
                            type="button"
                            onClick={() => setPainelMapeamentoAberto(!painelMapeamentoAberto)}
                            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition cursor-pointer shadow-xs active:scale-95 ${
                              colunasFora.length > 0
                                ? 'bg-amber-600 hover:bg-amber-700 text-white'
                                : 'bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300'
                            }`}
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            <span>
                              {painelMapeamentoAberto
                                ? 'Ocultar Conferência de Colunas'
                                : colunasFora.length > 0
                                ? `Ajustar Colunas (${colunasFora.length} pendentes)`
                                : 'Conferir / Ajustar Mapeamento'}
                            </span>
                            {painelMapeamentoAberto ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Tela / Painel de Conferência e Validação de Colunas */}
                    {painelMapeamentoAberto && (
                      <div className="bg-slate-50/90 border-2 border-slate-300/80 rounded-2xl p-5 space-y-4 shadow-sm">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
                          <div>
                            <div className="flex items-center space-x-2">
                              <span className="p-1.5 rounded-lg bg-emerald-600 text-white">
                                <SlidersHorizontal className="w-4 h-4" />
                              </span>
                              <h4 className="text-sm font-black text-slate-900">
                                Tela de Conferência e Validação de Colunas (De-Para)
                              </h4>
                              {mapeamentoValidado ? (
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                  ✓ Validado
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-200">
                                  Requer Validação
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                              Selecione qual coluna do seu arquivo corresponde a cada campo do sistema.
                              Amostras reais das primeiras linhas da sua planilha são exibidas para conferência visual.
                            </p>
                          </div>

                          <div className="flex items-center space-x-2 shrink-0">
                            <button
                              type="button"
                              onClick={handleRestaurarMapeamentoAutomatico}
                              className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 transition cursor-pointer flex items-center space-x-1"
                              title="Restaurar identificação automática original por sinônimos"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Restaurar Padrão</span>
                            </button>

                            <button
                              type="button"
                              onClick={handleAplicarMapeamento}
                              className="px-4 py-1.5 rounded-xl text-xs font-extrabold text-white bg-emerald-600 hover:bg-emerald-500 transition cursor-pointer flex items-center space-x-1.5 shadow-sm active:scale-95"
                              title="Validar o mapeamento atual e recalcular a prévia de dados"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>Validar e Recalcular</span>
                            </button>
                          </div>
                        </div>

                        {/* Barra de Filtros Rápidos da Tabela de Conferência */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 pb-1">
                          <div className="flex items-center space-x-1.5">
                            <span className="text-[11px] font-bold text-slate-500 flex items-center mr-1">
                              <Filter className="w-3 h-3 mr-1" />
                              Filtrar campos:
                            </span>

                            <button
                              type="button"
                              onClick={() => setFiltroConferencia('todas')}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                                filtroConferencia === 'todas'
                                  ? 'bg-slate-800 text-white shadow-2xs'
                                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                              }`}
                            >
                              Todas as Colunas ({totalCampos})
                            </button>

                            <button
                              type="button"
                              onClick={() => setFiltroConferencia('fora_padrao')}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer flex items-center space-x-1 ${
                                filtroConferencia === 'fora_padrao'
                                  ? 'bg-amber-600 text-white shadow-2xs'
                                  : 'bg-white text-amber-800 hover:bg-amber-50 border border-amber-300'
                              }`}
                            >
                              <span>⚠️ Fora do Padrão</span>
                              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-100 text-amber-900 font-extrabold">
                                {colunasFora.length}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setFiltroConferencia('obrigatorias')}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer flex items-center space-x-1 ${
                                filtroConferencia === 'obrigatorias'
                                  ? 'bg-rose-600 text-white shadow-2xs'
                                  : 'bg-white text-rose-800 hover:bg-rose-50 border border-rose-300'
                              }`}
                            >
                              <span>Obrigatórias</span>
                              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-rose-100 text-rose-900 font-extrabold">
                                {totalObrigatorias}
                              </span>
                            </button>
                          </div>

                          <div className="text-[11px] text-slate-500">
                            Exibindo <strong>{camposFiltrados.length}</strong> de <strong>{totalCampos}</strong> campos
                          </div>
                        </div>

                        {/* Tabela de Mapeamento Interativo de Colunas */}
                        <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
                          <div className="overflow-x-auto max-h-96">
                            <table className="min-w-full text-left text-xs divide-y divide-slate-200">
                              <thead className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px] tracking-wider sticky top-0 z-10">
                                <tr>
                                  <th className="py-2.5 px-3">Campo no Sistema</th>
                                  <th className="py-2.5 px-3">Status no Padrão</th>
                                  <th className="py-2.5 px-3">Coluna na sua Planilha (Seletor)</th>
                                  <th className="py-2.5 px-3">Amostras Reais da Planilha</th>
                                </tr>
                              </thead>

                              <tbody className="divide-y divide-slate-100">
                                {camposFiltrados.length === 0 ? (
                                  <tr>
                                    <td colSpan={4} className="py-6 text-center text-xs text-slate-500">
                                      Nenhum campo encontrado para o filtro selecionado.
                                    </td>
                                  </tr>
                                ) : (
                                  camposFiltrados.map((s) => {
                                    const isManual = s.nivelCorrespondencia === 'manual';
                                    const is100 = s.porcentagemConfianca === 100;
                                    const isAprox = s.nivelCorrespondencia === 'aproximado';
                                    const isNaoEncontrado = !s.colunaSelecionada;

                                    return (
                                      <tr
                                        key={s.campoId}
                                        className={`transition-colors hover:bg-slate-50/80 ${
                                          s.obrigatorio && isNaoEncontrado
                                            ? 'bg-rose-50/40'
                                            : !is100
                                            ? 'bg-amber-50/20'
                                            : ''
                                        }`}
                                      >
                                        {/* Coluna 1: Campo no Sistema */}
                                        <td className="py-2.5 px-3 align-middle">
                                          <div className="flex flex-col">
                                            <div className="flex items-center space-x-1.5">
                                              <span className="font-bold text-slate-900 text-xs">
                                                {s.campoLabel}
                                              </span>
                                              {s.obrigatorio ? (
                                                <span className="px-1.5 py-0.2 rounded text-[9px] font-extrabold uppercase bg-rose-100 text-rose-700 border border-rose-200">
                                                  Obrigatório
                                                </span>
                                              ) : (
                                                <span className="px-1.5 py-0.2 rounded text-[9px] font-medium bg-slate-100 text-slate-500">
                                                  Opcional
                                                </span>
                                              )}
                                            </div>
                                            {s.descricao && (
                                              <span className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">
                                                {s.descricao}
                                              </span>
                                            )}
                                          </div>
                                        </td>

                                        {/* Coluna 2: Status da Correspondência */}
                                        <td className="py-2.5 px-3 align-middle whitespace-nowrap">
                                          {isManual ? (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                                              🔵 Ajuste Manual
                                            </span>
                                          ) : is100 ? (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                              🟢 100% no Padrão
                                            </span>
                                          ) : isAprox ? (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                              🟡 Fora do Padrão (Sugestão)
                                            </span>
                                          ) : (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                                              🔴 Fora do Padrão (Não Encontrado)
                                            </span>
                                          )}
                                        </td>

                                        {/* Coluna 3: Seletor de Coluna da Planilha */}
                                        <td className="py-2 px-3 align-middle">
                                          <div className="space-y-1">
                                            <select
                                              value={s.colunaSelecionada}
                                              onChange={(e) =>
                                                handleAlterarMapeamentoColuna(s.campoId, e.target.value)
                                              }
                                              className={`w-full text-xs font-medium py-1 px-2 rounded-lg border focus:outline-none focus:ring-2 transition ${
                                                isNaoEncontrado && s.obrigatorio
                                                  ? 'border-rose-400 bg-rose-50/50 text-rose-900 focus:ring-rose-400'
                                                  : is100
                                                  ? 'border-emerald-300 bg-emerald-50/30 text-slate-800 focus:ring-emerald-400'
                                                  : 'border-amber-300 bg-amber-50/30 text-slate-800 focus:ring-amber-400'
                                              }`}
                                            >
                                              <option value="">(Não mapear / Deixar vazio)</option>
                                              {colunasDetectadas.map((col) => {
                                                const emUso = colunasEmUso.has(col) && col !== s.colunaSelecionada;
                                                return (
                                                  <option key={col} value={col}>
                                                    Coluna: {col} {emUso ? '(já vinculada)' : ''}
                                                  </option>
                                                );
                                              })}
                                            </select>

                                            {/* Sugestões Rápidas de Associação */}
                                            {s.sugestoesPossiveis &&
                                              s.sugestoesPossiveis.length > 0 &&
                                              s.porcentagemConfianca < 100 && (
                                                <div className="flex flex-wrap items-center gap-1 pt-0.5">
                                                  <span className="text-[10px] text-slate-400 font-semibold">
                                                    Sugestão:
                                                  </span>
                                                  {s.sugestoesPossiveis.map((sug) => (
                                                    <button
                                                      key={sug}
                                                      type="button"
                                                      onClick={() =>
                                                        handleAlterarMapeamentoColuna(s.campoId, sug)
                                                      }
                                                      className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition cursor-pointer"
                                                      title={`Vincular este campo à coluna "${sug}"`}
                                                    >
                                                      + {sug}
                                                    </button>
                                                  ))}
                                                </div>
                                              )}
                                          </div>
                                        </td>

                                        {/* Coluna 4: Amostras Reais da Planilha */}
                                        <td className="py-2 px-3 align-middle">
                                          {s.amostrasValores && s.amostrasValores.length > 0 ? (
                                            <div className="flex flex-wrap items-center gap-1 max-w-[260px]">
                                              {s.amostrasValores.map((amostra, idx) => (
                                                <span
                                                  key={idx}
                                                  className="font-mono text-[10px] text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 truncate max-w-[150px]"
                                                  title={`Amostra da linha ${idx + 1}: ${amostra}`}
                                                >
                                                  <strong className="text-slate-400 font-normal">#{idx + 1}:</strong>{' '}
                                                  {amostra}
                                                </span>
                                              ))}
                                            </div>
                                          ) : s.exemploValor ? (
                                            <span
                                              className="font-mono text-[11px] text-slate-800 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200 block truncate max-w-[220px]"
                                              title={s.exemploValor}
                                            >
                                              {s.exemploValor}
                                            </span>
                                          ) : (
                                            <span className="text-slate-400 italic text-[11px]">
                                              — Sem dados na amostra
                                            </span>
                                          )}
                                        </td>
                                      </tr>
                                    );
                                  })
                                )}
                              </tbody>
                            </table>
                          </div>

                          <div className="bg-slate-50 px-4 py-2.5 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-600 gap-2">
                            <div className="flex items-center space-x-2">
                              <span>
                                Total de campos: <strong>{totalCampos}</strong> • Colunas no arquivo:{' '}
                                <strong>{colunasDetectadas.length}</strong>
                              </span>
                              {mapeamentoValidado ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                  <CheckCheck className="w-3 h-3 mr-1" />
                                  Mapeamento Validado
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                  <AlertTriangle className="w-3 h-3 mr-1" />
                                  Alterações Pendentes
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={handleAplicarMapeamento}
                              className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs cursor-pointer transition shadow-xs flex items-center space-x-1.5 active:scale-95"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>Validar Mapeamento e Atualizar Prévia</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

              {/* Opções de Duplicidade */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                <div className="flex items-center space-x-2">
                  <Info className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>
                    <strong>Tratamento de Duplicidades:</strong> Caso o registro já conste no sistema:
                  </span>
                </div>

                <div className="flex items-center space-x-3 shrink-0">
                  <label className="flex items-center space-x-1.5 cursor-pointer font-medium">
                    <input
                      type="radio"
                      name="duplicidade"
                      checked={modoDuplicado === 'substituir'}
                      onChange={() => setModoDuplicado('substituir')}
                      className="text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Atualizar existentes</span>
                  </label>
                  <label className="flex items-center space-x-1.5 cursor-pointer font-medium">
                    <input
                      type="radio"
                      name="duplicidade"
                      checked={modoDuplicado === 'ignorar'}
                      onChange={() => setModoDuplicado('ignorar')}
                      className="text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Ignorar duplicados</span>
                  </label>
                </div>
              </div>

              {/* Erros Encontrados se Houver */}
              {resultadoParse.erros.length > 0 && (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-2">
                  <div className="flex items-center text-xs font-bold text-rose-800">
                    <AlertCircle className="w-4 h-4 mr-1.5 text-rose-600 shrink-0" />
                    <span>Linhas ignoradas por ausência de dados obrigatórios ({resultadoParse.erros.length}):</span>
                  </div>
                  <div className="max-h-32 overflow-y-auto space-y-1 text-xs text-rose-700 divide-y divide-rose-100">
                    {resultadoParse.erros.map((err, i) => (
                      <div key={i} className="pt-1 flex items-start justify-between">
                        <span>
                          <strong>Linha {err.linha}:</strong> {err.campo} — {err.mensagem}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Avisos de Sanitização Automática */}
              {resultadoParse.avisos.length > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-1">
                  <div className="font-bold flex items-center">
                    <AlertTriangle className="w-3.5 h-3.5 mr-1 text-amber-600" />
                    <span>Ajustes Automáticos Aplicados:</span>
                  </div>
                  <ul className="list-disc pl-5 space-y-0.5 text-amber-700">
                    {resultadoParse.avisos.slice(0, 3).map((aviso, i) => (
                      <li key={i}>{aviso}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Tabela de Prévia das Primeiras 3 a 5 Linhas Lidas */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-50 px-4 py-2 border-b border-slate-200 text-[11px] font-bold text-slate-700 flex items-center justify-between">
                  <span>Prévia das primeiras linhas lidas:</span>
                  <span className="text-slate-400 font-normal">Exibindo primeiras linhas</span>
                </div>

                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-xs divide-y divide-slate-200">
                    <thead className="bg-slate-50/50 text-slate-500 font-bold uppercase text-[10px]">
                      {tipoSelecionado === 'contratos' && (
                        <tr>
                          <th className="py-2.5 px-3 leading-tight">
                            <span className="block">CONTRATO /</span>
                            <span className="block text-slate-500 font-semibold text-[10px]">PASTA</span>
                          </th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3">Empresa</th>
                          <th className="py-2.5 px-3">Processos (Origem)</th>
                          <th className="py-2.5 px-3">Vigência Anual / Global</th>
                          <th className="py-2.5 px-3">Semáforo Atual</th>
                          <th className="py-2.5 px-3 text-right">Valor Mensal</th>
                          <th className="py-2.5 px-3 text-right">Valor Anual</th>
                          <th className="py-2.5 px-3">Fiscal</th>
                        </tr>
                      )}

                      {tipoSelecionado === 'cofre_senhas' && (
                        <tr>
                          <th className="py-2.5 px-3">Empresa / Sistema</th>
                          <th className="py-2.5 px-3">Link / Portal</th>
                          <th className="py-2.5 px-3">Login / Usuário</th>
                          <th className="py-2.5 px-3">Senha (Protegida)</th>
                        </tr>
                      )}

                      {(tipoSelecionado === 'processos_sequenciais' || tipoSelecionado === 'processos') && (
                        <tr>
                          <th className="py-2.5 px-3">Nº Processo</th>
                          <th className="py-2.5 px-3">Exercício</th>
                          <th className="py-2.5 px-3">Objeto Resumido</th>
                          <th className="py-2.5 px-3">Responsável</th>
                          <th className="py-2.5 px-3">Modalidade</th>
                          <th className="py-2.5 px-3">Previsão</th>
                          <th className="py-2.5 px-3">Sequencial</th>
                        </tr>
                      )}

                      {tipoSelecionado === 'prazos_sla' && (
                        <tr>
                          <th className="py-2.5 px-3">Nº Processo / Demanda</th>
                          <th className="py-2.5 px-3">Objeto</th>
                          <th className="py-2.5 px-3">Responsável</th>
                          <th className="py-2.5 px-3">Data Entrada</th>
                          <th className="py-2.5 px-3">Previsão</th>
                          <th className="py-2.5 px-3">Conclusão Real</th>
                          <th className="py-2.5 px-3">Dias Úteis</th>
                          <th className="py-2.5 px-3">Status SLA</th>
                        </tr>
                      )}
                    </thead>

                    <tbody className="divide-y divide-slate-100">
                      {/* Renderização da Prévia de Contratos */}
                      {tipoSelecionado === 'contratos' &&
                        (resultadoParse.dadosValidos as Contrato[]).slice(0, 5).map((item, idx) => {
                          const sem = obterSemaforoContrato(item.fimVigencia);
                          return (
                            <tr key={idx} className="hover:bg-slate-50">
                              <td className="py-2 px-3">
                                <div className="font-extrabold text-slate-900">{item.numeroContrato}</div>
                                <div className="text-[10px] text-slate-400 font-mono">Pasta: {item.numeroPasta}</div>
                              </td>
                              <td className="py-2 px-3">
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                                  {item.status}
                                </span>
                              </td>
                              <td className="py-2 px-3">
                                <div className="font-semibold text-slate-800">{item.fornecedor}</div>
                              </td>
                              <td className="py-2 px-3 whitespace-pre-line text-slate-600 font-mono text-[11px]">
                                {item.processoOrigem}
                              </td>
                              <td className="py-2 px-3 font-mono">
                                <div className="text-slate-900 font-bold">
                                  Anual: {formatarDataBR(item.fimVigenciaAnual || item.fimVigencia)}
                                </div>
                                {item.fimVigenciaGlobal && (
                                  <div className="text-[10px] text-slate-500">
                                    Global: {formatarDataBR(item.fimVigenciaGlobal)}
                                  </div>
                                )}
                              </td>
                              <td className="py-2 px-3">
                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${sem.badgeClass}`}>
                                  {sem.label}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-right font-medium text-slate-700">
                                {formatarMoeda(item.valorMensal)}
                              </td>
                              <td className="py-2 px-3 text-right font-bold text-slate-900">
                                {formatarMoeda(item.valorAnual)}
                              </td>
                              <td className="py-2 px-3 text-slate-600">{item.fiscalContrato}</td>
                            </tr>
                          );
                        })}

                      {/* Renderização da Prévia de Cofre de Senhas */}
                      {tipoSelecionado === 'cofre_senhas' &&
                        (resultadoParse.dadosValidos as CredencialAcesso[]).slice(0, 5).map((item, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="py-2 px-3 font-bold text-slate-900">
                              {item.empresa || item.sistema}
                            </td>
                            <td className="py-2 px-3 text-slate-600 truncate max-w-[200px]">
                              {item.link ? (
                                <span className="text-emerald-700 font-medium">{item.link}</span>
                              ) : (
                                <span className="text-slate-400 italic">Sem link</span>
                              )}
                            </td>
                            <td className="py-2 px-3 font-mono font-medium text-slate-800">{item.login}</td>
                            <td className="py-2 px-3 font-mono text-slate-400">••••••••</td>
                          </tr>
                        ))}

                      {/* Renderização da Prévia de Processos & Sequenciais */}
                      {(tipoSelecionado === 'processos_sequenciais' || tipoSelecionado === 'processos') &&
                        (resultadoParse.dadosValidos as ItemProcessoSequencial[])
                          .slice(0, 5)
                          .map((item, idx) => {
                            const proc = item.processo;
                            const itemSeq = item.sequencial;

                            return (
                              <tr key={idx} className="hover:bg-slate-50">
                                <td className="py-2 px-3 font-bold text-slate-900">{proc.numeroProcesso}</td>
                                <td className="py-2 px-3 font-mono text-slate-600">{proc.exercicio}</td>
                                <td className="py-2 px-3 max-w-[250px] truncate text-slate-800">
                                  {proc.objetoResumido}
                                </td>
                                <td className="py-2 px-3 text-slate-600">{proc.responsavel}</td>
                                <td className="py-2 px-3">
                                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold text-[10px]">
                                    {proc.modalidade}
                                  </span>
                                </td>
                                <td className="py-2 px-3 font-mono text-slate-600">
                                  {formatarDataBR(proc.dataPrevistaConclusao)}
                                </td>
                                <td className="py-2 px-3">
                                  {itemSeq ? (
                                    <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold font-mono text-[10px]">
                                      {itemSeq.codigoFormatado}
                                    </span>
                                  ) : (
                                    <span className="text-slate-400 italic text-[11px]">Sem ordem associada</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}

                      {/* Renderização da Prévia de Prazos & SLA */}
                      {tipoSelecionado === 'prazos_sla' &&
                        (resultadoParse.dadosValidos as PrazoSLARegistro[]).slice(0, 5).map((sla, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="py-2 px-3 font-bold text-slate-900">{sla.numeroProcesso}</td>
                            <td className="py-2 px-3 max-w-[200px] truncate">{sla.objeto}</td>
                            <td className="py-2 px-3">{sla.responsavel}</td>
                            <td className="py-2 px-3 font-mono">{formatarDataBR(sla.dataRecebimento)}</td>
                            <td className="py-2 px-3 font-mono">{formatarDataBR(sla.dataPrevistaConclusao)}</td>
                            <td className="py-2 px-3 font-mono">
                              {sla.dataRealConclusao ? formatarDataBR(sla.dataRealConclusao) : '—'}
                            </td>
                            <td className="py-2 px-3 font-mono font-bold">{sla.tempoGastoDiasUteis} dias</td>
                            <td className="py-2 px-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  sla.statusEntrega === 'Dentro do Prazo'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : sla.statusEntrega === 'Com Atraso'
                                      ? 'bg-rose-100 text-rose-800'
                                      : 'bg-blue-100 text-blue-800'
                                }`}
                              >
                                {sla.statusEntrega}
                              </span>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Barra de Ações Inferior para Conferência e Salvamento Rápido */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/90 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-2xs">
                <div className="flex items-center space-x-2.5 text-xs text-slate-600">
                  <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <Info className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-slate-900 block">Prévia conferida?</span>
                    <span className="text-[11px] text-slate-500">
                      Os dados da prévia serão salvos na tabela:{' '}
                      <strong className="text-slate-800 font-mono">{opcaoAtual.tabelaAlvo}</strong>.
                    </span>
                  </div>
                </div>

                <div className="flex items-center space-x-2 self-end sm:self-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setPainelMapeamentoAberto(true);
                      window.scrollTo({ top: 350, behavior: 'smooth' });
                    }}
                    className="px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 transition cursor-pointer flex items-center space-x-1.5 shadow-2xs"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Rever Mapeamento de Colunas</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleConfirmarImportacao()}
                    className={`px-5 py-2.5 rounded-xl text-white text-xs font-extrabold flex items-center space-x-1.5 transition cursor-pointer shadow-md active:scale-95 ${
                      mapeamentoValidado || statusMapeamentos.every((s) => s.porcentagemConfianca === 100)
                        ? 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-700/20'
                        : 'bg-amber-600 hover:bg-amber-500 shadow-amber-700/20 ring-2 ring-amber-300'
                    }`}
                  >
                    <CheckCheck className="w-4 h-4" />
                    <span>Confirmar e Salvar no Banco ({opcaoAtual.tabelaAlvo})</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
        </div>
      )}

      {/* =========================================================================
          FEEDBACK FINAL: SUCESSO DA CARGA (PASSO 3 / CONCLUSÃO)
         ========================================================================= */}
      {etapaWizard === 'passo3_sucesso' && resumoSucesso && (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm space-y-6 text-center max-w-2xl mx-auto">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
            <Check className="w-8 h-8 stroke-[3]" />
          </div>

          <div className="space-y-2">
            <span className="px-3 py-1 rounded-full text-xs font-black bg-emerald-100 text-emerald-800 uppercase tracking-wider">
              Carga Concluída com Sucesso
            </span>
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">
              Dados Integrados ao SIGCOP!
            </h2>
            <p className="text-sm font-semibold text-emerald-800 bg-emerald-50 p-3 rounded-xl border border-emerald-200 max-w-lg mx-auto">
              {resumoSucesso.texto}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1 text-left max-w-md mx-auto">
            <div className="flex justify-between">
              <span className="text-slate-500">Planilha processada:</span>
              <strong className="text-slate-900">{resumoSucesso.tipoTitulo}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Tabela de destino:</span>
              <strong className="text-slate-900 font-mono">{resumoSucesso.tabela}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Semáforos e alertas:</span>
              <strong className="text-emerald-700">Atualizados em tempo real</strong>
            </div>
          </div>

          {/* Botão de Retorno Solicitado: "Importar outra planilha" */}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={voltarParaPasso1}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs transition cursor-pointer shadow-md flex items-center justify-center space-x-2 active:scale-95"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Importar outra planilha</span>
            </button>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL DE CONFERÊNCIA E VALIDAÇÃO PENDENTE DE COLUNAS FORA DO PADRÃO
         ========================================================================= */}
      {modalConferenciaPendente && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-100 flex items-center justify-center text-amber-600 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    Conferência de Mapeamento Necessária
                  </h3>
                  <p className="text-xs text-slate-500">
                    Colunas fora do padrão oficial detectadas
                  </p>
                </div>
              </div>
              <button
                onClick={() => setModalConferenciaPendente(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-600">
              <p className="leading-relaxed">
                Identificamos que{' '}
                <strong className="text-amber-950">
                  {statusMapeamentos.filter((s) => s.porcentagemConfianca < 100).length} coluna(s)
                </strong>{' '}
                da sua planilha possuem cabeçalhos diferentes do padrão oficial ou necessitam de validação.
              </p>

              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 space-y-2">
                <span className="font-bold text-[11px] uppercase tracking-wider block">
                  Colunas que necessitam de conferência:
                </span>
                <ul className="space-y-1.5 list-disc pl-4 text-xs">
                  {statusMapeamentos
                    .filter((s) => s.porcentagemConfianca < 100)
                    .map((col) => (
                      <li key={col.campoId}>
                        <strong>{col.campoLabel}:</strong>{' '}
                        {col.colunaSelecionada ? (
                          <span>
                            sugerido para coluna <code className="bg-amber-100 text-amber-950 px-1 py-0.2 rounded font-mono font-bold">"{col.colunaSelecionada}"</code>
                          </span>
                        ) : (
                          <span className="text-rose-700 font-bold">não mapeado / vazio</span>
                        )}
                      </li>
                    ))}
                </ul>
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed">
                Recomendamos conferir o mapeamento na tela com amostras reais dos dados antes de confirmar a gravação.
              </p>
            </div>

            <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setModalConferenciaPendente(false);
                  setPainelMapeamentoAberto(true);
                  setFiltroConferencia('fora_padrao');
                  window.scrollTo({ top: 350, behavior: 'smooth' });
                }}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-extrabold bg-amber-600 hover:bg-amber-500 text-white transition cursor-pointer shadow-md flex items-center justify-center space-x-1.5 active:scale-95"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Conferir e Ajustar Colunas Agora</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setModalConferenciaPendente(false);
                  setMapeamentoValidado(true);
                  handleConfirmarImportacao(true);
                }}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 border border-slate-200 transition cursor-pointer"
              >
                Validar Atual e Salvar no Banco
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL DE RESET CONTROLADO (LIMPEZA DE DADOS FICTÍCIOS / TRUNCATE)
         ========================================================================= */}
      {modalResetAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-lg bg-rose-100 flex items-center justify-center text-rose-600">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Confirmação de Limpeza / Truncate
                  </h3>
                  <p className="text-xs text-slate-500">Transição segura para dados reais</p>
                </div>
              </div>
              <button
                onClick={() => setModalResetAberto(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 mt-4 text-xs text-slate-600">
              <p>
                Esta operação executará uma limpeza controlada nas tabelas de dados selecionadas abaixo,
                removendo os registros demonstrativos (mockados) e preparando o banco para receber as
                planilhas oficiais do órgão.
              </p>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <span className="font-bold text-slate-800 uppercase text-[10px]">
                  Selecione as tabelas para limpar:
                </span>
                <label className="flex items-center space-x-2 cursor-pointer font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={opcoesReset.contratos}
                    onChange={(e) => setOpcoesReset({ ...opcoesReset, contratos: e.target.checked })}
                    className="rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Limpar Tabela de Contratos ({contratos.length} registros atuais)</span>
                </label>

                <label className="flex items-center space-x-2 cursor-pointer font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={opcoesReset.processos}
                    onChange={(e) => setOpcoesReset({ ...opcoesReset, processos: e.target.checked })}
                    className="rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Limpar Tabela de Processos & Demandas ({processos.length} registros atuais)</span>
                </label>

                <label className="flex items-center space-x-2 cursor-pointer font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={opcoesReset.sequenciais}
                    onChange={(e) => setOpcoesReset({ ...opcoesReset, sequenciais: e.target.checked })}
                    className="rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Limpar Tabela de Sequenciais Emitidos ({sequenciais.length} registros atuais)</span>
                </label>

                <label className="flex items-center space-x-2 cursor-pointer font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={opcoesReset.credenciais}
                    onChange={(e) => setOpcoesReset({ ...opcoesReset, credenciais: e.target.checked })}
                    className="rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Limpar Cofre de Senhas ({credenciais.length} credenciais atuais)</span>
                </label>

                <label className="flex items-center space-x-2 cursor-pointer font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={opcoesReset.prazosSLA}
                    onChange={(e) => setOpcoesReset({ ...opcoesReset, prazosSLA: e.target.checked })}
                    className="rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Limpar Tabela de Prazos & SLA ({prazosSLA.length} registros atuais)</span>
                </label>
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 flex items-start space-x-2 text-[11px]">
                <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Nota de Preservação:</strong> A estrutura do sistema, layout, dashboards e
                  as funções de alertas continuarão intactos. A qualquer momento você também pode
                  restaurar os exemplos pela tela de backup.
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 mt-4 flex items-center justify-end space-x-2">
              <button
                type="button"
                onClick={() => setModalResetAberto(false)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleExecutarReset}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white transition cursor-pointer shadow-md"
              >
                Confirmar Limpeza das Tabelas
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
