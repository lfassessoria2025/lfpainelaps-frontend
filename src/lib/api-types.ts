/**
 * Tipos do contrato HTTP do backend (FastAPI). Espelham 1:1 os schemas Pydantic
 * em `saude-backend/app/schemas/*.py` — não inventar campo que não exista lá.
 * Este arquivo é só forma de dado; nenhuma regra de negócio ou autorização aqui.
 */

// ---------------------------------------------------------------------------
// Auth (app/schemas/auth.py)
// ---------------------------------------------------------------------------

export type UserStatus = "convidado" | "ativo" | "desativado";

export interface UserOut {
  id: number;
  email: string;
  name: string | null;
  is_admin: boolean;
  status: UserStatus;
  /** Capacidades efetivas calculadas pelo backend; serve apenas para adaptar a UI. */
  permissions: Permission[];
}

// app/schemas/users.py — usado na gestão de equipe (GET /users), nunca inclui
// password_hash nem qualquer token.
export interface UserSummaryOut {
  id: number;
  email: string;
  name: string | null;
  is_admin: boolean;
  status: UserStatus;
  role_id: number | null;
  prefeitura_ids: number[];
  access_scopes: UserAccessScopeOut[];
  current_term_version: string | null;
  current_term_accepted_at: string | null;
}

export interface LoginRequest {
  email: string;
  senha: string;
}

export interface AcceptInvitationRequest {
  token: string | null;
  senha: string;
  term_id: number;
  term_content_sha256: string;
  term_acknowledged: true;
}

export interface InvitationTermRequest {
  token: string | null;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string | null;
  senha: string;
}

// Edição do próprio perfil (PATCH /auth/me e POST /auth/me/trocar-senha).
export interface UpdateProfileRequest {
  name: string;
}

export interface ChangePasswordRequest {
  senha_atual: string;
  senha_nova: string;
}

// ---------------------------------------------------------------------------
// Permissions (app/schemas/permissions.py, app/domain/permissions.py)
// ---------------------------------------------------------------------------

export type Permission =
  | "relatorio.visualizar"
  | "relatorio.baixar"
  | "relatorio.gestante.visualizar"
  | "relatorio.crianca.visualizar"
  | "relatorio.mulher.visualizar"
  | "relatorio.idoso.visualizar"
  | "relatorio.diabetes.visualizar"
  | "relatorio.hipertensao.visualizar"
  | "relatorio.saude_bucal.visualizar"
  | "relatorio.emulti.visualizar"
  | "relatorio.emulti.m1.visualizar"
  | "relatorio.emulti.m2.visualizar"
  | "relatorio.c1.visualizar"
  | "relatorio.vinculo.visualizar"
  | "dump.upload"
  | "cargo.criar"
  | "cargo.editar"
  | "cargo.excluir"
  | "cargo.visualizar"
  | "equipe.gerenciar"
  | "prefeitura.gerenciar"
  | "prefeitura.atribuir";

export interface PermissionCatalogOut {
  permissions: Permission[];
}

// ---------------------------------------------------------------------------
// Roles (app/schemas/roles.py)
// ---------------------------------------------------------------------------

export interface RoleOut {
  id: number;
  name: string;
  permissions: Permission[];
}

export interface UserAccessScopeIn {
  prefeitura_id: number;
  all_teams: boolean;
  team_keys: string[];
}

export interface UserAccessScopeOut extends UserAccessScopeIn {
  prefeitura_name: string;
}

export interface UserTeamOut {
  key: string;
  name: string | null;
  ine: string | null;
}

export interface UserTeamCatalogOut {
  prefeitura_id: number;
  teams: UserTeamOut[];
}

export interface RoleCreate {
  name: string;
  permissions: Permission[];
}

export type RoleUpdate = RoleCreate;

// ---------------------------------------------------------------------------
// Users / convites (app/schemas/users.py)
// ---------------------------------------------------------------------------

export interface RoleAssignment {
  role_id: number | null;
}

export interface UserManagementUpdate {
  name?: string | null;
  role_id?: number | null;
  prefeitura_ids?: number[];
  access_scopes?: UserAccessScopeIn[];
  motivo: string;
}

export interface UserStatusChange {
  motivo: string;
}

export interface InvitationCreate {
  email: string;
  role_id: number | null;
  access_scopes?: UserAccessScopeIn[];
}

export interface InvitationOut {
  user_id: number;
  token: string;
  email_agendado: boolean;
}

// ---------------------------------------------------------------------------
// Termo de responsabilidade e sigilo
// ---------------------------------------------------------------------------

export interface ResponsibilityTermOut {
  id: number;
  version: string;
  title: string;
  content: string;
  content_sha256: string;
  effective_at: string;
  accepted: boolean;
}

