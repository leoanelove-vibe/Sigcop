-- =============================================================================
-- SISTEMA INTEGRADO DE GESTÃO DE COMPRAS, PROCESSOS E CONTRATOS (SIGCOP)
-- DDL - ESQUEMA RELACIONAL (POSTGRESQL & COMPATIBILIDADE SQL PADRÃO)
-- Em conformidade com a Lei nº 14.133/2021
-- =============================================================================

-- Habilita extensão para geração de UUIDs (opcional, padrão PostgreSQL)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================================================
-- 1. FUNÇÕES AUXILIARES DE REGRAS DE NEGÓCIO
-- =============================================================================

-- Função para cálculo de dias úteis entre duas datas (exclui Sábados e Domingos)
CREATE OR REPLACE FUNCTION fn_calcular_dias_uteis(
    p_data_inicio DATE, 
    p_data_fim DATE DEFAULT NULL
)
RETURNS INTEGER AS $$
DECLARE
    v_data_fim DATE;
    v_dias_uteis INTEGER;
BEGIN
    IF p_data_inicio IS NULL THEN
        RETURN 0;
    END IF;

    -- Se não houver data fim, considera a data atual (CURRENT_DATE)
    v_data_fim := COALESCE(p_data_fim, CURRENT_DATE);

    IF v_data_fim < p_data_inicio THEN
        RETURN 0;
    END IF;

    -- Conta apenas os dias em que ISODOW não é 6 (Sábado) nem 7 (Domingo)
    SELECT COUNT(*)
    INTO v_dias_uteis
    FROM generate_series(p_data_inicio, v_data_fim, INTERVAL '1 day') AS dia
    WHERE EXTRACT(ISODOW FROM dia) NOT IN (6, 7);

    RETURN v_dias_uteis;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Função para classificação semafórica do vencimento de contrato
-- Verde: > 90 dias
-- Amarelo: Entre 30 e 90 dias (Alerta de Prorrogação / Nova Licitação)
-- Vermelho: < 30 dias ou Vencido
CREATE OR REPLACE FUNCTION fn_obter_semaforo_contrato(
    p_fim_vigencia DATE
)
RETURNS VARCHAR(20) AS $$
DECLARE
    v_dias_restantes INTEGER;
BEGIN
    IF p_fim_vigencia IS NULL THEN
        RETURN 'indefinido';
    END IF;

    v_dias_restantes := p_fim_vigencia - CURRENT_DATE;

    IF v_dias_restantes < 30 THEN
        RETURN 'vermelho';
    ELSIF v_dias_restantes <= 90 THEN
        RETURN 'amarelo';
    ELSE
        RETURN 'verde';
    END IF;
END;
$$ LANGUAGE plpgsql STABLE;


-- =============================================================================
-- 2. TABELA: processos
-- Controle e unificação de processos de compras, demandas e licitações
-- =============================================================================
CREATE TABLE IF NOT EXISTS processos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    numero_processo VARCHAR(50) NOT NULL UNIQUE,          -- Ex: 'PA 042/2026'
    exercicio INTEGER NOT NULL,                           -- Ex: 2026
    objeto_resumido TEXT NOT NULL,
    responsavel_fiscal VARCHAR(150) NOT NULL,            -- Nome do Fiscal / Pregoeiro
    departamento_solicitante VARCHAR(150),                -- Ex: Secretaria de Saúde
    modalidade VARCHAR(50) NOT NULL CHECK (
        modalidade IN (
            'Pregão Eletrônico',
            'Dispensa',
            'Inexigibilidade',
            'Concorrência',
            'Termo de Adesão',
            'Chamamento Público'
        )
    ),
    data_recebimento DATE NOT NULL,
    data_prevista_conclusao DATE NOT NULL,
    data_prevista_assinatura DATE,
    data_real_conclusao DATE,
    etapa_atual VARCHAR(50) NOT NULL DEFAULT 'Elaboração ETP/TR' CHECK (
        etapa_atual IN (
            'Elaboração ETP/TR',
            'Pesquisa de Preços',
            'Parecer Jurídico',
            'Publicação de Edital',
            'Sessão Pública / Disputa',
            'Julgamento / Habilitação',
            'Adjudicação / Homologação',
            'Assinatura Contrato / Empenho',
            'Concluído',
            'Cancelado / Revogado'
        )
    ),
    observacoes TEXT,
    criado_em TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Índices de otimização de busca para processos
