import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useEventoAdmin } from "@/hooks/use-evento-admin";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { brl } from "@/lib/format";
import { toast } from "sonner";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Circle,
  CircleDot,
  Loader2,
  Pencil,
  Phone,
  Plus,
  Trash2,
  Truck,
  User,
  Users,
  X,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/checklist")({
  component: Checklist,
});

// As tabelas do checklist ainda não estão no arquivo de tipos gerado do banco,
// por isso o acesso passa por um cliente sem a tipagem das tabelas.
const db = supabase as unknown as SupabaseClient;

type Situacao = "pendente" | "andamento" | "concluido";

type Pessoa = {
  id: string;
  nome: string;
  telefone: string | null;
  funcao: string | null;
};

type Item = {
  id: string;
  categoria: string;
  titulo: string;
  observacoes: string | null;
  responsavel_id: string | null;
  situacao: Situacao;
  prazo: string | null;
  fornecedor: string | null;
  fornecedor_contato: string | null;
  orcado_cents: number | null;
  pago_cents: number | null;
  ordem: number;
};

const SITUACOES: { id: Situacao; nome: string; classe: string }[] = [
  { id: "pendente", nome: "Pendente", classe: "bg-secondary text-muted-foreground" },
  {
    id: "andamento",
    nome: "Em andamento",
    classe: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  },
  {
    id: "concluido",
    nome: "Concluído",
    classe: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  },
];

const CATEGORIAS_SUGERIDAS = [
  "Estrutura",
  "Licenças e ofícios",
  "Atrações",
  "Equipe do dia",
  "Ingressos e vendas",
  "Pagamento e maquininhas",
  "Patrocínio",
  "Divulgação",
  "Outros",
];

const campoSelect =
  "h-9 w-full rounded-md border border-input bg-background px-2 text-base shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm";

/** "2027-05-08" → "08/05/2027", sem passar por fuso horário. */
function fmtPrazo(iso: string) {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}

/** Data de hoje em Brasília, no formato do banco. */
function hojeIso() {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
}

/** "1.500,00" ou "1500" → centavos. Vazio vira nulo; texto inválido vira undefined. */
function paraCentavos(texto: string): number | null | undefined {
  const limpo = texto.replace(/[R$\s]/g, "");
  if (!limpo) return null;
  const normal = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  const valor = Number(normal);
  if (!Number.isFinite(valor) || valor < 0) return undefined;
  return Math.round(valor * 100);
}