export interface ResponsibilityTermAcceptance {
  term_id: number;
  content_sha256: string;
  acknowledged: true;
}

export type AcceptedResponsibilityTermCopyOut = Omit<ResponsibilityTermOut, "accepted"> & {
  accepted_at: string;
};

// ---------------------------------------------------------------------------
// Prefeituras (app/schemas/prefeituras.py)
// ---------------------------------------------------------------------------

export interface PrefeituraOut {
  id: number;
  ibge_code: string;
  name: string;
  active: boolean;
}

export interface PrefeituraCreate {
  ibge_code: string;
  name: string;
}

export interface PrefeituraUpdate {
  name: string;
}

export interface PrefeituraMembers {
  prefeitura_ids: number[];
}

// ---------------------------------------------------------------------------
// Importações (app/schemas/importacoes.py, app/domain/importacao.py)
// ---------------------------------------------------------------------------

/** Máquina de estados da importação — ordem reflete o fluxo esperado. */
export type ImportacaoStatus =
  | "aguardando_upload"
  | "recebido"
  | "validando"
  | "pronto_para_restaurar"
  | "restaurando"
  | "staging_preflight_validado"
  | "validando_arquivo"
  | "arquivo_validado"
  | "restaurando_arquivo"
  | "staging_restaurado"
  | "extraindo"
  | "concluido"
  | "substituido"
  | "falhou"
  | "expirado";

/** Ação de recuperação decidida pela API, nunca inferida pelo navegador. */
export type ImportacaoRecoveryAction = "nenhuma" | "retentar" | "reenviar";

/** Status que indicam processamento em andamento (front pode fazer polling). */
export const IMPORTACAO_STATUS_EM_ANDAMENTO: ReadonlySet<ImportacaoStatus> = new Set([
  "recebido",
  "validando",
  "restaurando",
  "staging_preflight_validado",
  "validando_arquivo",
  "arquivo_validado",
  "restaurando_arquivo",
  "staging_restaurado",
  "extraindo",
]);

export const IMPORTACAO_STATUS_TERMINAL: ReadonlySet<ImportacaoStatus> = new Set([
  "concluido",
  "substituido",
  "falhou",
  "expirado",
]);

export interface ImportacaoOut {
  id: string; // UUID (public_id)
  status: ImportacaoStatus;
  display_name: string;
  expected_size_bytes: number;
  created_at: string; // ISO datetime
  last_failure_code: string | null;
  /** Contrato do backend para uma leva terminal. Em rollout parcial, ausência
   * significa que não há ação segura a oferecer. */
  recovery_action?: ImportacaoRecoveryAction;
  /** Metadados opcionais de acompanhamento. Versões anteriores da API não os
   * retornam; a interface continua mostrando apenas o que consegue afirmar. */
  updated_at?: string; // ISO datetime da última transição persistida
  processing_heartbeat_at?: string | null; // ISO datetime do último sinal do worker
  restoration_attempts?: number;
}

export interface ImportacaoCreate {
  display_name: string;
  expected_size_bytes: number;
  /** Confirmação digitada pelo operador. O backend compara com a prefeitura
   * da rota e registra a decisão antes de aceitar o upload. */
  destination_confirmation_ibge_code: string;
}

export interface UploadInstructionsOut {
  url: string;
  method: string;
  headers: Record<string, string>;
  expires_at: string; // ISO datetime
}

/** Contrato de upload multipart. O servidor é a fonte de verdade para as
 * partes concluídas; o navegador nunca persiste URLs pré-assinadas. */
export interface MultipartSessionOut {
  part_size_bytes: number;
  total_parts: number;
  /** Mantido enquanto houver clientes anteriores. Para retomar/completar, use
   * accepted_parts, que inclui o ETag confirmado pelo armazenamento. */
  uploaded_parts: number[];
  accepted_parts: MultipartCompletePart[];
}

export interface MultipartPartOut extends UploadInstructionsOut {
  part_number: number;
}

export interface MultipartCompletePart {
  part_number: number;
  etag: string;
}

// ---------------------------------------------------------------------------
// Indicador C3 — gestante/puerpério (app/schemas/gestante.py)
// ---------------------------------------------------------------------------

export type AcaoCondicaoAutorreferida =
  | "inserir"
  | "remover"
  | "nenhuma_acao"
  | "revisar_cadastro";

export type MotivoAcaoCondicao =
  | "dados_legados_sem_avaliacao"
  | "cadastro_coerente"
  | "condicao_nao_marcada"
  | "condicao_ainda_marcada"
  | "cadastro_ausente_ou_nao_informado"
  | "estado_esperado_indeterminado"
  | "registro_historico";

