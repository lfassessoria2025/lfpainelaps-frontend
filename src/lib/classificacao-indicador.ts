import type { ClassificacaoIndicador } from "@/lib/api-types";

/** Rótulos das faixas publicadas nas notas metodológicas. A faixa vem sempre da API. */
export const ROTULO_CLASSIFICACAO: Record<ClassificacaoIndicador, string> = {
  otimo: "Ótimo",
  bom: "Bom",
  suficiente: "Suficiente",
  regular: "Regular",
};
