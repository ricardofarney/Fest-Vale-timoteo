-- Checklist geral do evento: tudo o que precisa ser resolvido, com responsável,
-- situação, prazo, fornecedor e valores. Só master e organizador leem e alteram.
-- Tabelas novas: nada aqui toca em ingressos, pedidos ou lotes.

create table if not exists public.checklist_pessoas (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  telefone text,
  funcao text,
  criado_em timestamptz not null default now()
);
create index if not exists checklist_pessoas_evento_idx on public.checklist_pessoas (event_id);

create table if not exists public.checklist_itens (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  categoria text not null default 'Outros',
  titulo text not null check (length(trim(titulo)) > 0),
  observacoes text,
  responsavel_id uuid references public.checklist_pessoas(id) on delete set null,
  situacao text not null default 'pendente'
    check (situacao in ('pendente', 'andamento', 'concluido')),
  prazo date,
  fornecedor text,
  fornecedor_contato text,
  orcado_cents bigint check (orcado_cents is null or orcado_cents >= 0),
  pago_cents bigint check (pago_cents is null or pago_cents >= 0),
  ordem integer not null default 0,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid default auth.uid()
);
create index if not exists checklist_itens_evento_idx on public.checklist_itens (event_id);
create index if not exists checklist_itens_responsavel_idx on public.checklist_itens (responsavel_id);

create or replace function public.checklist_marca_atualizacao()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  new.atualizado_em := now();
  new.atualizado_por := auth.uid();
  return new;
end;
$$;

drop trigger if exists trg_checklist_itens_atualizacao on public.checklist_itens;
create trigger trg_checklist_itens_atualizacao
  before update on public.checklist_itens
  for each row execute function public.checklist_marca_atualizacao();

alter table public.checklist_pessoas enable row level security;
alter table public.checklist_itens enable row level security;

drop policy if exists "gestor cuida das pessoas do checklist" on public.checklist_pessoas;
create policy "gestor cuida das pessoas do checklist" on public.checklist_pessoas
  for all to authenticated
  using (public.pode_gerenciar_evento(event_id))
  with check (public.pode_gerenciar_evento(event_id));

drop policy if exists "gestor cuida dos itens do checklist" on public.checklist_itens;
create policy "gestor cuida dos itens do checklist" on public.checklist_itens
  for all to authenticated
  using (public.pode_gerenciar_evento(event_id))
  with check (public.pode_gerenciar_evento(event_id));

revoke all on public.checklist_pessoas, public.checklist_itens from anon;
grant select, insert, update, delete on public.checklist_pessoas, public.checklist_itens to authenticated;

-- Itens iniciais do Fest Vale (só se o checklist do evento ainda estiver vazio)
insert into public.checklist_itens (event_id, categoria, titulo, observacoes, situacao, ordem)
select e.id, v.categoria, v.titulo, v.observacoes, v.situacao, v.ordem
from public.events e
cross join (values
  ('Estrutura', 'Energia para o palco', null, 'pendente', 10),
  ('Estrutura', 'Gerador', null, 'pendente', 20),
  ('Estrutura', 'Palco, som e iluminação do palco', null, 'pendente', 30),
  ('Estrutura', 'Iluminação do espaço do evento', null, 'pendente', 40),
  ('Estrutura', 'Barracas', 'Cada barraca tem 3×3 m e não fica no campo.', 'pendente', 50),
  ('Estrutura', 'Banheiros químicos', null, 'pendente', 60),
  ('Estrutura', 'Cabines para venda de fichas', 'Para quem fica com as maquininhas vendendo fichas.', 'pendente', 70),
  ('Estrutura', 'Brinquedos', 'Touro mecânico, escalada, tobogã grande, totó, piscina de bolinhas e cama elástica.', 'pendente', 80),
  ('Estrutura', 'Internet no local', 'Wi-Fi no local enquanto o PagBank não liberar a rede das maquininhas.', 'pendente', 90),
  ('Estrutura', 'Mapa do evento (onde fica cada coisa)', 'Medir o campo no local; refazer os vídeos de drone em abril/2027, depois da reforma.', 'andamento', 100),
  ('Licenças e ofícios', 'Ofício trânsito', null, 'pendente', 110),
  ('Atrações', 'Bandas', 'Gertrudes e Polivalência confirmadas.', 'andamento', 210),
  ('Equipe do dia', 'Segurança', null, 'pendente', 310),
  ('Equipe do dia', 'Limpeza', null, 'pendente', 320),
  ('Equipe do dia', 'Caixas', 'Operadores das maquininhas (bar, fichas e ingresso na portaria).', 'pendente', 330),
  ('Equipe do dia', 'Portarias', 'Equipe que lê o QR dos ingressos na entrada.', 'pendente', 340),
  ('Equipe do dia', 'Evento-teste', 'Definir a data; a equipe é montada depois disso.', 'pendente', 350),
  ('Ingressos e vendas', 'Pontos de venda do 2º lote', '1º ponto: Gráfica Ponta de Lápis. Faltam as datas e os demais parceiros.', 'pendente', 410),
  ('Ingressos e vendas', 'Arte e orientações do ingresso online (3º lote)', 'PDF enviado por e-mail.', 'pendente', 420),
  ('Ingressos e vendas', 'Política de cancelamento e reembolso', 'Sugestão pronta, aguardando a diretoria.', 'pendente', 430),
  ('Ingressos e vendas', 'Meia-entrada', 'Regra ainda não definida pela organização.', 'pendente', 440),
  ('Pagamento e maquininhas', 'Comprar as 10 maquininhas', 'Na conta da Loja; mandar os números de série. Já existem 2 ativadas.', 'pendente', 510),
  ('Pagamento e maquininhas', 'Homologação do site no PagBank', 'Pedido enviado em 30/09/2026.', 'andamento', 520),
  ('Pagamento e maquininhas', 'Homologação do aplicativo das maquininhas', 'Pedido enviado em 08/10/2026.', 'andamento', 530),
  ('Pagamento e maquininhas', 'Liberação da rede das maquininhas (PagBank)', 'Chamado aberto em 08/10/2026.', 'andamento', 540),
  ('Pagamento e maquininhas', 'Abrir a venda online de verdade', 'Depois da homologação: limpar dados de teste, desligar o modo de teste e fazer compras reais de R$ 1.', 'pendente', 550),
  ('Patrocínio', 'Contrapartidas do edital Rio Doce', 'Conforme o plano de trabalho.', 'pendente', 610),
  ('Patrocínio', 'Captação de patrocinadores', 'Carta de patrocínio pronta; a Chancela de Apresentação aceita mais de uma empresa.', 'andamento', 620)
) as v(categoria, titulo, observacoes, situacao, ordem)
where e.slug = 'fest-vale-timoteo-2027'
  and not exists (select 1 from public.checklist_itens c where c.event_id = e.id);
