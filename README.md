# Mestre das Letras

Aplicação educativa em React + Vite para praticar pares de letras com exercícios, ilustrações, histórias e áudio gerados por IA.

## Desenvolvimento local

**Pré-requisitos:** Node.js 20+ e uma chave da API Gemini.

1. Instale as dependências:

   ```bash
   npm install
   ```

2. Crie `.env.local` a partir do exemplo e preencha a chave:

   ```bash
   cp .env.example .env.local
   ```

   ```env
   GEMINI_API_KEY=sua_chave_gemini
   ```

3. Inicie o servidor:

   ```bash
   npm run dev
   ```

A chave é usada somente pela função serverless em `api/gemini.ts`; ela não é enviada ao bundle do navegador.

## Deploy na Vercel

1. Importe o repositório `juniorxam/mestredasletras` em [vercel.com/new](https://vercel.com/new).
2. Mantenha o framework como **Vite** e os valores padrão de build. O arquivo `vercel.json` já define `npm run build` e `dist`.
3. Em **Project Settings > Environment Variables**, adicione `GEMINI_API_KEY` para os ambientes **Production**, **Preview** e **Development**.
4. Faça o deploy. Cada deploy também disponibiliza a função `/api/gemini`.

## Scripts

- `npm run dev`: servidor de desenvolvimento.
- `npm run build`: build de produção.
- `npm run typecheck`: validação TypeScript.
- `npm run preview`: pré-visualização do build local.