export type RecorteGestante =
  | "atual"
  | "quadrimestre_atual"
  | "quadrimestre_anterior";

export type StatusAcompanhamentoPratica =
  | "completa"
  | "parcial"
  | "pendente"
  | "fora_do_prazo";

export interface GestanteAcompanhamentoOut {
  id: number;
  nome_cidadao: string;
  data_nascimento: string | null; // ISO date
  equipe_nome: string | null;
  equipe_ine: string | null;
  micro_area: string | null;
  recorte: RecorteGestante;
  periodo_inicio: string;
  periodo_fim: string;
  dt_inicio_gestacao: string; // ISO date
  dt_fim_gestacao: string; // ISO date
  dt_fim_puerperio: string; // ISO date
  semanas_gestacao: number;
  excluida_por_aborto: boolean;
  pratica_a_captacao_precoce: boolean;
  pratica_b_consultas: number;
  pratica_c_pressao: number;
  pratica_d_peso_altura: number;
  pratica_e_vd_gestacao: number;
  pratica_f_vacina_dtpa: boolean;
  pratica_g_exames_1t: boolean;
  pratica_h_exames_3t: boolean;
  pratica_k_saude_bucal: boolean;
  pratica_i_consulta_puerperio: boolean;
  pratica_j_vd_puerperio: boolean;
  pontuacao_total: number;
  condicao_gestante_acao: AcaoCondicaoAutorreferida;
  condicao_gestante_motivo: MotivoAcaoCondicao;
  condicao_gestante_data_referencia: string | null; // ISO date do dump
  condicao_gestante_em_alguma_fci: boolean;
  created_at: string; // ISO datetime
  situacao_praticas: Record<
    "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I" | "J" | "K",
    StatusAcompanhamentoPratica
  >;
}

export interface EquipeGestanteOut {
  chave: string;
  nome: string | null;
  ine: string | null;
  total_gestantes: number;
  sem_equipe: boolean;
}

export interface MicroAreaGestanteOut {
  chave: string;
  codigo: string | null;
  total_gestantes: number;
  sem_micro_area: boolean;
}

// Agregado sem dado nominal (app/schemas/gestante.py: MetricaPraticaOut/MetricasIndicadorOut)
// — usado pela aba de Analytics, nunca traz nome/data de nascimento individual.
export interface MetricaPraticaOut {
  pratica: string;
  titulo: string;
  total_gestantes: number;
  total_cumprida: number;
  percentual_cumprido: number;
  unidade?: "percentual" | "contagem" | "media" | "pontuacao";
  valor?: number | null;
}

export interface MetricasIndicadorOut {
  prefeitura_id: number;
  prefeitura_nome: string;
  total_gestantes: number;
  praticas: MetricaPraticaOut[];
  unidade?: "percentual" | "contagem" | "media" | "pontuacao" | "misto";
  valor_total?: number | null;
}

export interface AnalyticsMetricOut {
  codigo: string;
  titulo: string;
  unidade: "percentual" | "contagem" | "media" | "pontuacao";
  valor: number | null;
  numerador?: number | null;
  denominador?: number | null;
  percentual?: number | null;
  total_aplicaveis?: number | null;
  total_concluidas?: number | null;
}

export interface AnalyticsSnapshotOut {
  indicador: string;
  indicador_nome: string;
  prefeitura_id: number;
  prefeitura_nome: string;
  data_referencia: string | null;
  total_elegiveis: number | null;
  valor_total: number | null;
  unidade: "percentual" | "contagem" | "media" | "pontuacao" | "misto";
  praticas: AnalyticsMetricOut[];
}

export interface MetricasEquipeGestanteOut {
  chave: string;
  nome: string | null;
  ine: string | null;
  total_gestantes: number;
  sem_equipe: boolean;
  praticas: MetricaPraticaOut[];
}

export type StatusPraticaFechamentoC3 =
  | "concluida"
  | "recuperavel"
  | "aguardar_desfecho"
  | "prazo_encerrado";
export type StatusGestacaoFechamentoC3 = "aberta" | "fechada" | "aborto";

export interface PraticaFechamentoC3Out {
  pratica: "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I" | "J" | "K";
  titulo: string;
  status: StatusPraticaFechamentoC3;
  valor: number;
  meta: number;
  pontos: number;
  orientacao: string;
}

export interface GestanteFechamentoC3Out {
  nome_cidadao: string;
  data_nascimento: string | null;
  equipe_nome: string | null;
  equipe_ine: string | null;
  micro_area: string | null;
  dt_inicio_gestacao: string;
  data_fechamento: string;
  data_fechamento_confirmada: boolean;
  dias_restantes: number;
  status: StatusGestacaoFechamentoC3;
  pontuacao_total: number;
  praticas: PraticaFechamentoC3Out[];
}

