-- =============================================================================
-- SISTEMA INTEGRADO DE GESTÃO DE COMPRAS, PROCESSOS E CONTRATOS (SIGCOP)
-- DDL - VERSÃO SQLITE (EMBUTIDO / DESENVOLVIMENTO LOCAL)
-- =============================================================================

PRAGMA foreign_keys = ON;

-- 1. TABELA: processos
CREATE TABLE IF NOT EXISTS processos (
    id TEXT PRIMARY KEY,
    numero_processo TEXT NOT NULL UNIQUE,
    exercicio INTEGER NOT NULL,
    objeto_resumido TEXT NOT NULL,
    responsavel_fiscal TEXT NOT NULL,
    departamento_solicitante TEXT,
    modalidade TEXT NOT NULL CHECK (modalidade IN ('Pregão Eletrônico', 'Dispensa', 'Inexigibilidade', 'Concorrência', 'Termo de Adesão', 'Chamamento Público')),
    data_recebimento TEXT NOT NULL,          -- Formato ISO: YYYY-MM-DD
    data_prevista_conclusao TEXT NOT NULL,  -- Formato ISO: YYYY-MM-DD
    data_prevista_assinatura TEXT,
    data_real_conclusao TEXT,
    etapa_atual TEXT NOT NULL DEFAULT 'Elaboração ETP/TR',
    observacoes TEXT,
    criado_em TEXT DEFAULT (datetime('now', 'localtime'))
);

CREATE INDEX IF NOT EXISTS idx_processos_exercicio ON processos(exercicio);
CREATE INDEX IF NOT EXISTS idx_processos_etapa ON processos(etapa_atual);
CREATE INDEX IF NOT EXISTS idx_processos_datas ON processos(data_recebimento, data_prevista_conclusao);

