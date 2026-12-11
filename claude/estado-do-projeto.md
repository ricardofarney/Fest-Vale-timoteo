# Estado do projeto — Fest Vale Timóteo

Registro contínuo do que já foi feito, para que qualquer sessão de chat ou o
Cowork consiga retomar de onde parou. **Regra do projeto: ao finalizar uma
tarefa, registrar aqui o que foi feito, como foi verificado e o que ficou
pendente.**

Última atualização: 10/12/2026 — último commit registrado: `a6b2b5c`.

> **Aviso sobre este registro:** entre 05/08/2026 e 10/12/2026 o projeto recebeu
> cerca de 188 commits (PDV Android, checklist do evento, carta de patrocínio,
> pontos de venda, conferência de impressos, entre outros) que **não foram
> registrados aqui**. O histórico da seção 5 cobre apenas agosto e a tarefa de
> 10/12. Quem precisar do que aconteceu no meio: `git log`.

---

## 1. O que é

Site oficial e sistema de venda de ingressos da 4ª edição do Fest Vale Timóteo
(8 de maio de 2027, Área de Lazer Joaquim Augusto, bairro Santa Maria,
Timóteo/MG). Realização: Loja Maçônica Acácia de Acesita.

O projeto nasceu de um template do Lovable chamado "Palco" — daí sobrarem
referências a esse nome em alguns pontos do código (ver histórico abaixo).

## 2. Infraestrutura

| Item | Valor |
| --- | --- |
| Repositório | https://github.com/ricardofarney/Fest-Vale-timoteo (branch `main`) |
| Hospedagem | Vercel — **todo push na `main` dispara deploy automático** |
| Domínio | https://www.festvaletimoteo.com.br |
| Backend | Supabase (projeto `dwynfydbtkwwppwblkbu`) |
| Pasta local **oficial** | `D:\Adube Sistemas\Sistema de Eventos\Fest-Vale-timoteo` |

Observações de infraestrutura:

- O `.github/workflows/deploy.yml` (publicação no GitHub Pages) foi **removido**
  no commit `1cfd879`, já que o deploy passou a ser da Vercel. Não recriar.
- `public/CNAME` (`festvaletimoteo.com.br`) é resquício do GitHub Pages e hoje
  não tem efeito na Vercel — inofensivo, mas pode ser removido numa limpeza.
- `.env.production` é versionado de propósito (o `.gitignore` tem `!.env.production`).
  Contém apenas a URL do Supabase e a chave *publishable*, que são públicas.
  **Nenhum segredo real deve entrar aí.**
- **Decisão do Ricardo em 10/12/2026: a pasta oficial é a de `D:`.** Existe uma
  segunda cópia do repositório em `C:\Users\ricar\Documents\fest-vale`, que foi
  usada de agosto até 10/12/2026 e **não deve mais ser usada** para trabalhar
  nem para publicar. Ela guarda arquivos que não pertencem ao projeto
  (`fest-vale-codigo-fonte.zip`, `backup-gigstream-sync-260804.zip`,
  `gigstream-sync_260804.backup`), mantidos fora do Git por `.git/info/exclude`.
- Com duas cópias no mesmo computador, **sempre `git fetch` antes de editar**.
  Uma cópia parada parece estar "em dia" porque compara com uma referência
  velha do GitHub — foi o que aconteceu com a de `D:` em 10/12 (estava cinco
  commits atrás e não acusava atraso).

## 3. Stack

- TanStack Start (React 19) + Vite + Tailwind CSS v4 + shadcn/ui
- Supabase para auth, Postgres e storage, acessado direto do navegador
- Build com pré-renderização (`npx vite build` gera `dist/client` e `dist/server`)

Conteúdo do festival (data, local, atrações, patrocinadores, FAQ, imagens)
fica centralizado em `src/lib/fest.ts`.

## 4. Como verificar antes de commitar

```bash
npx tsc --noEmit
npx vite build
```

Se `node_modules` não existir, rodar `npm install` antes. Atenção: com npm 11 /
Node 24 o `npm install` **reescreve o `package-lock.json`**; essa reescrita não
deve ser commitada junto com mudanças de código (usar `git restore package-lock.json`),
para não alterar resoluções de dependência sem intenção.

## 5. Histórico de tarefas

### 05/08/2026 — Commit inicial (`b753aa2`)

Código-fonte extraído de `fest-vale-codigo-fonte.zip`, repositório inicializado
na branch `main` e publicado no GitHub. 68 arquivos: rotas públicas (home,
página do evento, cadastro, login, checkout), área do organizador (dashboard,
criação e edição de eventos), validação de ingressos por QR code, migrations do
Supabase com RLS.