export interface MesFechamentoC3Out {
  ano_mes: string;
  status: "encerrado" | "em_andamento" | "previsto";
  total_gestantes: number;
  total_abertas: number;
  total_fechadas: number;
  total_100_pontos: number;
  media_pontuacao: number;
}

export interface FechamentoC3Out {
  data_referencia: string | null;
  quadrimestre: string | null;
  quadrimestre_inicio: string | null;
  quadrimestre_fim: string | null;
  resumo: {
    fecham_no_quadrimestre: number;
    abertas: number;
    fechadas: number;
    abortos: number;
    total_100_pontos: number;
    media_pontuacao_fechadas: number;
  };
  meses: MesFechamentoC3Out[];
  abertas: GestanteFechamentoC3Out[];
  fechadas: GestanteFechamentoC3Out[];
}

// ---------------------------------------------------------------------------
// Crianças — indicador C2 (app/schemas/crianca.py)
// ---------------------------------------------------------------------------

export interface CriancaAcompanhamentoOut {
  id: number;
  data_referencia: string;
  nome_cidadao: string;
  data_nascimento: string;
  idade_meses: number;
  equipe_nome: string | null;
  equipe_ine: string | null;
  micro_area: string | null;
  primeira_consulta_data: string | null;
  pratica_a_primeira_consulta_30_dias: boolean;
  pratica_b_consultas_puericultura: number;
  pratica_c_peso_altura: number;
  pratica_d_primeira_visita_30_dias: boolean;
  pratica_d_segunda_visita_6_meses: boolean;
  pratica_d_total_visitas_6_meses: number;
  pratica_d_automatica_eap: boolean;
  pratica_d_visitas_completas: boolean;
  vacina_dtp_doses: number;
  vacina_hepatite_b_doses: number;
  vacina_hib_doses: number;
  vacina_polio_doses: number;
  vacina_triplice_viral_doses: number;
  vacina_pneumococica_doses: number;
  pratica_e_esquema_vacinal_completo: boolean;
  pontuacao_total: number;
  created_at: string;
  situacao_praticas: Record<"A" | "B" | "C" | "D" | "E", StatusAcompanhamentoPratica>;
}

export interface EquipeCriancaOut {
  chave: string;
  nome: string | null;
  ine: string | null;
  total_criancas: number;
  sem_equipe: boolean;
}

export interface MicroAreaCriancaOut {
  chave: string;
  codigo: string | null;
  total_criancas: number;
  sem_micro_area: boolean;
}

export interface MetricaPraticaC2Out {
  pratica: string;
  titulo: string;
  total_criancas: number;
  total_cumprida: number;
  percentual_cumprido: number;
}

export interface MetricasEquipeCriancaOut {
  chave: string;
  nome: string | null;
  ine: string | null;
  total_criancas: number;
  sem_equipe: boolean;
  praticas: MetricaPraticaC2Out[];
}

export type StatusPrazoPraticaC2 = "concluida" | "recuperavel" | "avaliar" | "prazo_encerrado";
export type StatusFechamentoC2 = "completa" | "acao_prioritaria" | "acompanhar" | "encerrada";
export type StatusVacinalC2 = "completo" | "atrasado" | "no_prazo";

export interface PraticaFechamentoC2Out {
  pratica: "A" | "B" | "C" | "D" | "E";
  titulo: string;
  status: StatusPrazoPraticaC2;
  valor: number;
  meta: number;
  orientacao: string;
}

export interface CriancaFechamentoC2Out {
  nome_cidadao: string;
  data_nascimento: string;
  idade_meses: number;
  data_limite: string;
  dias_restantes: number;
  equipe_nome: string | null;
  equipe_ine: string | null;
  micro_area: string | null;
  pontuacao_total: number;
  status: StatusFechamentoC2;
  data_ultima_avaliacao: string;
  status_vacinal: StatusVacinalC2;
  status_vacinal_descricao: string;
  praticas: PraticaFechamentoC2Out[];
}

export interface MesFechamentoC2Out {
  ano_mes: string;
  status: "encerrado" | "em_andamento" | "previsto";
  total_criancas: number;
  total_100_pontos: number;
  total_abaixo_100: number;
  media_pontuacao: number;
}

export interface FechamentoC2Out {
  data_referencia: string | null;
  quadrimestre: string | null;
  quadrimestre_inicio: string | null;
  quadrimestre_fim: string | null;
  resumo: {
    fecham_no_quadrimestre: number;
    precisam_acao: number;
    completas_antes_dos_2_anos: number;
    encerradas_no_quadrimestre: number;
    media_pontuacao_encerradas: number;
  };
  meses: MesFechamentoC2Out[];
  em_acompanhamento: CriancaFechamentoC2Out[];
  encerradas: CriancaFechamentoC2Out[];
}