-- 2. TABELA: historico_processo
CREATE TABLE IF NOT EXISTS historico_processo (
    id TEXT PRIMARY KEY,
    processo_id TEXT NOT NULL,
    etapa TEXT NOT NULL,
    servidor_responsavel TEXT NOT NULL,
    despacho_observacao TEXT NOT NULL,
    data_registro TEXT DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (processo_id) REFERENCES processos(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_historico_processo_id ON historico_processo(processo_id);

-- 3. TABELA: contratos
CREATE TABLE IF NOT EXISTS contratos (
    id TEXT PRIMARY KEY,
    status TEXT NOT NULL DEFAULT 'Ativo' CHECK (status IN ('Ativo', 'Inativo', 'Rescindido', 'Suspenso')),
    numero_pasta TEXT NOT NULL,
    numero_contrato TEXT NOT NULL,
    ano INTEGER NOT NULL,
    processo_origem_id TEXT,
    processo_origem_numero TEXT NOT NULL,
    tipo_contratacao TEXT NOT NULL CHECK (tipo_contratacao IN ('Pregão', 'Dispensa', 'Inexigibilidade', 'Termo de Adesão', 'Concorrência')),
    objeto TEXT NOT NULL,
    fornecedor_razao_social TEXT NOT NULL,
    fornecedor_cnpj TEXT NOT NULL,
    inicio_vigencia TEXT NOT NULL,          -- Formato: YYYY-MM-DD
    fim_vigencia TEXT NOT NULL,             -- Formato: YYYY-MM-DD
    duracao_meses INTEGER NOT NULL DEFAULT 12,
    valor_mensal REAL NOT NULL DEFAULT 0.0,
    valor_anual REAL NOT NULL DEFAULT 0.0,
    fiscal_contrato_titular TEXT NOT NULL,
    fiscal_contrato_substituto TEXT,
    observacoes TEXT,
    criado_em TEXT DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (processo_origem_id) REFERENCES processos(id) ON DELETE SET NULL,
    UNIQUE(numero_contrato, ano)
);

CREATE INDEX IF NOT EXISTS idx_contratos_fim_vigencia ON contratos(fim_vigencia);
CREATE INDEX IF NOT EXISTS idx_contratos_status ON contratos(status);

-- 4. TABELA: termos_aditivos
CREATE TABLE IF NOT EXISTS termos_aditivos (
    id TEXT PRIMARY KEY,
    contrato_id TEXT NOT NULL,
    numero_termo INTEGER NOT NULL,
    tipo_aditivo TEXT NOT NULL,
    novo_fim_vigencia TEXT,
    valor_aditivo REAL DEFAULT 0.0,
    data_assinatura TEXT NOT NULL,
    justificativa_legal TEXT NOT NULL,
    FOREIGN KEY (contrato_id) REFERENCES contratos(id) ON DELETE CASCADE
);

-- 5. TABELA: gerador_sequenciais
CREATE TABLE IF NOT EXISTS gerador_sequenciais (
    id TEXT PRIMARY KEY,
    tipo TEXT NOT NULL CHECK (tipo IN ('OC', 'OF', 'PA')),
    numero_sequencial INTEGER NOT NULL,
    ano INTEGER NOT NULL,
    codigo_formatado TEXT NOT NULL UNIQUE,
    processo_origem_id TEXT,
    contrato_origem_id TEXT,
    fornecedor_credor TEXT,
    unidade_destinataria TEXT,
    objeto_autorizacao TEXT NOT NULL,
    valor_total REAL,
    data_geracao TEXT DEFAULT (datetime('now', 'localtime')),
    servidor_emissor TEXT NOT NULL,
    observacoes TEXT,
    FOREIGN KEY (processo_origem_id) REFERENCES processos(id) ON DELETE SET NULL,
    FOREIGN KEY (contrato_origem_id) REFERENCES contratos(id) ON DELETE SET NULL,
    UNIQUE(tipo, ano, numero_sequencial)
);

CREATE INDEX IF NOT EXISTS idx_sequenciais_tipo_ano ON gerador_sequenciais(tipo, ano);

-- 6. TABELA: cofre_senhas
CREATE TABLE IF NOT EXISTS cofre_senhas (
    id TEXT PRIMARY KEY,
    sistema_portal TEXT NOT NULL,
    categoria TEXT NOT NULL,
    login_usuario TEXT NOT NULL,
    senha_hash_ou_segura TEXT NOT NULL,
    url_portal TEXT,
    servidor_responsavel TEXT NOT NULL,
    observacoes TEXT,
    atualizado_em TEXT DEFAULT (datetime('now', 'localtime'))
);

CREATE INDEX IF NOT EXISTS idx_cofre_categoria ON cofre_senhas(categoria);

-- 7. VIEW: Monitoramento de Vigência e Semáforo no SQLite
-- No SQLite, a diferença em dias corridos é calculada via julianday(fim_vigencia) - julianday('now')
CREATE VIEW IF NOT EXISTS vw_contratos_monitoramento AS
SELECT 
    c.*,
    CAST(julianday(c.fim_vigencia) - julianday('now', 'start of day') AS INTEGER) AS dias_restantes,
    CASE 
        WHEN (julianday(c.fim_vigencia) - julianday('now', 'start of day')) < 30 THEN 'vermelho'
        WHEN (julianday(c.fim_vigencia) - julianday('now', 'start of day')) <= 90 THEN 'amarelo'
        ELSE 'verde'
    END AS semaforo
FROM contratos c;


-- 8. TABELA: modalidades
CREATE TABLE IF NOT EXISTS modalidades (
    id TEXT PRIMARY KEY,
    nome TEXT NOT NULL UNIQUE,
    fundamento_legal TEXT,
    descricao TEXT,
    ativo INTEGER NOT NULL DEFAULT 1,
    criado_em TEXT DEFAULT (datetime('now', 'localtime'))
);

-- 9. TABELA: fornecedores (Estritamente Razão Social e CNPJ)
CREATE TABLE IF NOT EXISTS fornecedores (
    id TEXT PRIMARY KEY,
    razao_social TEXT NOT NULL,
    cnpj TEXT NOT NULL UNIQUE,
    criado_em TEXT DEFAULT (datetime('now', 'localtime'))
);

CREATE INDEX IF NOT EXISTS idx_fornecedores_cnpj ON fornecedores(cnpj);

-- 10. TABELA: fiscais_designados
CREATE TABLE IF NOT EXISTS fiscais_designados (
    id TEXT PRIMARY KEY,
    nome TEXT NOT NULL,
    cargo_matricula TEXT,
    departamento TEXT,
    email TEXT,
    telefone TEXT,
    ativo INTEGER NOT NULL DEFAULT 1,
    criado_em TEXT DEFAULT (datetime('now', 'localtime'))
);

CREATE INDEX IF NOT EXISTS idx_fiscais_nome ON fiscais_designados(nome);
