import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  CalendarClock,
  CircleDollarSign,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Wallet,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ApiError, http } from "@/lib/http";

type Despesa = {
  id: number;
  descricao: string;
  valor: string;
  moeda: "BRL" | "USD";
  vencimento: string | null;
  periodicidade: "unica" | "mensal" | "anual";
};
type Acesso = { id: number; email: string; responsavel: boolean };
type Resumo = {
  dominio: { disponivel: boolean; vencimento: string | null };
  cotacao: {
    disponivel: boolean;
    valor: string | null;
    data: string | null;
    fonte: string;
  };
  railway: {
    disponivel: boolean;
    consumo_usd?: string;
    estimativa_usd?: string | null;
    motivo?: string;
    periodo?: { start: string; end: string };
  };
  consultado_em: string;
};
const vazio = {
  descricao: "",
  valor: "",
  moeda: "BRL" as "BRL" | "USD",
  vencimento: "",
  periodicidade: "mensal" as "unica" | "mensal" | "anual",
};
const emCentavos = (valor: number) =>
  Math.round((valor + Number.EPSILON) * 100);
const dinheiro = (valor: string | number, moeda: string) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: moeda }).format(
    emCentavos(Number(valor)) / 100,
  );
const data = (valor: string) => {
  const dia = valor.slice(0, 10);
  return `${dia.slice(8, 10)}/${dia.slice(5, 7)}/${dia.slice(0, 4)}`;
};
const periodicidade = { mensal: "Mensal", anual: "Anual", unica: "Única" };
function diasAte(valor: string): number {
  const hoje = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const parte = (tipo: string) =>
    Number(hoje.find((p) => p.type === tipo)?.value);
  const [ano, mes, dia] = valor.split("-").map(Number);
  return Math.round(
    (Date.UTC(ano, mes - 1, dia) -
      Date.UTC(parte("year"), parte("month") - 1, parte("day"))) /
      86400000,
  );
}