// ---------------------------------------------------------------------------
// Mulheres — indicador C7 (app/schemas/mulher.py)
// ---------------------------------------------------------------------------

export interface MulherAcompanhamentoOut {
  id: number;
  data_referencia: string;
  versao_calculo: string;
  nome_cidadao: string;
  data_nascimento: string;
  equipe_nome: string | null;
  equipe_ine: string | null;
  micro_area: string | null;
  pratica_a_aplicavel: boolean;
  pratica_a_concluida: boolean;
  pratica_a_evidencia_data: string | null;
  pratica_a_valida_ate: string | null;
  pratica_b_aplicavel: boolean;
  pratica_b_concluida: boolean;
  pratica_b_evidencia_data: string | null;
  pratica_c_aplicavel: boolean;
  pratica_c_concluida: boolean;
  pratica_c_evidencia_data: string | null;
  pratica_c_valida_ate: string | null;
  pratica_d_aplicavel: boolean;
  pratica_d_concluida: boolean;
  pratica_d_evidencia_data: string | null;
  pratica_d_valida_ate: string | null;
  pontos_obtidos: number;
  pontos_aplicaveis: number;
  created_at: string;
}

export interface EquipeMulherOut {
  chave: string;
  nome: string | null;
  ine: string | null;
  total_mulheres: number;
  sem_equipe: boolean;
}

export interface MicroAreaMulherOut {
  chave: string;
  codigo: string | null;
  total_mulheres: number;
  sem_micro_area: boolean;
}

export interface ResumoFechamentoC7Out {
  total_mulheres: number;
  total_completas: number;
  total_pendentes: number;
  pontuacao_indicador: number;
}

export interface PraticaFechamentoC7Out {
  pratica: "A" | "B" | "C" | "D";
  titulo: string;
  peso: number;
  total_aplicaveis: number;
  total_concluidas: number;
  percentual_cobertura: number;
  contribuicao_pontos: number;
}

export interface MulherFechamentoC7Out {
  id: number;
  nome_cidadao: string;
  data_nascimento: string;
  equipe_nome: string | null;
  equipe_ine: string | null;
  micro_area: string | null;
  pontos_obtidos: number;
  pontos_aplicaveis: number;
  status: "completa" | "pendente";
  praticas_pendentes: Array<"A" | "B" | "C" | "D">;
}

export interface FechamentoC7Out {
  data_referencia: string | null;
  quadrimestre: string | null;
  quadrimestre_inicio: string | null;
  quadrimestre_fim: string | null;
  resumo: ResumoFechamentoC7Out;
  praticas: PraticaFechamentoC7Out[];
  itens: MulherFechamentoC7Out[];
}

export interface IdosoAcompanhamentoOut {
  id: number;
  data_referencia: string;
  versao_calculo: string;
  nome_cidadao: string;
  data_nascimento: string;
  equipe_nome: string | null;
  equipe_ine: string | null;
  micro_area: string | null;
  pratica_a_consulta: boolean;
  pratica_a_evidencia_data: string | null;
  pratica_b_peso_altura: boolean;
  pratica_c_visitas: boolean;
  pratica_c_primeira_visita_data: string | null;
  pratica_c_segunda_visita_data: string | null;
  pratica_c_automatica_eap: boolean;
  pratica_d_influenza: boolean;
  pratica_d_evidencia_data: string | null;
  pontos_obtidos: number;
  created_at: string;
}

export interface EquipeIdosoOut {
  chave: string;
  nome: string | null;
  ine: string | null;
  total_idosos: number;
  sem_equipe: boolean;
}

export interface MicroAreaIdosoOut {
  chave: string;
  codigo: string | null;
  total_idosos: number;
  sem_micro_area: boolean;
}

export interface PraticaFechamentoC6Out {
  pratica: "A" | "B" | "C" | "D";
  titulo: string;
  peso: number;
  total_aplicaveis: number;
  total_concluidas: number;
  percentual_cobertura: number;
  contribuicao_pontos: number;
}

export interface IdosoFechamentoC6Out {
  id: number;
  nome_cidadao: string;
  data_nascimento: string;
  equipe_nome: string | null;
  equipe_ine: string | null;
  micro_area: string | null;
  pontos_obtidos: number;
  status: "completo" | "pendente";
  praticas_pendentes: Array<"A" | "B" | "C" | "D">;
}

