# Expansão de Largura Total (Full-Width) & Tabela de Contratos sem Rolagem Horizontal

Este plano amplia a área útil de visualização do **SIGCOP** para ocupar 100% da largura da tela aproveitando todas as bordas laterais e otimiza o dimensionamento das 8 colunas da tabela de Gestão de Contratos para que todas as informações fiquem visíveis simultaneamente sem necessidade de arrastar a barra de rolagem horizontal.

## User Review & Critical Decisions

> [!IMPORTANT]
> As decisões abaixo refletem exatamente as escolhas confirmadas:
> - **Confirmed Decision 1 (Escopo Global de Largura Total)**: O container principal (`main`), o cabeçalho (`Header`) e o rodapé institucional (`footer`) deixarão de usar o limite restrito (`max-w-7xl`) e passarão a ocupar `w-full max-w-full` com espaçamento lateral enxuto (`px-3 sm:px-5 lg:px-6`), aproveitando todo o espaço das bordas laterais em todas as abas do sistema.
> - **Confirmed Decision 2 (Tabela de Contratos 100% Visível sem Barra Horizontal)**: A tabela de Gestão de Contratos e Vencimentos terá suas larguras proporcionais, espaçamentos internos (`px-2.5 py-3`) e quebras automáticas de linha (`break-words` / `whitespace-normal`) calibrados para que todas as 8 colunas (incluindo *Fiscal Designado* e *Ações*) caibam integralmente na janela de visualização sem gerar barra de rolagem horizontal em telas desktop.

---

## 1. Overview & Core Concept

- **O Que Faz**: Elimina as faixas vazias nas laterais da aplicação e redistribui o espaço interno das tabelas — especialmente na aba **Gestão de Contratos & Vencimentos** — para exibir todas as colunas de ponta a ponta.
- **Público-Alvo / Contexto**: Gestores públicos, fiscais de contratos e pregoeiros que analisam dezenas de contratos simultaneamente e precisam consultar vigências, valores, fiscais e botões de ação sem precisar rolar horizontalmente até o final da página.
- **Valor Principal**: Visão panorâmica imediata de todos os dados contratuais (Vigência, Contrato/Pasta, Modalidade/Processo, Fornecedor/CNPJ, Objeto, Valores, Fiscal e Ações) na mesma tela.

---

## 2. User Experience & Visual Design

- **Fluxo Visual Aprimorado**:
  1. Ao abrir qualquer módulo do SIGCOP (*Painel / Dashboard*, *Processos & Sequenciais*, *Gestão de Contratos*, *Cofre de Acessos* ou *Importar Planilhas*), o layout se estende suavemente até próximo às bordas laterais do monitor.
  2. Na tela **Gestão de Contratos & Vencimentos**, o usuário visualiza imediatamente todas as 8 colunas da tabela, com os botões de ação (`+ Aditivo`, visualizar, editar e excluir) sempre visíveis à direita da linha.
  3. Textos longos em *Contrato / Pasta*, *Modalidade & Processo*, *Fornecedor / CNPJ*, *Objeto* e *Fiscal Designado* fazem quebra inteligente de linha sem empurrar as demais colunas para fora da tela.
- **Identidade Visual & Tema**:
  - *Direção Estética*: Painel governamental de alta densidade informacional, limpo e legível.
  - *Paleta de Cores*: Mantém a identidade oficial em Slate (`#0f172a` / `#f8fafc`) e Emerald (`#059669`), com sinalização semafórica em Verde, Amarelo (Âmbar) e Vermelho (Rose).
  - *Tipografia & Alinhamento Numérico*: Números de contratos, datas, CNPJs e valores financeiros com alinhamento tabular (`tabular-nums` / `font-mono`) e hierarquia compacta.

---

## 3. Key Product Decisions & Trade-Offs

