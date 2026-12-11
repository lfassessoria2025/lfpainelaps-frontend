import { useCallback, useEffect, useState, type FormEvent } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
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
const dinheiro = (valor: string | number, moeda: string) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: moeda }).format(
    Number(valor),
  );
const data = (valor: string) => {
  const dia = valor.slice(0, 10);
  return `${dia.slice(8, 10)}/${dia.slice(5, 7)}/${dia.slice(0, 4)}`;
};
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
  const [acessos, setAcessos] = useState<Acesso[]>([]);
  const [form, setForm] = useState(vazio);
  const [editando, setEditando] = useState<number | null>(null);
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
    const [dados, itens] = await Promise.allSettled([
      http.get<Resumo>("/custos/resumo"),
      http.get<Despesa[]>("/custos/despesas"),
    ]);
    if (dados.status === "fulfilled") {
      setResumo(dados.value);
      setResumoFalhou(false);
    } else {
      setResumo(null);
      setResumoFalhou(true);
    }
    if (itens.status === "fulfilled") setDespesas(itens.value);
    else {
      setDespesas([]);
      setErro("Não foi possível carregar as despesas cadastradas.");
    }
    if (acesso.responsavel)
      setAcessos(await http.get<Acesso[]>("/custos/acessos"));
  }, []);

  useEffect(() => {
    void carregar().catch(() => {
      setPermitido(false);
      setErro("Não foi possível carregar os custos.");
    });
  }, [carregar]);
  async function executar(acao: () => Promise<unknown>) {
    setErro("");
    setSalvando(true);
    try {
      await acao();
      await carregar();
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

  const taxa = resumo?.cotacao.disponivel ? Number(resumo.cotacao.valor) : null;
  const expiracao = resumo?.dominio.vencimento;
  const dias = expiracao ? diasAte(expiracao) : null;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Custos e renovações"
        description="Acompanhe o consumo dos serviços e as próximas renovações."
      />
      {erro && (
        <Alert variant="destructive">
          <AlertDescription>{erro}</AlertDescription>
        </Alert>
      )}
      {!resumo ? (
        resumoFalhou ? (
          <Alert>
            <AlertDescription>
              As informações automáticas estão indisponíveis no momento.
            </AlertDescription>
          </Alert>
        ) : (
          <Spinner />
        )
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>Railway</CardTitle>
              <CardDescription>
                Consumo do workspace no ciclo atual
              </CardDescription>
            </CardHeader>
            <CardContent>
              {resumo.railway.disponivel && resumo.railway.consumo_usd ? (
                <div className="flex flex-col gap-2">
                  <strong>{dinheiro(resumo.railway.consumo_usd, "USD")}</strong>
                  {taxa && (
                    <span>
                      ≈{" "}
                      {dinheiro(
                        Number(resumo.railway.consumo_usd) * taxa,
                        "BRL",
                      )}
                    </span>
                  )}
                  <span>
                    Projeção linear do consumo:{" "}
                    {resumo.railway.estimativa_usd
                      ? dinheiro(resumo.railway.estimativa_usd, "USD")
                      : "indisponível"}
                    {resumo.railway.estimativa_usd && taxa
                      ? ` (≈ ${dinheiro(Number(resumo.railway.estimativa_usd) * taxa, "BRL")})`
                      : ""}
                  </span>
                  <span>
                    A projeção mantém o ritmo médio atual; não é a fatura final.
                    O consumo informado pela Railway pode estar atrasado.
                  </span>
                  {resumo.railway.periodo && (
                    <span>Ciclo até {data(resumo.railway.periodo.end)}</span>
                  )}
                </div>
              ) : (
                <span>
                  Indisponível:{" "}
                  {resumo.railway.motivo || "não foi possível consultar"}.
                </span>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Domínio</CardTitle>
              <CardDescription>
                Registro.br · lfpainelaps.com.br
              </CardDescription>
            </CardHeader>
            <CardContent>
              {expiracao ? (
                <p>
                  Expira em {data(expiracao)} (
                  {dias !== null && dias >= 0
                    ? `${dias} dias restantes`
                    : "vencido"}
                  ).
                </p>
              ) : (
                <p>Vencimento indisponível.</p>
              )}
              <p>O valor da renovação pode ser cadastrado abaixo.</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Cotação do dólar</CardTitle>
              <CardDescription>Conversão aproximada</CardDescription>
            </CardHeader>
            <CardContent>
              {taxa && resumo.cotacao.data ? (
                <p>
                  US$ 1 ≈ {dinheiro(taxa, "BRL")}
                  <br />
                  {resumo.cotacao.fonte} · {data(resumo.cotacao.data)}
                </p>
              ) : (
                <p>Cotação indisponível.</p>
              )}
              <p>Taxas e impostos podem alterar o valor final.</p>
            </CardContent>
          </Card>
        </div>
      )}
      {resumo && (
        <p className="text-sm text-muted-foreground">
          Consulta realizada em{" "}
          {new Date(resumo.consultado_em).toLocaleString("pt-BR")}.
        </p>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Despesas cadastradas</CardTitle>
          <CardDescription>
            Valores informados manualmente; não representam cobrança confirmada.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {despesas.length === 0 && <p>Nenhuma despesa cadastrada.</p>}
          {despesas.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 border-b pb-3"
            >
              <div>
                <strong>{item.descricao}</strong>
                <p>
                  {dinheiro(item.valor, item.moeda)} · {item.periodicidade}
                  {item.vencimento
                    ? ` · vencimento ${data(item.vencimento)} (${diasAte(item.vencimento) < 0 ? "vencida" : `${diasAte(item.vencimento)} dias`})`
                    : ""}
                </p>
                {item.moeda === "USD" && taxa && (
                  <p>≈ {dinheiro(Number(item.valor) * taxa, "BRL")}</p>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setEditando(item.id);
                    setForm({
                      descricao: item.descricao,
                      valor: item.valor,
                      moeda: item.moeda,
                      periodicidade: item.periodicidade,
                      vencimento: item.vencimento || "",
                    });
                  }}
                >
                  Editar
                </Button>
                <Button
                  variant="outline"
                  disabled={salvando}
                  onClick={() => {
                    if (window.confirm("Excluir esta despesa?"))
                      void executar(() =>
                        http.delete(`/custos/despesas/${item.id}`),
                      );
                  }}
                >
                  Excluir
                </Button>
              </div>
            </div>
          ))}
          <form onSubmit={salvar} className="flex flex-col gap-4">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="descricao">Descrição</FieldLabel>
                <Input
                  id="descricao"
                  value={form.descricao}
                  onChange={(e) =>
                    setForm({ ...form, descricao: e.target.value })
                  }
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
                <select
                  id="moeda"
                  value={form.moeda}
                  onChange={(e) =>
                    setForm({ ...form, moeda: e.target.value as "BRL" | "USD" })
                  }
                >
                  <option value="BRL">Real</option>
                  <option value="USD">Dólar</option>
                </select>
              </Field>
              <Field>
                <FieldLabel htmlFor="periodicidade">Periodicidade</FieldLabel>
                <select
                  id="periodicidade"
                  value={form.periodicidade}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      periodicidade: e.target
                        .value as typeof form.periodicidade,
                    })
                  }
                >
                  <option value="mensal">Mensal</option>
                  <option value="anual">Anual</option>
                  <option value="unica">Única</option>
                </select>
              </Field>
              <Field>
                <FieldLabel htmlFor="vencimento">Próximo vencimento</FieldLabel>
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
            <div className="flex gap-2">
              <Button disabled={salvando} type="submit">
                {editando === null ? "Adicionar despesa" : "Salvar alteração"}
              </Button>
              {editando !== null && (
                <Button
                  variant="outline"
                  type="button"
                  onClick={() => {
                    setForm(vazio);
                    setEditando(null);
                  }}
                >
                  Cancelar
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>
      {responsavel && (
        <Card>
          <CardHeader>
            <CardTitle>Quem pode acessar</CardTitle>
            <CardDescription>
              Somente a responsável pode autorizar ou remover usuários.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {acessos.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between gap-2"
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
      )}
    </div>
  );
}