export interface FechamentoC6Out {
  data_referencia: string | null;
  quadrimestre: string | null;
  quadrimestre_inicio: string | null;
  quadrimestre_fim: string | null;
  resumo: {
    total_idosos: number;
    total_completos: number;
    total_pendentes: number;
    pontuacao_indicador: number;
    classificacao: "otimo" | "bom" | "suficiente" | "regular";
  };
  praticas: PraticaFechamentoC6Out[];
  itens: IdosoFechamentoC6Out[];
}

export interface DiabetesAcompanhamentoOut {
  id: number;
  data_referencia: string;
  versao_calculo: string;
  nome_cidadao: string;
  data_nascimento: string;
  equipe_nome: string | null;
  equipe_ine: string | null;
  micro_area: string | null;
  diagnostico_codigo: string;
  diagnostico_sistema: string;
  diagnostico_evidencia_data: string;
  pratica_a_consulta: boolean;
  pratica_a_evidencia_data: string | null;
  pratica_b_pressao: boolean;
  pratica_c_peso_altura: boolean;
  pratica_d_visitas: boolean;
  pratica_d_primeira_visita_data: string | null;
  pratica_d_segunda_visita_data: string | null;
  pratica_d_automatica_eap: boolean;
  pratica_e_hemoglobina_glicada: boolean;
  pratica_e_evidencia_data: string | null;
  pratica_e_procedimento: string | null;
  pratica_f_avaliacao_pes: boolean;
  pratica_f_evidencia_data: string | null;
  pontos_obtidos: number;
  created_at: string;
}

export interface EquipeDiabetesOut {
  chave: string;
  nome: string | null;
  ine: string | null;
  total_pessoas: number;
  sem_equipe: boolean;
}

export interface MicroAreaDiabetesOut {
  chave: string;
  codigo: string | null;
  total_pessoas: number;
  sem_micro_area: boolean;
}

export interface PraticaFechamentoC4Out {
  pratica: "A" | "B" | "C" | "D" | "E" | "F";
  titulo: string;
  peso: number;
  total_aplicaveis: number;
  total_concluidas: number;
  percentual_cobertura: number;
  contribuicao_pontos: number;
}

export interface PessoaFechamentoC4Out {
  id: number;
  nome_cidadao: string;
  data_nascimento: string;
  equipe_nome: string | null;
  equipe_ine: string | null;
  micro_area: string | null;
  pontos_obtidos: number;
  status: "completa" | "pendente";
  praticas_pendentes: Array<"A" | "B" | "C" | "D" | "E" | "F">;
}

export interface FechamentoC4Out {
  data_referencia: string | null;
  quadrimestre: string | null;
  quadrimestre_inicio: string | null;
  quadrimestre_fim: string | null;
  resumo: {
    total_pessoas: number;
    total_completas: number;
    total_pendentes: number;
    pontuacao_indicador: number;
    classificacao: "otimo" | "bom" | "suficiente" | "regular";
  };
  praticas: PraticaFechamentoC4Out[];
  itens: PessoaFechamentoC4Out[];
}

export interface HipertensaoAcompanhamentoOut {
  id: number;
  data_referencia: string;
  versao_calculo: string;
  nome_cidadao: string;
  data_nascimento: string;
  equipe_nome: string | null;
  equipe_ine: string | null;
  micro_area: string | null;
  diagnostico_codigo: string;
  diagnostico_sistema: string;
  diagnostico_evidencia_data: string;
  pratica_a_consulta: boolean;
  pratica_a_evidencia_data: string | null;
  pratica_b_pressao: boolean;
  pratica_c_peso_altura: boolean;
  pratica_d_visitas: boolean;
  pratica_d_primeira_visita_data: string | null;
  pratica_d_segunda_visita_data: string | null;
  pratica_d_automatica_eap: boolean;
  pontos_obtidos: number;
  created_at: string;
}

export interface EquipeHipertensaoOut {
  chave: string;
  nome: string | null;
  ine: string | null;
  total_pessoas: number;
  sem_equipe: boolean;
}

export interface MicroAreaHipertensaoOut {
  chave: string;
  codigo: string | null;
  total_pessoas: number;
  sem_micro_area: boolean;
}

export interface PraticaFechamentoC5Out {
  pratica: "A" | "B" | "C" | "D";
  titulo: string;
  peso: number;
  total_aplicaveis: number;
  total_concluidas: number;
  percentual_cobertura: number;
  contribuicao_pontos: number;
}

export interface PessoaFechamentoC5Out {
  id: number;
  nome_cidadao: string;
  data_nascimento: string;
  equipe_nome: string | null;
  equipe_ine: string | null;
  micro_area: string | null;
  pontos_obtidos: number;
  status: "completa" | "pendente";
  praticas_pendentes: Array<"A" | "B" | "C" | "D">;
}