### 05/08/2026 — Títulos das páginas internas (`54116b7`)

Sete rotas ainda usavam o sufixo " — Palco" (nome do template do Lovable) na
propriedade `head`. Substituído por " — Fest Vale Timóteo", mantendo o restante
de cada título:

| Arquivo | Título novo |
| --- | --- |
| `src/routes/login.tsx` | Entrar — Fest Vale Timóteo |
| `src/routes/cadastro.tsx` | Criar conta — Fest Vale Timóteo |
| `src/routes/checkout.$orderId.tsx` | Finalizar compra — Fest Vale Timóteo |
| `src/routes/_authenticated/meus-ingressos.tsx` | Meus ingressos — Fest Vale Timóteo |
| `src/routes/_authenticated/organizador.tsx` | Painel do organizador — Fest Vale Timóteo |
| `src/routes/_authenticated/validacao.index.tsx` | Validação — Fest Vale Timóteo |
| `src/routes/_authenticated/validacao.$eventId.scanner.tsx` | Scanner — Fest Vale Timóteo |

Verificação: `npx tsc --noEmit` e `npx vite build` passaram (exit 0), e os
títulos foram conferidos em produção — `/login` e `/cadastro` já servem os
títulos novos. Não sobrou nenhuma ocorrência de "Palco" como nome de produto
no código (o texto "Quem sobe ao palco" em `src/routes/index.tsx` é conteúdo
editorial legítimo e foi mantido).

### 05/08/2026 — Arte de prévia de link e foto da banda (`8fc2083`)

Commit feito pelo próprio Ricardo, fora destas sessões: arte da prévia de link
(OG image) e foto da banda Gertrudes.

### 05/08/2026 — Login com Google escondido (`a7fa209`)

O provedor Google não está configurado no Supabase (Authentication > Providers),
então o botão aparecia nas telas de login e cadastro e falhava ao ser clicado.

- `src/lib/fest.ts`: nova flag `googleHabilitado: false` dentro de `FEST`, logo
  depois de `dominio`, com comentário explicando quando ativar.
- `src/routes/login.tsx` e `src/routes/cadastro.tsx`: importam `FEST` e envolvem
  o botão do Google mais o separador "ou" em `{FEST.googleHabilitado && (<>...</>)}`.
- `handleGoogle` foi **mantido** nos dois arquivos — volta a ser usado assim que
  o provedor for ativado. Basta trocar a flag para `true`.

Verificação: `npx tsc --noEmit` e `npx vite build` passaram (exit 0), e o HTML
pré-renderizado de `/login` e `/cadastro` não contém mais o botão.

Nota: a mensagem deste commit menciona os títulos das páginas por pedido do
Ricardo, mas essa parte já tinha sido feita antes, no commit `54116b7`.

### 05/08/2026 — Flag do Google restaurada em `fest.ts`

O commit `ee9fc6b` (dados da banda Gertrudes e `urlBase`) reescreveu
`src/lib/fest.ts` a partir de uma versão anterior e **apagou a flag
`googleHabilitado`**, deixando o `main` com `npx tsc --noEmit` quebrado —
`login.tsx` e `cadastro.tsx` referenciam a propriedade. A flag foi
recolocada, agora logo depois de `urlBase` (o `urlBase` passou a ocupar a
posição imediatamente após `dominio`).

**Lição para as próximas edições de `src/lib/fest.ts`:** editar sempre a
partir da versão mais recente do repositório (`git pull` antes), porque
substituir o arquivo inteiro por uma cópia antiga apaga alterações já
publicadas sem gerar conflito no Git.

### 10/12/2026 — Valor do 3º e 4º lote: diagnóstico e SQL pronto (NÃO APLICADO)

Pedido do Ricardo: "retire o valor do 3º e 4º lote do site, vamos definir esses
valores depois".

**Onde vivem esses valores:** no banco, não no código. A tabela é
`ticket_batches`, do evento `32f8880a-45af-4aa2-9574-88645c95d945`
(`fest-vale-timoteo-2027`). O `FEST.lotesExemplo` em `src/lib/fest.ts` só
aparece quando não há evento publicado — não é o caso, então não precisa mexer
nele. Mudança de dados não exige deploy: o site lê do banco e reflete na hora.

**Como se esconde um valor:** o preço precisa ficar em zero. Em
`src/routes/index.tsx:515-519`, `precoCents > 0` decide entre mostrar o valor e
mostrar **"Valor a definir"**. A coluna `a_definir` **não** esconde o preço — ela
marca o lote como "Em breve" e trava a venda (`src/lib/lotes.ts:10` e `:62`).

