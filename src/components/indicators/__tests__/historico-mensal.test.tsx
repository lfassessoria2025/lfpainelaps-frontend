import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HistoricoMensal } from "@/components/indicators/historico-mensal";
import type { SerieHistoricaPontoOut } from "@/lib/api-types";

const ponto = (
  data_referencia: string,
  equipe?: { nome: string; ine: string },
): SerieHistoricaPontoOut => ({
  importacao_id: 1,
  data_referencia,
  equipe_nome: equipe?.nome,
  equipe_ine: equipe?.ine,
  total_gestantes: 10,
  unidade: "percentual",
  valor_total: 50,
  praticas: [{
    pratica: "M1",
    titulo: "Indicador",
    total_gestantes: 10,
    total_cumprida: 5,
    percentual_cumprido: 50,
  }],
});

describe("HistoricoMensal", () => {
  it("renderiza datetime ISO do backend sem criar uma data inválida", () => {
    render(<HistoricoMensal pontos={[ponto("2026-10-01T00:00:00")] } />);

    expect(screen.getByText("outubro de 2026")).toBeInTheDocument();
    expect(screen.getByText("3º quadrimestre")).toBeInTheDocument();
  });

  it("mantém compatibilidade com referências somente de data", () => {
    render(<HistoricoMensal pontos={[ponto("2026-02-01")] } />);

    expect(screen.getByText("fevereiro de 2026")).toBeInTheDocument();
    expect(screen.getByText("1º quadrimestre")).toBeInTheDocument();
  });

  it("respeita o filtro externo de equipe usado pelos indicadores", () => {
    render(
      <HistoricoMensal
        pontos={[
          ponto("2026-10-01", { nome: "Equipe A", ine: "INE-A" }),
          ponto("2026-10-01", { nome: "Equipe B", ine: "INE-B" }),
        ]}
        equipeFiltro="INE-A"
        mostrarFiltroEquipe={false}
      />,
    );

    expect(screen.getAllByText("Equipe A").length).toBeGreaterThan(0);
    expect(screen.queryByText("Equipe B")).not.toBeInTheDocument();
  });

  it("mostra a classificação enviada pela API quando o indicador tem faixas", () => {
    render(
      <HistoricoMensal
        pontos={[
          { ...ponto("2026-09-01"), valor_total: 74.5, classificacao: "regular" },
          { ...ponto("2026-10-01"), valor_total: 34.77, classificacao: "bom" },
        ]}
      />,
    );

    // Uma coluna nos meses e outra no resumo acumulado.
    expect(screen.getAllByRole("columnheader", { name: "Classificação" })).toHaveLength(2);
    expect(screen.getByText("Regular")).toBeInTheDocument();
    expect(screen.getByText("Bom")).toBeInTheDocument();
  });

  it("não cria coluna de classificação para indicadores sem faixas", () => {
    render(<HistoricoMensal pontos={[ponto("2026-10-01")]} />);

    expect(screen.queryByRole("columnheader", { name: "Classificação" })).not.toBeInTheDocument();
  });

  it("mostra a faixa acumulada do quadrimestre no resumo", () => {
    render(
      <HistoricoMensal
        pontos={[
          { ...ponto("2026-09-01"), classificacao: "regular", classificacao_quadrimestre: "bom" },
          { ...ponto("2026-10-01"), classificacao: "suficiente", classificacao_quadrimestre: "bom" },
        ]}
      />,
    );

    const resumo = screen.getByText(/Acumulado ·/).closest("tr") as HTMLElement;
    expect(resumo).toHaveTextContent("Bom");
  });

  it("com um único mês filtrado, o resumo usa a faixa daquele mês", async () => {
    const user = userEvent.setup();
    render(
      <HistoricoMensal
        pontos={[
          { ...ponto("2026-09-01"), classificacao: "regular", classificacao_quadrimestre: "bom" },
          { ...ponto("2026-10-01"), classificacao: "suficiente", classificacao_quadrimestre: "bom" },
        ]}
      />,
    );

    await user.click(screen.getByRole("combobox", { name: "Filtrar histórico por mês" }));
    await user.click(await screen.findByRole("option", { name: "setembro de 2026" }));

    const resumo = screen.getByText(/Acumulado ·/).closest("tr") as HTMLElement;
    expect(resumo).toHaveTextContent("Regular");
    expect(resumo).not.toHaveTextContent("Bom");
  });

  const pontoComContagem = (
    data_referencia: string,
    numerador: number,
    denominador: number,
  ): SerieHistoricaPontoOut => ({
    ...ponto(data_referencia),
    total_gestantes: denominador,
    valor_total: (100 * numerador) / denominador,
    praticas: [
      {
        pratica: "M2",
        titulo: "Indicador",
        total_gestantes: denominador,
        total_cumprida: numerador,
        percentual_cumprido: (100 * numerador) / denominador,
      },
    ],
  });

  it("sem janela móvel, o resumo do quadrimestre soma os meses", () => {
    render(
      <HistoricoMensal
        pontos={[
          pontoComContagem("2026-09-01", 10, 100),
          pontoComContagem("2026-10-01", 30, 100),
        ]}
      />,
    );

    const resumo = screen.getByText(/Acumulado ·/).closest("tr") as HTMLElement;
    expect(resumo).toHaveTextContent("40");
    expect(resumo).toHaveTextContent("200");
    expect(screen.getByText("Resumo acumulado do quadrimestre")).toBeInTheDocument();
  });

  it("com janela móvel, o resumo mostra o último mês e não soma janelas que se sobrepõem", () => {
    render(
      <HistoricoMensal
        pontos={[
          pontoComContagem("2026-09-01", 552, 103),
          pontoComContagem("2026-10-01", 600, 110),
        ]}
        janelaMovelMeses={4}
      />,
    );

    const resumo = screen.getByText(/Último mês ·/).closest("tr") as HTMLElement;
    expect(resumo).toHaveTextContent("600");
    expect(resumo).toHaveTextContent("110");
    expect(resumo).not.toHaveTextContent("1.152"); // 552 + 600
    expect(screen.getByText("Resultado do quadrimestre (último mês)")).toBeInTheDocument();
    expect(screen.getByText(/últimos 4 meses até ele/)).toBeInTheDocument();
    expect(screen.queryByText(/Numerador acumulado/)).not.toBeInTheDocument();
  });

  it("com janela móvel, meses futuros sem importação (zerados) não viram o último mês", () => {
    const sintetico = (data: string): SerieHistoricaPontoOut => ({
      ...pontoComContagem(data, 0, 1),
      importacao_id: 0,
      total_gestantes: 0,
      valor_total: 0,
      praticas: [
        { pratica: "M2", titulo: "Indicador", total_gestantes: 0, total_cumprida: 0, percentual_cumprido: 0 },
      ],
    });
    render(
      <HistoricoMensal
        pontos={[
          pontoComContagem("2026-09-01", 552, 103),
          sintetico("2026-10-01"),
          sintetico("2026-11-01"),
          sintetico("2026-12-01"),
        ]}
        janelaMovelMeses={4}
      />,
    );

    const resumo = screen.getByText(/Último mês ·/).closest("tr") as HTMLElement;
    expect(resumo).toHaveTextContent("552");
    expect(resumo).toHaveTextContent("103");
  });
});

