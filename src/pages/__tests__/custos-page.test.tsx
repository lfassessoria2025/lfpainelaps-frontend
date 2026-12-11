import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { http } from "@/lib/http";
import { CustosPage } from "@/pages/custos-page";

vi.mock("@/lib/http", () => ({
  http: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
  ApiError: class ApiError extends Error {
    detail = "erro";
  },
}));

describe("CustosPage", () => {
  beforeEach(() => vi.clearAllMocks());

  it("não consulta dados financeiros quando o acesso é negado", async () => {
    vi.mocked(http.get).mockResolvedValue({
      permitido: false,
      responsavel: false,
    });
    render(<CustosPage />);
    expect(
      await screen.findByText("Você não tem acesso a esta página."),
    ).toBeInTheDocument();
    expect(http.get).toHaveBeenCalledTimes(1);
  });

  it("exibe despesas manuais mesmo se fontes externas falharem", async () => {
    vi.mocked(http.get).mockImplementation(async (url) => {
      if (url === "/custos/acesso")
        return { permitido: true, responsavel: false } as never;
      if (url === "/custos/despesas")
        return [
          {
            id: 1,
            descricao: "Cloudflare",
            valor: "0.00",
            moeda: "BRL",
            vencimento: null,
            periodicidade: "mensal",
          },
        ] as never;
      throw new Error("indisponível");
    });
    render(<CustosPage />);
    await waitFor(() =>
      expect(screen.getAllByText("Cloudflare").length).toBeGreaterThan(0),
    );
    expect(
      screen.getByText(/Não foi possível atualizar as informações automáticas/),
    ).toBeInTheDocument();
  });

  it("abre o formulário em modal e fecha após cadastrar", async () => {
    vi.mocked(http.get).mockImplementation(async (url) => {
      if (url === "/custos/acesso")
        return { permitido: true, responsavel: false } as never;
      if (url === "/custos/despesas") return [] as never;
      throw new Error("indisponível");
    });
    vi.mocked(http.post).mockResolvedValue({});
    render(<CustosPage />);
    fireEvent.click(
      await screen.findByRole("button", {
        name: /Cadastrar nova despesa mensal/,
      }),
    );
    const modal = await screen.findByRole("dialog");
    fireEvent.change(within(modal).getByLabelText("Descrição"), {
      target: { value: "Hospedagem" },
    });
    fireEvent.change(within(modal).getByLabelText("Valor"), {
      target: { value: "20" },
    });
    fireEvent.click(
      within(modal).getByRole("button", { name: "Salvar despesa" }),
    );
    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith("/custos/despesas", {
        descricao: "Hospedagem",
        valor: "20",
        moeda: "BRL",
        vencimento: null,
        periodicidade: "mensal",
      }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("mantém o modal aberto quando o cadastro falha", async () => {
    vi.mocked(http.get).mockImplementation(async (url) => {
      if (url === "/custos/acesso")
        return { permitido: true, responsavel: false } as never;
      if (url === "/custos/despesas") return [] as never;
      throw new Error("indisponível");
    });
    vi.mocked(http.post).mockRejectedValue(new Error("falhou"));
    render(<CustosPage />);
    fireEvent.click(
      await screen.findByRole("button", {
        name: /Cadastrar nova despesa mensal/,
      }),
    );
    const modal = await screen.findByRole("dialog");
    fireEvent.change(within(modal).getByLabelText("Descrição"), {
      target: { value: "Hospedagem" },
    });
    fireEvent.change(within(modal).getByLabelText("Valor"), {
      target: { value: "20" },
    });
    fireEvent.click(
      within(modal).getByRole("button", { name: "Salvar despesa" }),
    );
    expect(
      await within(modal).findByText("Não foi possível concluir a operação."),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("confirma que salvou quando apenas a atualização da tela falha", async () => {
    let consultas = 0;
    vi.mocked(http.get).mockImplementation(async (url) => {
      if (url === "/custos/acesso") {
        consultas += 1;
        if (consultas > 1) throw new Error("rede indisponível");
        return { permitido: true, responsavel: false } as never;
      }
      if (url === "/custos/despesas") return [] as never;
      throw new Error("indisponível");
    });
    vi.mocked(http.post).mockResolvedValue({});
    render(<CustosPage />);
    fireEvent.click(
      await screen.findByRole("button", {
        name: /Cadastrar nova despesa mensal/,
      }),
    );
    const modal = await screen.findByRole("dialog");
    fireEvent.change(within(modal).getByLabelText("Descrição"), {
      target: { value: "Hospedagem" },
    });
    fireEvent.change(within(modal).getByLabelText("Valor"), {
      target: { value: "20" },
    });
    fireEvent.click(
      within(modal).getByRole("button", { name: "Salvar despesa" }),
    );
    expect(
      await screen.findByText(
        /Alteração salva, mas não foi possível atualizar a tela/,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("soma somente despesas mensais à projeção convertida da Railway", async () => {
    vi.mocked(http.get).mockImplementation(async (url) => {
      if (url === "/custos/acesso")
        return { permitido: true, responsavel: false } as never;
      if (url === "/custos/despesas")
        return [
          {
            id: 1,
            descricao: "Mensal",
            valor: "20.00",
            moeda: "BRL",
            vencimento: null,
            periodicidade: "mensal",
          },
          {
            id: 2,
            descricao: "Anual",
            valor: "600.00",
            moeda: "BRL",
            vencimento: null,
            periodicidade: "anual",
          },
          {
            id: 3,
            descricao: "Externo",
            valor: "2.00",
            moeda: "USD",
            vencimento: null,
            periodicidade: "mensal",
          },
        ] as never;
      return {
        dominio: { disponivel: true, vencimento: "2028-08-03" },
        cotacao: {
          disponivel: true,
          valor: "5",
          data: "2026-12-10",
          fonte: "BCB",
        },
        railway: { disponivel: true, consumo_usd: "4", estimativa_usd: "10" },
        consultado_em: "2026-12-11T12:00:00Z",
      } as never;
    });
    render(<CustosPage />);
    expect(await screen.findByText(/Total:.*80,00/)).toBeInTheDocument();
    expect(
      screen.getByText(/Despesas anuais e únicas ficam fora deste total/),
    ).toBeInTheDocument();
  });

  it("informa subtotal incompleto quando a conversão não está disponível", async () => {
    vi.mocked(http.get).mockImplementation(async (url) => {
      if (url === "/custos/acesso")
        return { permitido: true, responsavel: false } as never;
      if (url === "/custos/despesas")
        return [
          {
            id: 1,
            descricao: "Serviço",
            valor: "20.00",
            moeda: "BRL",
            vencimento: null,
            periodicidade: "mensal",
          },
          {
            id: 2,
            descricao: "Dólar",
            valor: "5.00",
            moeda: "USD",
            vencimento: null,
            periodicidade: "mensal",
          },
        ] as never;
      return {
        dominio: { disponivel: false, vencimento: null },
        cotacao: { disponivel: false, valor: null, data: null, fonte: "BCB" },
        railway: { disponivel: true, consumo_usd: "4", estimativa_usd: "10" },
        consultado_em: "2026-12-11T12:00:00Z",
      } as never;
    });
    render(<CustosPage />);
    expect(await screen.findByText(/Subtotal:.*20,00/)).toBeInTheDocument();
    expect(screen.getByText(/Subtotal incompleto/)).toBeInTheDocument();
  });

  it("soma os valores convertidos arredondados exibidos em cada linha", async () => {
    vi.mocked(http.get).mockImplementation(async (url) => {
      if (url === "/custos/acesso")
        return { permitido: true, responsavel: false } as never;
      if (url === "/custos/despesas")
        return [
          {
            id: 1,
            descricao: "Um",
            valor: "0.01",
            moeda: "USD",
            vencimento: null,
            periodicidade: "mensal",
          },
          {
            id: 2,
            descricao: "Dois",
            valor: "0.01",
            moeda: "USD",
            vencimento: null,
            periodicidade: "mensal",
          },
        ] as never;
      return {
        dominio: { disponivel: true, vencimento: "2028-08-03" },
        cotacao: {
          disponivel: true,
          valor: "5.73",
          data: "2026-12-10",
          fonte: "BCB",
        },
        railway: { disponivel: true, consumo_usd: "0", estimativa_usd: "0" },
        consultado_em: "2026-12-11T12:00:00Z",
      } as never;
    });
    render(<CustosPage />);
    expect(await screen.findByText(/Total:.*0,12/)).toBeInTheDocument();
  });
});
