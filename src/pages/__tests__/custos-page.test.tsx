import { render, screen, waitFor } from "@testing-library/react";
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
      expect(screen.getByText("Cloudflare")).toBeInTheDocument(),
    );
    expect(
      screen.getByText(/informações automáticas estão indisponíveis/),
    ).toBeInTheDocument();
  });
});