- **Decisão 1: Substituição de `max-w-7xl` por Layout Fluido (`w-full`)**
  - *Abordagem Escolhida*: Remover a trava de `1280px` (`max-w-7xl`) no cabeçalho, conteúdo principal e rodapé, utilizando `w-full` com margens internas reduzidas (`px-3 sm:px-5 lg:px-6`).
  - *Por Quê*: Em monitores widescreen/desktop, o `max-w-7xl` desperdiçava grandes faixas laterais cinzas enquanto a tabela de contratos sofria compressão interna e gerava barra de rolagem horizontal.
- **Decisão 2: Balanceamento Proporcional das 8 Colunas da Tabela de Contratos**
  - *Abordagem Escolhida*: Utilizar `w-full table-fixed` (em telas `lg:`/`xl:`) combinado com larguras percentuais/proporcionais definidas por coluna, redução de padding horizontal das células de `px-4` para `px-2.5` e remoção de `whitespace-nowrap` nas colunas de texto longo (*Fornecedor*, *Fiscal*, *Contrato/Pasta* e *Processo*).
  - *Por Quê*: Garante matematicamente que a soma das 8 colunas nunca ultrapasse 100% da largura disponível do container, extinguindo a barra de rolagem horizontal no rodapé da tabela.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Arquitetura de Layout & Distribuição das Colunas

```
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ HEADER GLOBAL (w-full px-3 sm:px-5 lg:px-6 — Sem limite max-w-7xl)                       │
├──────────────────────────────────────────────────────────────────────────────────────────┤
│ MAIN VIEWPORT (w-full max-w-full px-3 sm:px-5 lg:px-6 py-5)                              │
│  ┌────────────────────────────────────────────────────────────────────────────────────┐  │
│  │ TABELA DE GESTÃO DE CONTRATOS (w-full — 100% Visível Sem Scroll Horizontal)        │  │
│  ├────────────┬───────────┬───────────┬──────────────┬───────────────┬─────────┬──────┤  │
│  │ 1.Vigência │ 2.Contrato│ 3.Modalid.│ 4.Fornecedor │ 5.Objeto      │ 6.Valor │7.Fisc│8.│
│  │ & Semáforo │ / Pasta   │ & Processo│ / CNPJ       │ Resumido      │ Mês/Ano │Desig.│Aç│
│  │  (~13%)    │  (~11%)   │  (~11%)   │   (~15%)     │    (~20%)     │ (~11%)  │(~11%)│8%│
│  └────────────┴───────────┴───────────┴──────────────┴───────────────┴─────────┴──────┘  │
├──────────────────────────────────────────────────────────────────────────────────────────┤
│ FOOTER INSTITUCIONAL (w-full px-3 sm:px-5 lg:px-6)                                       │
└──────────────────────────────────────────────────────────────────────────────────────────┘
```

### Mapeamento Interativo & Comportamento por Coluna

1. **Vigência & Semáforo**: Badge semafórico compacto + data final e status na linha inferior; edição rápida inline preservada.
2. **Contrato / Pasta**: Quebra de texto natural (`whitespace-normal break-words`) para suportar múltiplos números de contrato/OF/OC sem alargar a coluna excessivamente.
3. **Modalidade & Processo**: Badge de modalidade + lista de processos com quebra de linha (`whitespace-pre-line break-words`).
4. **Fornecedor / CNPJ**: Nome da empresa com quebra em até 2 linhas (`line-clamp-2 whitespace-normal break-words`) em vez de `whitespace-nowrap`, evitando empurrar a tabela.
5. **Objeto**: Exibição fluida com `line-clamp-2` (ou `line-clamp-3`) e tooltip completo ao passar o mouse.
6. **Valores (Mensal / Anual)**: Alinhamento à direita com `tabular-nums` compacto.
7. **Fiscal Designado**: Nome do fiscal titular e substituto com quebra controlada (`whitespace-normal break-words line-clamp-2`) para exibir o nome completo sem cortar a coluna.
8. **Ações**: Botões de ação (`+ Aditivo`, Visualizar, Editar, Excluir) compactos e alinhados à direita, sempre visíveis sem necessidade de rolar a página.