function deCentavos(cents: number | null) {
  if (cents == null) return "";
  return (cents / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function Checklist() {
  const { evento, loading: carregandoEvento } = useEventoAdmin();
  const qc = useQueryClient();

  const [filtroSituacao, setFiltroSituacao] = useState<Situacao | "todas" | "atrasados">("todas");
  const [filtroPessoa, setFiltroPessoa] = useState<string>("todas");
  const [editando, setEditando] = useState<string | null>(null); // id do item, ou "novo"
  const [mostrarPessoas, setMostrarPessoas] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-checklist", evento?.id],
    enabled: !!evento,
    queryFn: async () => {
      const [itens, pessoas] = await Promise.all([
        db
          .from("checklist_itens")
          .select("*")
          .eq("event_id", evento!.id)
          .order("ordem")
          .order("criado_em"),
        db.from("checklist_pessoas").select("*").eq("event_id", evento!.id).order("nome"),
      ]);
      if (itens.error) throw itens.error;
      if (pessoas.error) throw pessoas.error;
      return { itens: itens.data as Item[], pessoas: pessoas.data as Pessoa[] };
    },
  });

  const recarregar = () => qc.invalidateQueries({ queryKey: ["admin-checklist", evento?.id] });

  const itens = useMemo(() => data?.itens ?? [], [data]);
  const pessoas = useMemo(() => data?.pessoas ?? [], [data]);
  const hoje = hojeIso();
  const atrasado = (i: Item) => !!i.prazo && i.prazo < hoje && i.situacao !== "concluido";

  const resumo = useMemo(() => {
    const concluidos = itens.filter((i) => i.situacao === "concluido").length;
    return {
      total: itens.length,
      concluidos,
      andamento: itens.filter((i) => i.situacao === "andamento").length,
      atrasados: itens.filter((i) => !!i.prazo && i.prazo < hoje && i.situacao !== "concluido")
        .length,
      semResponsavel: itens.filter((i) => !i.responsavel_id && i.situacao !== "concluido").length,
      orcado: itens.reduce((s, i) => s + (i.orcado_cents ?? 0), 0),
      pago: itens.reduce((s, i) => s + (i.pago_cents ?? 0), 0),
      pct: itens.length ? Math.round((concluidos / itens.length) * 100) : 0,
    };
  }, [itens, hoje]);

  const visiveis = itens.filter((i) => {
    if (
      filtroSituacao === "atrasados"
        ? !atrasado(i)
        : filtroSituacao !== "todas" && i.situacao !== filtroSituacao
    )
      return false;
    if (filtroPessoa === "sem") return !i.responsavel_id;
    if (filtroPessoa !== "todas") return i.responsavel_id === filtroPessoa;
    return true;
  });

  // Agrupa por categoria, mantendo a ordem em que as categorias aparecem
  const grupos = useMemo(() => {
    const mapa = new Map<string, Item[]>();
    for (const i of visiveis) {
      if (!mapa.has(i.categoria)) mapa.set(i.categoria, []);
      mapa.get(i.categoria)!.push(i);
    }
    return [...mapa.entries()];
  }, [visiveis]);

  const categorias = useMemo(
    () => [...new Set([...itens.map((i) => i.categoria), ...CATEGORIAS_SUGERIDAS])],
    [itens],
  );

  async function alterar(id: string, mudanca: Partial<Item>) {
    const { error } = await db.from("checklist_itens").update(mudanca).eq("id", id);
    if (error) return toast.error(`Não consegui salvar: ${error.message}`);
    recarregar();
  }

  if (carregandoEvento || isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!evento) {
    return (
      <Card className="p-12 text-center">
        <p className="text-muted-foreground">Nenhum evento encontrado para administrar.</p>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="p-10 text-center text-sm text-destructive">
        Não consegui carregar o checklist: {(error as Error).message}
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Resumo */}
      <Card className="p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold">
              {resumo.concluidos} de {resumo.total} itens concluídos
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {resumo.andamento} em andamento · {resumo.semResponsavel} sem responsável
              {resumo.atrasados > 0 && (
                <span className="text-destructive"> · {resumo.atrasados} com prazo vencido</span>
              )}
            </p>
          </div>
          <div className="text-right text-sm">
            <div>
              Orçado: <span className="font-semibold">{brl(resumo.orcado)}</span>
            </div>
            <div className="text-muted-foreground">Pago: {brl(resumo.pago)}</div>
          </div>
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-secondary">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${resumo.pct}%` }}
          />
        </div>
      </Card>

      {/* Filtros e ações */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Filtrar por situação"
          className={`${campoSelect} w-auto`}
          value={filtroSituacao}
          onChange={(e) => setFiltroSituacao(e.target.value as typeof filtroSituacao)}
        >
          <option value="todas">Todas as situações</option>
          {SITUACOES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nome}
            </option>
          ))}
          <option value="atrasados">Prazo vencido</option>
        </select>
        <select
          aria-label="Filtrar por responsável"
          className={`${campoSelect} w-auto`}
          value={filtroPessoa}
          onChange={(e) => setFiltroPessoa(e.target.value)}
        >
          <option value="todas">Todos os responsáveis</option>
          <option value="sem">Sem responsável</option>
          {pessoas.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </select>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setMostrarPessoas((v) => !v)}>
            <Users className="mr-1.5 h-4 w-4" />
            Responsáveis ({pessoas.length})
          </Button>
          <Button size="sm" onClick={() => setEditando("novo")}>
            <Plus className="mr-1.5 h-4 w-4" />
            Novo item
          </Button>
        </div>
      </div>

      {mostrarPessoas && (
        <Pessoas eventId={evento.id} pessoas={pessoas} itens={itens} aoMudar={recarregar} />
      )}

      {editando === "novo" && (
        <FormItem
          eventId={evento.id}
          pessoas={pessoas}
          categorias={categorias}
          proximaOrdem={(itens.reduce((m, i) => Math.max(m, i.ordem), 0) || 0) + 10}
          aoFechar={() => setEditando(null)}
          aoSalvar={() => {
            setEditando(null);
            recarregar();
          }}
        />
      )}

      {grupos.length === 0 && (
        <Card className="p-10 text-center text-sm text-muted-foreground">
          {itens.length === 0 ? "O checklist ainda está vazio." : "Nenhum item com esse filtro."}
        </Card>
      )}

      {grupos.map(([categoria, lista]) => (
        <section key={categoria}>
          <div className="mb-2 flex items-baseline justify-between">
            <h3 className="font-display text-lg font-semibold">{categoria}</h3>
            <span className="text-xs text-muted-foreground">
              {lista.filter((i) => i.situacao === "concluido").length}/{lista.length}
            </span>
          </div>
          <div className="space-y-2">
            {lista.map((i) =>
              editando === i.id ? (
                <FormItem
                  key={i.id}
                  eventId={evento.id}
                  item={i}
                  pessoas={pessoas}
                  categorias={categorias}
                  proximaOrdem={i.ordem}
                  aoFechar={() => setEditando(null)}
                  aoSalvar={() => {
                    setEditando(null);
                    recarregar();
                  }}
                />
              ) : (
                <LinhaItem
                  key={i.id}
                  item={i}
                  pessoas={pessoas}
                  atrasado={atrasado(i)}
                  aoAlterar={(m) => alterar(i.id, m)}
                  aoEditar={() => setEditando(i.id)}
                />
              ),
            )}
          </div>
        </section>
      ))}
    </div>
  );
}