**Estado ANTES (lotes não arquivados):**

| lote | id | preço | a_definir | canal |
| --- | --- | --- | --- | --- |
| 1º lote | `7996c2e6` | R$ 25,00 | false | fisico |
| 2º lote | `e2f47f34` | R$ 40,00 | **true** | fisico |
| 3º lote | `ab278770` | R$ 45,00 | **true** | site |
| 4º lote — portaria | `6323ff60` | R$ 50,00 | false | portaria |
| Cortesia | `6c082e3f` | R$ 0,00 | false | fisico (oculto) |

**SQL combinado com ele** (zerar preço nos dois e travar a venda do 4º, para que
preço zero não vire ingresso grátis na portaria em 08/05/2027):

```sql
update ticket_batches
   set price_cents = 0, a_definir = true
 where id in ('ab278770-782d-491e-ba0e-66e1041b05ff',
              '6323ff60-8f19-41ec-940e-8e61752c71a2');
```

**Não foi aplicado:** a escrita no banco de produção foi recusada pelo
classificador de segurança do Claude Code. Caminhos: o Ricardo aplica pelo painel
(organizador › evento › editar › "Tipos de ingresso e lotes", zerando o valor e
marcando "a definir"), ou libera a permissão de `execute_sql` nas configurações.

As travas do banco confirmam que `a_definir = true` impede venda nos dois canais:
`order_items_trava_lote` levanta erro "O lote % ainda não está à venda", e
`pdv_lotes_ativos` filtra por `not b.a_definir`.

### 10/12/2026 — BUG EM PRODUÇÃO: seção "Ingressos" vazia para o público

Achado durante a tarefa acima. **Quem não está logado não vê nenhum lote no
site** — a grade da seção "Ingressos" fica com zero cards e sobra só o texto
"A venda pelo site abre em breve".

Causa: as políticas de RLS de `ticket_types` e `ticket_batches` chamam as funções
`pode_gerenciar_evento()` e `pode_vender()`, e o papel `anon` **não tem permissão
de execução** nelas:

```
pode_gerenciar_evento → postgres, authenticated, service_role   (falta anon)
pode_vender           → postgres, authenticated, service_role   (falta anon)
is_event_staff        → postgres, authenticated, service_role, anon  (tem)
```

Por isso a leitura de `events` funciona (usa `is_event_staff`) e a dos lotes
retorna `401 permission denied for function pode_gerenciar_evento` — os dois
erros 401 visíveis no console do site. Quem está logado vê os lotes
normalmente, e é por isso que o problema passa despercebido pelo painel.

Correção provável (migration aditiva, **não aplicada**, não foi pedida):

```sql
grant execute on function public.pode_gerenciar_evento(uuid) to anon;
grant execute on function public.pode_vender(uuid) to anon;
```

Antes de aplicar, conferir se as duas funções são `security definer` e se não
expõem nada além do booleano — a leitura em si continua restrita pelas políticas.

## 6. Pendências e pontos de atenção

- **PENDENTE (10/12/2026): zerar o valor do 3º e 4º lote** — SQL pronto na
  seção 5, esperando o Ricardo aplicar pelo painel ou liberar a permissão.
- **BUG ABERTO (10/12/2026): seção "Ingressos" vazia para visitantes** — falta
  `grant execute` em `pode_gerenciar_evento` e `pode_vender` para `anon`
  (detalhes na seção 5).
- **Não existe janela de horário de publicação neste projeto.** Perguntei ao
  Ricardo em 10/12/2026 e ele autorizou aplicar na hora. Vale a regra do
  `CLAUDE.md`: publicar só com aprovação explícita dele, tarefa por tarefa.
- **Login com Google está desligado.** Para reativar: configurar o provedor no
  painel do Supabase e trocar `googleHabilitado` para `true` em `src/lib/fest.ts`.
- `package-lock.json` está com a reescrita do npm 11 no working tree local, não
  commitada. Decidir se descarta (`git restore package-lock.json`) ou se atualiza
  o lock de propósito.
- O `npm install` avisa que o postinstall do `esbuild` não roda por causa da
  política `allow-scripts` do npm 11. O build funciona mesmo assim.
- As rotas autenticadas são pré-renderizadas como a página de login (o
  prerender redireciona). Comportamento esperado, mas vale lembrar ao mexer
  em SEO das páginas internas.
- `public/CNAME` pode ser removido (ver seção 2).