export interface FechamentoC5Out {
  data_referencia: string | null;
  quadrimestre: string | null;
  quadrimestre_inicio: string | null;
  quadrimestre_fim: string | null;
  resumo: {
    total_pessoas: number;
    total_completas: number;
    total_pendentes: number;
    pontuacao_indicador: number;
    classificacao: "otimo" | "bom" | "suficiente" | "regular";
  };
  praticas: PraticaFechamentoC5Out[];
  itens: PessoaFechamentoC5Out[];
}

export interface SaudeBucalAcompanhamentoOut {
  id: number;
  data_referencia: string;
  versao_calculo: string;
  nome_cidadao: string;
  data_nascimento: string;
  equipe_nome: string | null;
  equipe_ine: string | null;
  micro_area: string | null;
  primeira_consulta_programada: boolean;
  primeira_consulta_data: string | null;
  tratamento_concluido: boolean;
  tratamento_concluido_data: string | null;
  created_at: string;
}

export interface EquipeSaudeBucalOut {
  chave: string;
  nome: string | null;
  ine: string | null;
  total_pessoas: number;
  sem_equipe: boolean;
}

export interface MicroAreaSaudeBucalOut {
  chave: string;
  codigo: string | null;
  total_pessoas: number;
  sem_micro_area: boolean;
}

export interface PessoaFechamentoBucalOut {
  id: number;
  nome_cidadao: string;
  data_nascimento: string;
  equipe_nome: string | null;
  equipe_ine: string | null;
  micro_area: string | null;
  primeira_consulta_programada: boolean;
  primeira_consulta_data: string | null;
  tratamento_concluido: boolean;
  tratamento_concluido_data: string | null;
  status: "concluido" | "pendente" | "nao_aplicavel";
}

export interface FechamentoBucalOut {
  indicador: "B1" | "B2" | "B3" | "B4" | "B5" | "B6";
  data_referencia: string | null;
  numerador: number;
  denominador: number;
  percentual: number;
  classificacao: "otimo" | "bom" | "suficiente" | "regular";
  itens: PessoaFechamentoBucalOut[];
  equipes: ProducaoSaudeBucalOut[];
}

export interface ProducaoSaudeBucalOut {
  id: number;
  data_referencia: string;
  versao_calculo: string;
  indicador: "B3" | "B4" | "B5" | "B6";
  equipe_nome: string;
  equipe_ine: string;
  numerador: number;
  denominador: number;
}

export interface EmultiM1Out {
  id: number;
  data_referencia: string;
  versao_calculo: string;
  indicador: "M1";
  equipe_nome: string;
  equipe_ine: string;
  numerador: number;
  denominador: number;
  media: number;
  created_at: string;
}

export interface FechamentoEmultiM1Out {
  indicador: "M1";
  data_referencia: string | null;
  numerador: number;
  denominador: number;
  media: number;
  classificacao: "otimo" | "bom" | "suficiente" | "regular";
  equipes: EmultiM1Out[];
}

export interface EmultiM2Out {
  id: number;
  data_referencia: string;
  versao_calculo: string;
  indicador: "M2";
  equipe_nome: string;
  equipe_ine: string;
  numerador: number;
  denominador: number;
  percentual: number;
  created_at: string;
}

export interface FechamentoEmultiM2Out {
  indicador: "M2";
  data_referencia: string | null;
  numerador: number;
  denominador: number;
  percentual: number;
  classificacao: "otimo" | "bom" | "suficiente" | "regular";
  equipes: EmultiM2Out[];
}

/** Faixas publicadas nas notas metodológicas (ótimo, bom, suficiente, regular). */
export type ClassificacaoIndicador = "otimo" | "bom" | "suficiente" | "regular";

export interface MaisAcessoC1Out {
  id: number;
  data_referencia: string;
  versao_calculo: string;
  indicador: "C1";
  equipe_nome: string;
  equipe_ine: string;
  numerador: number;
  denominador: number;
  percentual: number;
  classificacao: ClassificacaoIndicador;
  created_at: string;
}

export interface FechamentoMaisAcessoC1Out {
  indicador: "C1";
  data_referencia: string | null;
  numerador: number;
  denominador: number;
  percentual: number;
  classificacao: "otimo" | "bom" | "suficiente" | "regular";
  equipes: MaisAcessoC1Out[];
}

// Diagnóstico agregado da última leva C3. Não inclui nome, datas de
// nascimento, chaves do e-SUS ou qualquer identificador individual.
export type EstadoCoberturaPraticaC3 = "resultado_calculado_sem_rastreio_da_fonte";
export type EstadoDuplicatasC3 = "nao_observavel_no_resultado_publicado";

