import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type {
  FechamentoMaisAcessoC1Out,
  MaisAcessoC1Out,
  PrefeituraOut,
} from "@/lib/api-types";
import { MaisAcessoPage } from "@/pages/mais-acesso-page";
import { maisAcessoService } from "@/services/mais-acesso";
import { analyticsService } from "@/services/analytics";
import { prefeiturasService } from "@/services/prefeituras";

vi.mock("@/services/mais-acesso", () => ({
  maisAcessoService: { list: vi.fn(), fechamento: vi.fn(), exportar: vi.fn() },
}));
vi.mock("@/services/analytics", () => ({
  analyticsService: { historico: vi.fn() },
}));
vi.mock("@/services/prefeituras", () => ({
  prefeiturasService: { list: vi.fn() },
}));

const PREFEITURA: PrefeituraOut = {
  id: 3,
  ibge_code: "3500000",
  name: "Pedregulho",
  active: true,
};

const equipe = (
  id: number,
  nome: string,
  ine: string,
  numerador: number,
  denominador: number,
  classificacao: MaisAcessoC1Out["classificacao"],
): MaisAcessoC1Out => ({
  id,
  data_referencia: "2026-11-06",
  versao_calculo: "MS-C1-2026-06-24",
  indicador: "C1",
  equipe_nome: nome,
  equipe_ine: ine,
  numerador,
  denominador,
  percentual: Math.round((10000 * numerador) / denominador) / 100,
  classificacao,
  created_at: "2026-11-06T00:00:00",
});

const EQUIPES = [
  equipe(1, "ESF -VILA PRIMAVERA", "0001592483", 65, 100, "otimo"),
  equipe(2, "ESF- BELA VISTA", "0001592424", 745, 1000, "regular"),
];

const FECHAMENTO: FechamentoMaisAcessoC1Out = {
  indicador: "C1",
  data_referencia: "2026-11-06",
  numerador: 810,
  denominador: 1100,
  percentual: 73.64,
  classificacao: "regular",
  equipes: EQUIPES,
};

beforeEach(() => {
  vi.mocked(prefeiturasService.list).mockResolvedValue([PREFEITURA]);
  vi.mocked(maisAcessoService.list).mockResolvedValue(EQUIPES);
  vi.mocked(maisAcessoService.fechamento).mockResolvedValue({
    ...FECHAMENTO,
    // Município propositalmente diferente para provar que a equipe não herda a faixa.
    classificacao: "otimo",
  });
  vi.mocked(analyticsService.historico).mockResolvedValue([]);
});

function cardClassificacao() {
  const titulo = screen.getByText("Classificação", { selector: "[data-slot='card-title']" });
  return titulo.closest("[data-slot='card']") as HTMLElement;
}

describe("MaisAcessoPage", () => {
  it("mostra a classificação de cada equipe na tabela", async () => {
    render(<MaisAcessoPage />);

    const tabela = await screen.findByRole("table");
    expect(within(tabela).getByRole("columnheader", { name: "Classificação" })).toBeInTheDocument();
    const bela = within(tabela).getByText("ESF- BELA VISTA").closest("tr") as HTMLElement;
    expect(within(bela).getByText("Regular")).toBeInTheDocument();
  });

  it("usa a classificação da equipe filtrada, não a do município", async () => {
    const user = userEvent.setup();
    render(<MaisAcessoPage />);
    await screen.findByRole("table");
    expect(within(cardClassificacao()).getByText("Ótimo")).toBeInTheDocument();

    await user.click(screen.getByRole("combobox", { name: "Filtrar por equipe" }));
    await user.click(await screen.findByRole("option", { name: /BELA VISTA/ }));

    expect(within(cardClassificacao()).getByText("Regular")).toBeInTheDocument();
  });
});