function LinhaItem({
  item,
  pessoas,
  atrasado,
  aoAlterar,
  aoEditar,
}: {
  item: Item;
  pessoas: Pessoa[];
  atrasado: boolean;
  aoAlterar: (m: Partial<Item>) => void;
  aoEditar: () => void;
}) {
  const sit = SITUACOES.find((s) => s.id === item.situacao)!;
  const Icone =
    item.situacao === "concluido"
      ? CheckCircle2
      : item.situacao === "andamento"
        ? CircleDot
        : Circle;
  const proxima: Situacao =
    item.situacao === "pendente"
      ? "andamento"
      : item.situacao === "andamento"
        ? "concluido"
        : "pendente";
  const responsavel = pessoas.find((p) => p.id === item.responsavel_id);

  return (
    <Card className={`p-4 ${item.situacao === "concluido" ? "opacity-70" : ""}`}>
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => aoAlterar({ situacao: proxima })}
          title={`${sit.nome} — toque para mudar`}
          aria-label={`Situação: ${sit.nome}. Toque para mudar.`}
          className="mt-0.5 shrink-0 rounded-full text-muted-foreground transition-colors hover:text-primary"
        >
          <Icone
            className={`h-6 w-6 ${
              item.situacao === "concluido"
                ? "text-emerald-500"
                : item.situacao === "andamento"
                  ? "text-amber-500"
                  : ""
            }`}
          />
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`font-semibold ${item.situacao === "concluido" ? "line-through" : ""}`}
            >
              {item.titulo}
            </span>
            <span className={`rounded px-2 py-0.5 text-xs ${sit.classe}`}>{sit.nome}</span>
            {atrasado && (
              <span className="inline-flex items-center gap-1 rounded bg-destructive/15 px-2 py-0.5 text-xs text-destructive">
                <AlertTriangle className="h-3 w-3" />
                Prazo vencido
              </span>
            )}
          </div>

          {item.observacoes && (
            <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">
              {item.observacoes}
            </p>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {item.prazo && (
              <span
                className={`inline-flex items-center gap-1 ${atrasado ? "text-destructive" : ""}`}
              >
                <CalendarDays className="h-3.5 w-3.5" />
                até {fmtPrazo(item.prazo)}
              </span>
            )}
            {item.fornecedor && (
              <span className="inline-flex items-center gap-1">
                <Truck className="h-3.5 w-3.5" />
                {item.fornecedor}
                {item.fornecedor_contato ? ` · ${item.fornecedor_contato}` : ""}
              </span>
            )}
            {(item.orcado_cents != null || item.pago_cents != null) && (
              <span>
                {item.orcado_cents != null && `Orçado ${brl(item.orcado_cents)}`}
                {item.orcado_cents != null && item.pago_cents != null && " · "}
                {item.pago_cents != null && `Pago ${brl(item.pago_cents)}`}
              </span>
            )}
            {responsavel?.telefone && (
              <span className="inline-flex items-center gap-1">
                <Phone className="h-3.5 w-3.5" />
                {responsavel.telefone}
              </span>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <User className="h-4 w-4 shrink-0 text-muted-foreground" />
              <select
                aria-label={`Responsável por ${item.titulo}`}
                className={`${campoSelect} h-8 w-auto max-w-[14rem] ${
                  item.responsavel_id ? "" : "text-muted-foreground"
                }`}
                value={item.responsavel_id ?? ""}
                onChange={(e) => aoAlterar({ responsavel_id: e.target.value || null })}
              >
                <option value="">Sem responsável</option>
                {pessoas.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </div>
            <Button variant="ghost" size="sm" className="ml-auto h-8" onClick={aoEditar}>
              <Pencil className="mr-1.5 h-3.5 w-3.5" />
              Editar
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}

function FormItem({
  eventId,
  item,
  pessoas,
  categorias,
  proximaOrdem,
  aoFechar,
  aoSalvar,
}: {
  eventId: string;
  item?: Item;
  pessoas: Pessoa[];
  categorias: string[];
  proximaOrdem: number;
  aoFechar: () => void;
  aoSalvar: () => void;
}) {
  const [titulo, setTitulo] = useState(item?.titulo ?? "");
  const [categoria, setCategoria] = useState(item?.categoria ?? "Estrutura");
  const [situacao, setSituacao] = useState<Situacao>(item?.situacao ?? "pendente");
  const [responsavel, setResponsavel] = useState(item?.responsavel_id ?? "");
  const [prazo, setPrazo] = useState(item?.prazo ?? "");
  const [fornecedor, setFornecedor] = useState(item?.fornecedor ?? "");
  const [contato, setContato] = useState(item?.fornecedor_contato ?? "");
  const [orcado, setOrcado] = useState(deCentavos(item?.orcado_cents ?? null));
  const [pago, setPago] = useState(deCentavos(item?.pago_cents ?? null));
  const [observacoes, setObservacoes] = useState(item?.observacoes ?? "");
  const [salvando, setSalvando] = useState(false);
  const [confirmarExclusao, setConfirmarExclusao] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!titulo.trim()) return toast.error("Dê um nome ao item.");
    const orcadoCents = paraCentavos(orcado);
    const pagoCents = paraCentavos(pago);
    if (orcadoCents === undefined || pagoCents === undefined)
      return toast.error("Valor inválido. Use o formato 1.500,00.");

    const linha = {
      titulo: titulo.trim(),
      categoria: categoria.trim() || "Outros",
      situacao,
      responsavel_id: responsavel || null,
      prazo: prazo || null,
      fornecedor: fornecedor.trim() || null,
      fornecedor_contato: contato.trim() || null,
      orcado_cents: orcadoCents,
      pago_cents: pagoCents,
      observacoes: observacoes.trim() || null,
    };

    setSalvando(true);
    const { error } = item
      ? await db.from("checklist_itens").update(linha).eq("id", item.id)
      : await db
          .from("checklist_itens")
          .insert({ ...linha, event_id: eventId, ordem: proximaOrdem });
    setSalvando(false);
    if (error) return toast.error(`Não consegui salvar: ${error.message}`);
    toast.success(item ? "Item atualizado." : "Item criado.");
    aoSalvar();
  }

  async function excluir() {
    if (!item) return;
    setSalvando(true);
    const { error } = await db.from("checklist_itens").delete().eq("id", item.id);
    setSalvando(false);
    if (error) return toast.error(`Não consegui excluir: ${error.message}`);
    toast.success("Item excluído.");
    aoSalvar();
  }

  const idLista = `categorias-${item?.id ?? "novo"}`;

  return (
    <Card className="border-primary/50 p-5">
      <form onSubmit={salvar} className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold">
            {item ? "Editar item" : "Novo item"}
          </h3>
          <Button type="button" variant="ghost" size="icon" onClick={aoFechar} aria-label="Fechar">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="ck-titulo">O que precisa ser resolvido</Label>
            <Input
              id="ck-titulo"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              autoFocus
            />
          </div>

          <div>
            <Label htmlFor="ck-categoria">Categoria</Label>
            <Input
              id="ck-categoria"
              list={idLista}
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              placeholder="Escolha ou escreva uma nova"
            />
            <datalist id={idLista}>
              {categorias.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>

          <div>
            <Label htmlFor="ck-situacao">Situação</Label>
            <select
              id="ck-situacao"
              className={campoSelect}
              value={situacao}
              onChange={(e) => setSituacao(e.target.value as Situacao)}
            >
              {SITUACOES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome}
                </option>
              ))}
            </select>
          </div>

          <div>
            <Label htmlFor="ck-responsavel">Responsável</Label>
            <select
              id="ck-responsavel"
              className={campoSelect}
              value={responsavel}
              onChange={(e) => setResponsavel(e.target.value)}
            >
              <option value="">Sem responsável</option>
              {pessoas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </select>
          </div>

          <div>
            <Label htmlFor="ck-prazo">Prazo</Label>
            <Input
              id="ck-prazo"
              type="date"
              value={prazo}
              onChange={(e) => setPrazo(e.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="ck-fornecedor">Fornecedor</Label>
            <Input
              id="ck-fornecedor"
              value={fornecedor}
              onChange={(e) => setFornecedor(e.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="ck-contato">Contato do fornecedor</Label>
            <Input
              id="ck-contato"
              value={contato}
              onChange={(e) => setContato(e.target.value)}
              placeholder="Nome e telefone"
            />
          </div>

          <div>
            <Label htmlFor="ck-orcado">Valor orçado (R$)</Label>
            <Input
              id="ck-orcado"
              inputMode="decimal"
              value={orcado}
              onChange={(e) => setOrcado(e.target.value)}
              placeholder="0,00"
            />
          </div>

          <div>
            <Label htmlFor="ck-pago">Valor pago (R$)</Label>
            <Input
              id="ck-pago"
              inputMode="decimal"
              value={pago}
              onChange={(e) => setPago(e.target.value)}
              placeholder="0,00"
            />
          </div>

          <div className="sm:col-span-2">
            <Label htmlFor="ck-obs">Observações</Label>
            <Textarea
              id="ck-obs"
              rows={3}
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={salvando}>
            {salvando && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}Salvar
          </Button>
          <Button type="button" variant="outline" onClick={aoFechar}>
            Cancelar
          </Button>
          {item &&
            (confirmarExclusao ? (
              <span className="ml-auto flex items-center gap-2 text-sm">
                Excluir de vez?
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={salvando}
                  onClick={excluir}
                >
                  Sim, excluir
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmarExclusao(false)}
                >
                  Não
                </Button>
              </span>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="ml-auto text-destructive hover:text-destructive"
                onClick={() => setConfirmarExclusao(true)}
              >
                <Trash2 className="mr-1.5 h-4 w-4" />
                Excluir item
              </Button>
            ))}
        </div>
      </form>
    </Card>
  );
}

function Pessoas({
  eventId,
  pessoas,
  itens,
  aoMudar,
}: {
  eventId: string;
  pessoas: Pessoa[];
  itens: Item[];
  aoMudar: () => void;
}) {
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [funcao, setFuncao] = useState("");
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [removendoId, setRemovendoId] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  function limpar() {
    setNome("");
    setTelefone("");
    setFuncao("");
    setEditandoId(null);
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!nome.trim()) return toast.error("Informe o nome da pessoa.");
    const linha = {
      nome: nome.trim(),
      telefone: telefone.trim() || null,
      funcao: funcao.trim() || null,
    };
    setSalvando(true);
    const { error } = editandoId
      ? await db.from("checklist_pessoas").update(linha).eq("id", editandoId)
      : await db.from("checklist_pessoas").insert({ ...linha, event_id: eventId });
    setSalvando(false);
    if (error) return toast.error(`Não consegui salvar: ${error.message}`);
    limpar();
    aoMudar();
  }

  async function remover(id: string) {
    const { error } = await db.from("checklist_pessoas").delete().eq("id", id);
    if (error) return toast.error(`Não consegui remover: ${error.message}`);
    setRemovendoId(null);
    aoMudar();
  }

  return (
    <Card className="p-5">
      <h3 className="font-display text-lg font-semibold">Responsáveis</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Pessoas da organização que podem assumir itens. Não precisam ter acesso ao sistema.
      </p>

      <form
        onSubmit={salvar}
        className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end"
      >
        <div>
          <Label htmlFor="ck-p-nome">Nome</Label>
          <Input id="ck-p-nome" value={nome} onChange={(e) => setNome(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="ck-p-tel">Telefone</Label>
          <Input
            id="ck-p-tel"
            inputMode="tel"
            value={telefone}
            onChange={(e) => setTelefone(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="ck-p-funcao">Função no evento</Label>
          <Input id="ck-p-funcao" value={funcao} onChange={(e) => setFuncao(e.target.value)} />
        </div>
        <div className="flex gap-2">
          <Button type="submit" disabled={salvando}>
            {editandoId ? "Salvar" : "Adicionar"}
          </Button>
          {editandoId && (
            <Button type="button" variant="outline" onClick={limpar}>
              Cancelar
            </Button>
          )}
        </div>
      </form>

      {pessoas.length > 0 && (
        <ul className="mt-5 divide-y divide-border/60">
          {pessoas.map((p) => {
            const qtd = itens.filter((i) => i.responsavel_id === p.id).length;
            return (
              <li
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <span className="font-medium">{p.nome}</span>
                  <span className="text-muted-foreground">
                    {p.funcao ? ` · ${p.funcao}` : ""}
                    {p.telefone ? ` · ${p.telefone}` : ""}
                    {` · ${qtd} ${qtd === 1 ? "item" : "itens"}`}
                  </span>
                </div>
                {removendoId === p.id ? (
                  <span className="flex items-center gap-2">
                    {qtd > 0 ? `Os ${qtd} itens ficam sem responsável. Remover?` : "Remover?"}
                    <Button variant="destructive" size="sm" onClick={() => remover(p.id)}>
                      Sim
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setRemovendoId(null)}>
                      Não
                    </Button>
                  </span>
                ) : (
                  <span className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditandoId(p.id);
                        setNome(p.nome);
                        setTelefone(p.telefone ?? "");
                        setFuncao(p.funcao ?? "");
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setRemovendoId(p.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