export function CustosPage() {
  const [permitido, setPermitido] = useState<boolean | null>(null);
  const [responsavel, setResponsavel] = useState(false);
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [resumoFalhou, setResumoFalhou] = useState(false);
  const [despesas, setDespesas] = useState<Despesa[]>([]);
  const [despesasDisponiveis, setDespesasDisponiveis] = useState(false);
  const [acessos, setAcessos] = useState<Acesso[]>([]);
  const [form, setForm] = useState(vazio);
  const [editando, setEditando] = useState<number | null>(null);
  const [modalAberto, setModalAberto] = useState(false);
  const [email, setEmail] = useState("");
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(async () => {
    const acesso = await http.get<{ permitido: boolean; responsavel: boolean }>(
      "/custos/acesso",
    );
    setPermitido(acesso.permitido);
    setResponsavel(acesso.responsavel);
    if (!acesso.permitido) return;
    const [dados, itens, pessoas] = await Promise.allSettled([
      http.get<Resumo>("/custos/resumo"),
      http.get<Despesa[]>("/custos/despesas"),
      acesso.responsavel
        ? http.get<Acesso[]>("/custos/acessos")
        : Promise.resolve([]),
    ]);
    if (dados.status === "fulfilled") {
      setResumo(dados.value);
      setResumoFalhou(false);
    } else {
      setResumo(null);
      setResumoFalhou(true);
    }
    if (itens.status === "fulfilled") {
      setDespesas(itens.value);
      setDespesasDisponiveis(true);
    } else {
      setDespesas([]);
      setDespesasDisponiveis(false);
      setErro("Não foi possível carregar as despesas cadastradas.");
    }
    if (pessoas.status === "fulfilled") setAcessos(pessoas.value);
    else setErro("Não foi possível carregar os acessos autorizados.");
  }, []);
  useEffect(() => {
    void carregar().catch(() => {
      setPermitido(false);
      setErro("Não foi possível carregar os custos.");
    });
  }, [carregar]);
  async function executar(
    acao: () => Promise<unknown>,
    apenasAtualizar = false,
  ) {
    setErro("");
    setSalvando(true);
    try {
      await acao();
      try {
        await carregar();
      } catch {
        setErro(
          apenasAtualizar
            ? "Não foi possível atualizar os dados. Tente novamente."
            : "Alteração salva, mas não foi possível atualizar a tela. Atualize a página.",
        );
      }
    } catch (e) {
      setErro(
        e instanceof ApiError
          ? e.detail
          : "Não foi possível concluir a operação.",
      );
    } finally {
      setSalvando(false);
    }
  }
  function abrirNovo() {
    setForm(vazio);
    setEditando(null);
    setErro("");
    setModalAberto(true);
  }
  function abrirEdicao(item: Despesa) {
    setEditando(item.id);
    setForm({
      descricao: item.descricao,
      valor: item.valor,
      moeda: item.moeda,
      periodicidade: item.periodicidade,
      vencimento: item.vencimento || "",
    });
    setErro("");
    setModalAberto(true);
  }
  function salvar(e: FormEvent) {
    e.preventDefault();
    const payload = {
      ...form,
      descricao: form.descricao.trim(),
      vencimento: form.vencimento || null,
    };
    void executar(async () => {
      if (editando === null) await http.post("/custos/despesas", payload);
      else await http.put(`/custos/despesas/${editando}`, payload);
      setModalAberto(false);
      setForm(vazio);
      setEditando(null);
    });
  }
  if (permitido === null) return <Spinner />;
  if (!permitido)
    return (
      <Alert>
        <AlertDescription>
          {erro || "Você não tem acesso a esta página."}
        </AlertDescription>
      </Alert>
    );

  const taxa =
    resumo?.cotacao.disponivel && resumo.cotacao.valor
      ? Number(resumo.cotacao.valor)
      : null;
  const cambio = taxa && Number.isFinite(taxa) && taxa > 0 ? taxa : null;
  const expiracao = resumo?.dominio.vencimento;
  const dias = expiracao ? diasAte(expiracao) : null;
  const mensais = despesas.filter((item) => item.periodicidade === "mensal");
  const railwayEstimado =
    resumo?.railway.disponivel && resumo.railway.estimativa_usd != null
      ? Number(resumo.railway.estimativa_usd)
      : null;
  const railwayValor =
    railwayEstimado !== null && Number.isFinite(railwayEstimado)
      ? railwayEstimado
      : null;
  const manualSemCambio =
    mensais.some((item) => item.moeda === "USD") && cambio === null;
  const possivelDuplicidade = mensais.some((item) =>
    /railway/i.test(item.descricao),
  );
  const parcial =
    !resumo || railwayValor === null || cambio === null || manualSemCambio;
  const subtotalCentavos =
    mensais.reduce((total, item) => {
      const valor = Number(item.valor);
      if (!Number.isFinite(valor)) return total;
      return (
        total +
        (item.moeda === "BRL"
          ? emCentavos(valor)
          : cambio
            ? emCentavos(valor * cambio)
            : 0)
      );
    }, 0) +
    (railwayValor !== null && cambio !== null
      ? emCentavos(railwayValor * cambio)
      : 0);
  const subtotal = subtotalCentavos / 100;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Custos e renovações"
        description="Acompanhe o que mantém a plataforma funcionando."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={salvando}
              onClick={() => void executar(async () => {}, true)}
            >
              <RefreshCw data-icon="inline-start" /> Atualizar
            </Button>
            <Button onClick={abrirNovo}>
              <Plus data-icon="inline-start" /> Cadastrar nova despesa mensal
            </Button>
          </div>
        }
      />
      {erro && !modalAberto && (
        <Alert variant="destructive">
          <AlertDescription>{erro}</AlertDescription>
        </Alert>
      )}
      <section
        aria-label="Resumo dos custos"
        className="grid gap-4 lg:grid-cols-3"
      >
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <CardDescription>
                Estimativa do ciclo + despesas mensais
              </CardDescription>
              <CardTitle className="text-3xl font-semibold tabular-nums">
                {despesasDisponiveis
                  ? `${parcial ? "Subtotal" : "Total"}: ${dinheiro(subtotal, "BRL")}`
                  : "Total indisponível"}
              </CardTitle>
            </div>
            <span className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Wallet />
            </span>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm text-muted-foreground">
            <p>
              Soma a projeção do ciclo atual da Railway e as despesas mensais
              cadastradas. Despesas anuais e únicas ficam fora deste total.
            </p>
            {parcial && (
              <Alert>
                <AlertDescription>
                  Subtotal incompleto: falta a projeção da Railway ou a cotação
                  necessária para converter valores em dólar.
                </AlertDescription>
              </Alert>
            )}
            {possivelDuplicidade && (
              <Alert>
                <AlertDescription>
                  Há uma despesa manual com nome Railway. Confira se ela já está
                  incluída no consumo automático para evitar contagem em dobro.
                </AlertDescription>
              </Alert>
            )}
            <p>
              Valores em reais são aproximados. Confira taxas e impostos na
              cobrança final.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <CardDescription>Renovação do domínio</CardDescription>
              <CardTitle>lfpainelaps.com.br</CardTitle>
            </div>
            <CalendarClock className="text-primary" />
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-sm">
            {expiracao && dias !== null ? (
              <>
                <strong className="text-xl tabular-nums">
                  {data(expiracao)}
                </strong>
                <Badge variant={dias <= 30 ? "destructive" : "secondary"}>
                  {dias < 0
                    ? "Domínio vencido"
                    : dias === 0
                      ? "Vence hoje"
                      : `${dias} dias restantes`}
                </Badge>
                <p className="text-muted-foreground">
                  Data consultada no Registro.br. Cadastre o valor da renovação
                  como despesa anual.
                </p>
              </>
            ) : (
              <p className="text-muted-foreground">
                Vencimento indisponível. Tente atualizar mais tarde.
              </p>
            )}
          </CardContent>
        </Card>
      </section>
      {resumoFalhou && (
        <Alert>
          <AlertDescription>
            Não foi possível atualizar as informações automáticas. As despesas
            cadastradas continuam disponíveis.
          </AlertDescription>
        </Alert>
      )}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <CardTitle>Despesas da plataforma</CardTitle>
              <CardDescription>
                Railway e despesas cadastradas, com conversão aproximada para
                reais.
              </CardDescription>
            </div>
            <Badge variant="secondary">Valores estimados</Badge>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <ul
            className="flex flex-col gap-4 md:hidden"
            aria-label="Despesas da plataforma"
          >
            <li className="flex flex-col gap-1 border-b pb-4">
              <div className="flex items-start justify-between gap-3">
                <strong>Railway</strong>
                <strong className="tabular-nums">
                  {railwayValor !== null && cambio !== null
                    ? `≈ ${dinheiro(railwayValor * cambio, "BRL")}`
                    : "Indisponível"}
                </strong>
              </div>
              <p className="text-sm text-muted-foreground">
                Projeção do ciclo:{" "}
                {railwayValor !== null
                  ? dinheiro(railwayValor, "USD")
                  : "indisponível"}{" "}
                · não é fatura
              </p>
              {resumo?.railway.disponivel &&
                resumo.railway.consumo_usd != null && (
                  <p className="text-sm text-muted-foreground">
                    Consumido: {dinheiro(resumo.railway.consumo_usd, "USD")}
                  </p>
                )}
              {resumo?.railway.periodo && (
                <p className="text-sm text-muted-foreground">
                  Fim do ciclo: {data(resumo.railway.periodo.end)}
                </p>
              )}
            </li>
            {despesas.map((item) => (
              <li key={item.id} className="flex flex-col gap-1 border-b pb-4">
                <div className="flex items-start justify-between gap-3">
                  <strong>{item.descricao}</strong>
                  <strong className="tabular-nums">
                    {item.moeda === "BRL"
                      ? dinheiro(item.valor, "BRL")
                      : cambio !== null
                        ? `≈ ${dinheiro(Number(item.valor) * cambio, "BRL")}`
                        : dinheiro(item.valor, "USD")}
                  </strong>
                </div>
                <p className="text-sm text-muted-foreground">
                  {periodicidade[item.periodicidade]} · informado manualmente
                  {item.moeda === "USD"
                    ? ` · ${dinheiro(item.valor, "USD")}`
                    : ""}
                </p>
                {item.moeda === "USD" && cambio === null && (
                  <p className="text-sm text-muted-foreground">
                    Conversão indisponível
                  </p>
                )}
                {item.vencimento && (
                  <p className="text-sm text-muted-foreground">
                    Vencimento: {data(item.vencimento)}
                    {diasAte(item.vencimento) < 0 ? " · vencida" : ""}
                  </p>
                )}
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => abrirEdicao(item)}
                  >
                    <Pencil data-icon="inline-start" /> Editar
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={salvando}
                    onClick={() => {
                      if (window.confirm("Excluir esta despesa?"))
                        void executar(() =>
                          http.delete(`/custos/despesas/${item.id}`),
                        );
                    }}
                  >
                    <Trash2 data-icon="inline-start" /> Excluir
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <div className="hidden md:block">
            <Table
              containerProps={{
                role: "region",
                "aria-label": "Tabela de despesas",
                tabIndex: 0,
              }}
            >
              <TableHeader>
                <TableRow>
                  <TableHead>Despesa</TableHead>
                  <TableHead>Frequência</TableHead>
                  <TableHead>Vencimento</TableHead>
                  <TableHead className="text-right">Valor informado</TableHead>
                  <TableHead className="text-right">Em reais</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell>
                    <strong>Railway</strong>
                    <p className="text-xs text-muted-foreground">
                      Projeção linear do ciclo, não é fatura
                    </p>
                  </TableCell>
                  <TableCell>Ciclo atual</TableCell>
                  <TableCell>
                    {resumo?.railway.periodo
                      ? `Fim do ciclo: ${data(resumo.railway.periodo.end)}`
                      : "—"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {railwayValor !== null
                      ? dinheiro(railwayValor, "USD")
                      : "Indisponível"}
                    {resumo?.railway.disponivel &&
                      resumo.railway.consumo_usd != null && (
                        <p className="text-xs text-muted-foreground">
                          Consumido:{" "}
                          {dinheiro(resumo.railway.consumo_usd, "USD")}
                        </p>
                      )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {railwayValor !== null && cambio !== null
                      ? `≈ ${dinheiro(railwayValor * cambio, "BRL")}`
                      : "—"}
                  </TableCell>
                  <TableCell />
                </TableRow>
                {despesas.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <strong>{item.descricao}</strong>
                      <p className="text-xs text-muted-foreground">
                        Informado manualmente
                      </p>
                    </TableCell>
                    <TableCell>{periodicidade[item.periodicidade]}</TableCell>
                    <TableCell>
                      {item.vencimento ? data(item.vencimento) : "—"}
                      {item.vencimento && diasAte(item.vencimento) < 0 && (
                        <p className="text-xs text-destructive">Vencida</p>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {dinheiro(item.valor, item.moeda)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {item.moeda === "BRL"
                        ? dinheiro(item.valor, "BRL")
                        : cambio !== null
                          ? `≈ ${dinheiro(Number(item.valor) * cambio, "BRL")}`
                          : "Cotação indisponível"}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Editar ${item.descricao}`}
                          onClick={() => abrirEdicao(item)}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Excluir ${item.descricao}`}
                          disabled={salvando}
                          onClick={() => {
                            if (window.confirm("Excluir esta despesa?"))
                              void executar(() =>
                                http.delete(`/custos/despesas/${item.id}`),
                              );
                          }}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {despesasDisponiveis && despesas.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Nenhuma despesa manual cadastrada.
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <CircleDollarSign className="size-4" />{" "}
            {cambio && resumo?.cotacao.data
              ? `US$ 1 ≈ ${dinheiro(cambio, "BRL")} · ${resumo.cotacao.fonte} · ${data(resumo.cotacao.data)}`
              : "Cotação do dólar indisponível."}{" "}
            {resumo &&
              `Consulta realizada em ${new Date(resumo.consultado_em).toLocaleString("pt-BR")}.`}{" "}
            O consumo Railway pode estar atrasado.
          </div>
        </CardContent>
      </Card>
      <Dialog
        open={modalAberto}
        onOpenChange={(open) => {
          if (!salvando) {
            setModalAberto(open);
            if (!open) setErro("");
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editando === null ? "Cadastrar nova despesa" : "Editar despesa"}
            </DialogTitle>
            <DialogDescription>
              Informe o valor e a frequência para acompanhar esse gasto na
              plataforma.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={salvar} className="flex flex-col gap-5">
            {erro && (
              <Alert variant="destructive">
                <AlertDescription>{erro}</AlertDescription>
              </Alert>
            )}
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="descricao">Descrição</FieldLabel>
                <Input
                  id="descricao"
                  value={form.descricao}
                  onChange={(e) =>
                    setForm({ ...form, descricao: e.target.value })
                  }
                  placeholder="Ex.: hospedagem"
                  required
                  maxLength={120}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="valor">Valor</FieldLabel>
                <Input
                  id="valor"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.valor}
                  onChange={(e) => setForm({ ...form, valor: e.target.value })}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="moeda">Moeda</FieldLabel>
                <Select
                  value={form.moeda}
                  onValueChange={(value) => {
                    if (value === "BRL" || value === "USD")
                      setForm({ ...form, moeda: value });
                  }}
                >
                  <SelectTrigger id="moeda">
                    <SelectValue>
                      {form.moeda === "BRL" ? "Real (BRL)" : "Dólar (USD)"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="BRL">Real (BRL)</SelectItem>
                      <SelectItem value="USD">Dólar (USD)</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="periodicidade">Frequência</FieldLabel>
                <Select
                  value={form.periodicidade}
                  onValueChange={(value) => {
                    if (
                      value === "mensal" ||
                      value === "anual" ||
                      value === "unica"
                    )
                      setForm({ ...form, periodicidade: value });
                  }}
                >
                  <SelectTrigger id="periodicidade">
                    <SelectValue>
                      {periodicidade[form.periodicidade]}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="mensal">Mensal</SelectItem>
                      <SelectItem value="anual">Anual</SelectItem>
                      <SelectItem value="unica">Única</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="vencimento">
                  Próximo vencimento (opcional)
                </FieldLabel>
                <Input
                  id="vencimento"
                  type="date"
                  value={form.vencimento}
                  onChange={(e) =>
                    setForm({ ...form, vencimento: e.target.value })
                  }
                />
              </Field>
            </FieldGroup>
            <DialogFooter>
              <Button
                variant="outline"
                type="button"
                disabled={salvando}
                onClick={() => setModalAberto(false)}
              >
                Cancelar
              </Button>
              <Button disabled={salvando} type="submit">
                {salvando ? "Salvando..." : "Salvar despesa"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {responsavel && (
        <details>
          <summary className="cursor-pointer text-sm text-muted-foreground">
            Gerenciar quem pode acessar
          </summary>
          <Card className="mt-3">
            <CardHeader>
              <CardTitle>Acessos autorizados</CardTitle>
              <CardDescription>
                Somente a responsável pode autorizar ou remover usuários.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {acessos.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <span>
                    {a.email}
                    {a.responsavel ? " · responsável" : ""}
                  </span>
                  {!a.responsavel && (
                    <Button
                      variant="outline"
                      disabled={salvando}
                      onClick={() => {
                        if (window.confirm("Remover este acesso?"))
                          void executar(() =>
                            http.delete(`/custos/acessos/${a.id}`),
                          );
                      }}
                    >
                      Remover
                    </Button>
                  )}
                </div>
              ))}
              <form
                className="flex flex-wrap gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void executar(async () => {
                    await http.post("/custos/acessos", { email });
                    setEmail("");
                  });
                }}
              >
                <Input
                  type="email"
                  aria-label="E-mail do usuário"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="E-mail de usuário existente"
                  required
                />
                <Button disabled={salvando} type="submit">
                  Autorizar usuário
                </Button>
              </form>
            </CardContent>
          </Card>
        </details>
      )}
    </div>
  );
}
