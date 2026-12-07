# Frontend Suprimentos HKM

Sistema de localização de fornecedores baseado no Vértice Supply - Gestão ERP.

## 🚀 Tecnologias

- **React 18** - Biblioteca JavaScript para construção de interfaces
- **TypeScript** - Superset tipado do JavaScript
- **Vite** - Build tool e dev server extremamente rápido
- **Tailwind CSS** - Framework CSS utility-first
- **Axios** - Cliente HTTP para requisições à API

## 📋 Pré-requisitos

- Node.js 18+ 
- npm ou yarn
- API Python (`../backendSuprimentosPy`) rodando em `http://localhost:8000`

## 🔧 Instalação

```bash
# Instalar dependências
npm install

# Rodar em modo desenvolvimento
npm run dev

# Build para produção
npm run build

# Preview da build de produção
npm run preview
```

## 🎨 Design System

O projeto utiliza um design system baseado no Material Design 3 com as seguintes características:

- **Cores**: Paleta personalizada de azuis corporativos
- **Tipografia**: Inter (Google Fonts)
- **Ícones**: Material Symbols Outlined
- **Espaçamento**: Grid de 4px
- **Componentes**: Baseados em padrões enterprise

## 🔌 Integração com Backend

O Localizador de Fornecedores usa a API Python (`../backendSuprimentosPy`), com dados da tabela de negociações.
Todas as rotas exigem login (`Authorization: Bearer <token>`).

### GET /localizador/produtos?busca=...&limite=20
Busca produtos negociados por trecho do nome/código interno ou pelo `cod_produto`.

**Resposta:**
```json
[
  {
    "cod_produto": 1,
    "produto": "string",
    "qtde_fornecedores": 1,
    "qtde_negociacoes": 1
  }
]
```

### GET /localizador/produtos/{cod_produto}/fornecedores
Fornecedores que já negociaram o produto (tipos completos em `src/types/api.ts`).

## 📁 Estrutura do Projeto

```
src/
├── components/         # Componentes reutilizáveis
│   ├── Layout/        # Componentes de layout (Sidebar, Header, etc)
│   ├── HeaderBanner.tsx
│   ├── ProductSearch.tsx
│   ├── ProductInfo.tsx
│   └── SuppliersTable.tsx
├── pages/             # Páginas da aplicação
│   └── LocalizadorFornecedores.tsx
├── services/          # Serviços de API
│   └── api.ts
├── types/             # Definições TypeScript
│   └── api.ts
├── App.tsx            # Componente principal
├── main.tsx           # Entry point
└── index.css          # Estilos globais
```

## 🎯 Funcionalidades

- ✅ Busca de produtos por código interno ou nome
- ✅ Autocomplete com sugestões de produtos
- ✅ Visualização de detalhes do produto selecionado
- ✅ Listagem de fornecedores do produto
- ✅ Design responsivo e acessível
- ✅ Tratamento de erros e estados de loading

## 🔐 Configuração do Proxy

O Vite está configurado para fazer proxy das requisições `/suprimentos/*` para a API Python
(padrão `http://localhost:8000`; altere com `SUPRIMENTOS_API_URL` no `.env`).

Isso permite fazer chamadas como:
```typescript
suprimentosApi.get('/localizador/produtos', { params: { busca: 'arame' } })
```

E elas serão redirecionadas para:
```
http://localhost:8000/localizador/produtos?busca=arame
```

## 📝 Licença

Este projeto é proprietário da HKM Suprimentos.

## 📊 Telas de acompanhamento (Solicitações, Cotações, Ordens de Compra e Compras)

Rotas: `/solicitacoes`, `/cotacoes`, `/ordens-de-compra`, `/compras` (menu lateral → "Acompanhamento").

Cada tela tem filtro de período/empresa, indicadores (KPIs), gráficos e a lista paginada com busca e filtro de situação.
Os dados vêm da API Python (`../backendpython`), acessada pelo proxy `/suprimentos` do Vite
(padrão `http://localhost:8000`; altere com `SUPRIMENTOS_API_URL` no `.env`).

- Gráficos e KPIs: `GET /resumos/{solicitacoes|cotacoes|ordens_de_compras|compras}?dt_inicio=&dt_fim=&cod_empresa=`
- Listas: `GET /{tabela}` com paginação e filtros (`campo__contem`, `campo__min`, `campo__max`, ...)

Componentes reutilizáveis em `src/components/dashboard/` (gráficos com Recharts, KPIs, tabela paginada).