export interface CoberturaPraticaC3Out {
  pratica: string;
  titulo: string;
  total_registros: number;
  total_cumprida: number;
  total_nao_cumprida: number;
  estado_cobertura: EstadoCoberturaPraticaC3;
}

export interface CoorteDiagnosticoC3Out {
  ativas: number;
  puerperas: number;
  historicas: number;
  excluidas_por_aborto: number;
  referencia_indisponivel: number;
  conflitos_sinalizados: number;
  cadastro_coerente: number;
  condicao_nao_marcada: number;
  condicao_ainda_marcada: number;
  cadastro_ausente_ou_nao_informado: number;
  estado_esperado_indeterminado: number;
  dados_legados_sem_avaliacao: number;
  duplicatas_consolidadas: number | null;
  estado_duplicatas: EstadoDuplicatasC3;
}

export interface DiagnosticoC3Out {
  prefeitura_id: number;
  importacao_id: number | null;
  data_referencia: string | null; // ISO date da última leva
  total_registros: number;
  coorte: CoorteDiagnosticoC3Out;
  cobertura_praticas: CoberturaPraticaC3Out[];
}

export interface SerieHistoricaPontoOut {
  importacao_id: number;
  data_referencia: string;
  equipe_nome?: string | null;
  equipe_ine?: string | null;
  total_gestantes: number;
  praticas: MetricaPraticaOut[];
  unidade?: "percentual" | "media" | "contagem" | "pontuacao" | "misto";
  valor_total?: number | null;
  /** Faixa da nota técnica; hoje enviada apenas no C1. */
  classificacao?: ClassificacaoIndicador | null;
  /** Faixa do acumulado da equipe no quadrimestre; hoje enviada apenas no C1. */
  classificacao_quadrimestre?: ClassificacaoIndicador | null;
}

export type TipoParametroIndicador = "booleano" | "contagem";
export type DimensaoComparacaoIndicador = "prefeitura" | "periodo" | "parametro";
export type VisualizacaoIndicador = "barra" | "pizza" | "radar" | "ranking" | "evolucao";

export interface ParametroIndicadorCatalogoOut {
  codigo: string;
  rotulo: string;
  descricao: string;
  tipo: TipoParametroIndicador;
  meta: number | null;
  filtravel: boolean;
  ordenavel: boolean;
}

export interface IndicadorCatalogoOut {
  codigo: string;
  nome: string;
  categoria: string;
  descricao: string;
  permissao: string;
  parametros: ParametroIndicadorCatalogoOut[];
  dimensoes_comparacao: DimensaoComparacaoIndicador[];
  visualizacoes: VisualizacaoIndicador[];
  possui_historico: boolean;
  granularidade_historico: "mensal" | "importacao" | null;
  possui_lista_nominal: boolean;
  /** Só é true quando há contrato agregado próprio para o Analytics. */
  analytics_disponivel?: boolean;
}

export interface IndicadoresCatalogoOut {
  indicadores: IndicadorCatalogoOut[];
}

export interface VinculoOut {
  id: number;
  data_referencia: string;
  versao_calculo: string;
  indicador: "V1";
  equipe_nome: string;
  equipe_ine: string;
  parametro: number | null;
  pessoas_cadastradas: number;
  cadastro_ponderado: number;
  pessoas_acompanhadas: number;
  acompanhamento_ponderado: number;
  indice_cadastro: number | null;
  indice_acompanhamento: number | null;
  pontos_cadastro: number | null;
  pontos_acompanhamento: number | null;
  pontos_total: number | null;
  percentual_cadastro: number | null;
  percentual_acompanhamento: number | null;
  created_at: string;
}

export interface FechamentoVinculoOut {
  indicador: "V1";
  data_referencia: string | null;
  parametro_configurado: boolean;
  pessoas_cadastradas: number;
  cadastro_ponderado: number;
  pessoas_acompanhadas: number;
  acompanhamento_ponderado: number;
  pontos_total: number | null;
  equipes: VinculoOut[];
}

export interface VinculoNominalOut {
  id: number;
  data_referencia: string;
  nome_cidadao: string;
  data_nascimento: string;
  equipe_nome: string;
  equipe_ine: string;
  micro_area: string | null;
  data_cadastro: string;
  cadastro_atualizado: boolean;
  cadastro_domiciliar_atualizado: boolean;
  acompanhada: boolean;
  ultimo_atendimento: string | null;
}

// ---------------------------------------------------------------------------
// Erro padronizado da API (FastAPI HTTPException)
// ---------------------------------------------------------------------------

/** Corpo de erro de qualquer resposta 4xx/5xx do FastAPI. */
export interface ApiErrorBody {
  detail: unknown;
}