CREATE INDEX IF NOT EXISTS idx_processos_exercicio ON processos(exercicio);
CREATE INDEX IF NOT EXISTS idx_processos_etapa ON processos(etapa_atual);
CREATE INDEX IF NOT EXISTS idx_processos_datas ON processos(data_recebimento, data_prevista_conclusao);
CREATE INDEX IF NOT EXISTS idx_processos_responsavel ON processos(responsavel_fiscal);


-- =============================================================================
-- 3. TABELA: historico_processo
-- Registro detalhado de tramitação, despachos e avanço de etapas
-- =============================================================================
CREATE TABLE IF NOT EXISTS historico_processo (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    processo_id UUID NOT NULL,
    etapa VARCHAR(50) NOT NULL,
    servidor_responsavel VARCHAR(150) NOT NULL,
    despacho_observacao TEXT NOT NULL,
    data_registro TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    -- Chave Estrangeira com deleção em cascata
    CONSTRAINT fk_historico_processo
        FOREIGN KEY (processo_id)
        REFERENCES processos(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_historico_processo_id ON historico_processo(processo_id);
CREATE INDEX IF NOT EXISTS idx_historico_data ON historico_processo(data_registro);


-- =============================================================================
-- 4. TABELA: contratos
-- Gestão de contratos vigentes, faturamento mensal/anual e fiscais designados
-- =============================================================================
CREATE TABLE IF NOT EXISTS contratos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    status VARCHAR(20) NOT NULL DEFAULT 'Ativo' CHECK (
        status IN ('Ativo', 'Inativo', 'Rescindido', 'Suspenso')
    ),
    numero_pasta VARCHAR(50) NOT NULL,                   -- Ex: 'CX-04 / 2026'
    numero_contrato VARCHAR(50) NOT NULL,                -- Ex: '018/2024'
    ano INTEGER NOT NULL,                                -- Ano do contrato
    processo_origem_id UUID,                             -- FK opcional para a tabela processos
    processo_origem_numero VARCHAR(50) NOT NULL,         -- Registro textual (ex: 'PA 055/2024')
    tipo_contratacao VARCHAR(50) NOT NULL CHECK (
        tipo_contratacao IN ('Pregão', 'Dispensa', 'Inexigibilidade', 'Termo de Adesão', 'Concorrência')
    ),
    objeto TEXT NOT NULL,
    fornecedor_razao_social VARCHAR(200) NOT NULL,
    fornecedor_cnpj VARCHAR(20) NOT NULL,                -- '00.000.000/0000-00'
    inicio_vigencia DATE NOT NULL,
    fim_vigencia DATE NOT NULL,
    duracao_meses INTEGER NOT NULL DEFAULT 12,
    valor_mensal NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
    valor_anual NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
    fiscal_contrato_titular VARCHAR(150) NOT NULL,
    fiscal_contrato_substituto VARCHAR(150),
    observacoes TEXT,
    criado_em TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    -- Chave Estrangeira referenciando o processo licitatório de origem
    CONSTRAINT fk_contratos_processo
        FOREIGN KEY (processo_origem_id)
        REFERENCES processos(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE,

    -- Unicidade do número do contrato no mesmo ano
    CONSTRAINT uk_contrato_ano UNIQUE (numero_contrato, ano)
);

-- Índices cruciais para performance de alertas semafóricos e buscas
CREATE INDEX IF NOT EXISTS idx_contratos_fim_vigencia ON contratos(fim_vigencia);
CREATE INDEX IF NOT EXISTS idx_contratos_status ON contratos(status);
CREATE INDEX IF NOT EXISTS idx_contratos_fornecedor_cnpj ON contratos(fornecedor_cnpj);
CREATE INDEX IF NOT EXISTS idx_contratos_fiscal ON contratos(fiscal_contrato_titular);


-- =============================================================================
-- TABELA COMPLEMENTAR: termos_aditivos
-- Registro formal de aditivos de vigência (Lei 14.133 art. 107) ou valor
-- =============================================================================
CREATE TABLE IF NOT EXISTS termos_aditivos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    contrato_id UUID NOT NULL,
    numero_termo INTEGER NOT NULL,                       -- 1, 2, 3...
    tipo_aditivo VARCHAR(50) NOT NULL CHECK (
        tipo_aditivo IN (
            'Prorrogação de Vigência',
            'Acréscimo de Valor',
            'Supressão',
            'Reajuste / Repactuação',
            'Outros'
        )
    ),
    novo_fim_vigencia DATE,
    valor_aditivo NUMERIC(15, 2) DEFAULT 0.00,
    data_assinatura DATE NOT NULL,
    justificativa_legal TEXT NOT NULL,
    criado_em TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_aditivos_contrato
        FOREIGN KEY (contrato_id)
        REFERENCES contratos(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_aditivos_contrato_id ON termos_aditivos(contrato_id);


-- =============================================================================
-- 5. TABELA: gerador_sequenciais
-- Controle sequencial rigoroso por ano para Ordem de Compra, Fornecimento e PA
-- =============================================================================
CREATE TABLE IF NOT EXISTS gerador_sequenciais (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tipo VARCHAR(5) NOT NULL CHECK (tipo IN ('OC', 'OF', 'PA')), -- OC, OF, PA
    numero_sequencial INTEGER NOT NULL,                          -- Contador numérico estrito
    ano INTEGER NOT NULL,                                        -- Ano fiscal (ex: 2026)
    codigo_formatado VARCHAR(30) NOT NULL,                       -- Ex: 'OC 0048/2026'
    processo_origem_id UUID,
    contrato_origem_id UUID,
    fornecedor_credor VARCHAR(200),
    unidade_destinataria VARCHAR(200),
    objeto_autorizacao TEXT NOT NULL,
    valor_total NUMERIC(15, 2),
    data_geracao TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    servidor_emissor VARCHAR(150) NOT NULL,
    observacoes TEXT,

    -- Chaves Estrangeiras relacionando à rastreabilidade de compras
    CONSTRAINT fk_sequencial_processo
        FOREIGN KEY (processo_origem_id)
        REFERENCES processos(id)
        ON DELETE SET NULL,

    CONSTRAINT fk_sequencial_contrato
        FOREIGN KEY (contrato_origem_id)
        REFERENCES contratos(id)
        ON DELETE SET NULL,

    -- Trava estrita contra duplicidade de número sequencial no mesmo tipo e ano
    CONSTRAINT uk_tipo_ano_sequencial UNIQUE (tipo, ano, numero_sequencial),
    CONSTRAINT uk_codigo_formatado UNIQUE (codigo_formatado)
);

CREATE INDEX IF NOT EXISTS idx_sequenciais_tipo_ano ON gerador_sequenciais(tipo, ano);
CREATE INDEX IF NOT EXISTS idx_sequenciais_data ON gerador_sequenciais(data_geracao);


-- =============================================================================
-- 6. TABELA: cofre_senhas
-- Guarda segura e centralizada de credenciais de portais governamentais
-- =============================================================================
CREATE TABLE IF NOT EXISTS cofre_senhas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sistema_portal VARCHAR(150) NOT NULL,                        -- Ex: 'Compras.gov.br'
    categoria VARCHAR(100) NOT NULL CHECK (
        categoria IN (
            'Compras Públicas & Licitações',
            'Tribunais de Contas & Fiscalização',
            'Sistemas Financeiros & Bancários',
            'Gestão Interna & Processos (SEI/1Doc)',
            'Outros Portais'
        )
    ),
    login_usuario VARCHAR(150) NOT NULL,
    senha_hash_ou_segura TEXT NOT NULL,                          -- Senha criptografada ou token
    url_portal VARCHAR(500),
    servidor_responsavel VARCHAR(150) NOT NULL,
    observacoes TEXT,
    atualizado_em TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_cofre_categoria ON cofre_senhas(categoria);
CREATE INDEX IF NOT EXISTS idx_cofre_sistema ON cofre_senhas(sistema_portal);


-- =============================================================================
-- 7. VIEWS COM CAMPOS CALCULADOS DE REGRAS DE NEGÓCIO
-- =============================================================================

-- VIEW: vw_contratos_monitoramento
-- Calcula em tempo real: dias restantes até o vencimento e o semáforo de alerta
CREATE OR REPLACE VIEW vw_contratos_monitoramento AS
SELECT 
    c.id,
    c.status,
    c.numero_pasta,
    c.numero_contrato,
    c.ano,
    c.processo_origem_numero,
    c.tipo_contratacao,
    c.objeto,
    c.fornecedor_razao_social,
    c.fornecedor_cnpj,
    c.inicio_vigencia,
    c.fim_vigencia,
    c.duracao_meses,
    c.valor_mensal,
    c.valor_anual,
    c.fiscal_contrato_titular,
    (c.fim_vigencia - CURRENT_DATE) AS dias_restantes,
    fn_obter_semaforo_contrato(c.fim_vigencia) AS semaforo,
    CASE 
        WHEN (c.fim_vigencia - CURRENT_DATE) < 0 THEN 'Vencido'
        WHEN (c.fim_vigencia - CURRENT_DATE) < 30 THEN 'Crítico (< 30 dias)'
        WHEN (c.fim_vigencia - CURRENT_DATE) <= 90 THEN 'Alerta de Prorrogação/Nova Licitação (30-90 dias)'
        ELSE 'Regular (> 90 dias)'
    END AS status_alerta_descricao
FROM contratos c;

-- VIEW: vw_processos_monitoramento
-- Calcula em tempo real: tempo gasto em dias úteis e status de entrega (No Prazo / Com Atraso)
CREATE OR REPLACE VIEW vw_processos_monitoramento AS
SELECT 
    p.id,
    p.numero_processo,
    p.exercicio,
    p.objeto_resumido,
    p.responsavel_fiscal,
    p.departamento_solicitante,
    p.modalidade,
    p.data_recebimento,
    p.data_prevista_conclusao,
    p.data_prevista_assinatura,
    p.data_real_conclusao,
    p.etapa_atual,
    fn_calcular_dias_uteis(p.data_recebimento, p.data_real_conclusao) AS dias_uteis_gastos,
    CASE 
        WHEN p.data_real_conclusao IS NOT NULL THEN
            CASE 
                WHEN p.data_real_conclusao <= p.data_prevista_conclusao THEN 'Concluído no Prazo'
                ELSE 'Concluído com Atraso'
            END
        ELSE
            CASE 
                WHEN CURRENT_DATE <= p.data_prevista_conclusao THEN 'Dentro do Prazo'
                ELSE 'Com Atraso'
            END
    END AS status_entrega
FROM processos p;


-- =============================================================================
-- 8. TRIGGERS AUTOMATIZADOS (OPCIONAL / RECOMENDADO)
-- =============================================================================

-- Trigger: Atualização automática de vigência ao cadastrar termo aditivo
CREATE OR REPLACE FUNCTION fn_trg_atualizar_vigencia_aditivo()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.tipo_aditivo = 'Prorrogação de Vigência' AND NEW.novo_fim_vigencia IS NOT NULL THEN
        UPDATE contratos
        SET fim_vigencia = NEW.novo_fim_vigencia,
            atualizado_em = CURRENT_TIMESTAMP
        WHERE id = NEW.contrato_id;
    END IF;

    IF NEW.tipo_aditivo = 'Acréscimo de Valor' AND NEW.valor_aditivo > 0 THEN
        UPDATE contratos
        SET valor_anual = valor_anual + NEW.valor_aditivo,
            atualizado_em = CURRENT_TIMESTAMP
        WHERE id = NEW.contrato_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER trg_pos_aditivo_contrato
AFTER INSERT ON termos_aditivos
FOR EACH ROW
EXECUTE FUNCTION fn_trg_atualizar_vigencia_aditivo();


-- =============================================================================
-- 9. TABELAS CADASTRAIS AUXILIARES (MODALIDADES, FORNECEDORES E FISCAIS)
-- =============================================================================

-- 9.1. TABELA: modalidades
CREATE TABLE IF NOT EXISTS modalidades (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome VARCHAR(100) NOT NULL UNIQUE,
    fundamento_legal VARCHAR(150),
    descricao TEXT,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    criado_em TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 9.2. TABELA: fornecedores (Estritamente Razão Social e CNPJ)
CREATE TABLE IF NOT EXISTS fornecedores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    razao_social VARCHAR(200) NOT NULL,
    cnpj VARCHAR(20) NOT NULL UNIQUE,
    criado_em TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_fornecedores_cnpj ON fornecedores(cnpj);
CREATE INDEX IF NOT EXISTS idx_fornecedores_razao ON fornecedores(razao_social);

-- 9.3. TABELA: fiscais_designados
CREATE TABLE IF NOT EXISTS fiscais_designados (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome VARCHAR(150) NOT NULL,
    cargo_matricula VARCHAR(100),
    departamento VARCHAR(150),
    email VARCHAR(150),
    telefone VARCHAR(30),
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    criado_em TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_fiscais_nome ON fiscais_designados(nome);
