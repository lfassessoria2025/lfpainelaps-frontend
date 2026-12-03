import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { UsersManagement } from "@/components/roles/users-management";
import type { RoleOut, UserSummaryOut } from "@/lib/api-types";
import { ApiError } from "@/lib/http";
import { prefeiturasService } from "@/services/prefeituras";
import { usersService } from "@/services/users";

vi.mock("@/services/users", () => ({
  usersService: {
    list: vi.fn(),
    invite: vi.fn(),
    resendInvitation: vi.fn(),
    update: vi.fn(),
    deactivate: vi.fn(),
    reactivate: vi.fn(),
    cancelInvitation: vi.fn(),
    teamCatalog: vi.fn(),
  },
}));
vi.mock("@/services/prefeituras", () => ({
  prefeiturasService: { list: vi.fn() },
}));

const mockedUsers = vi.mocked(usersService);
const mockedPrefeituras = vi.mocked(prefeiturasService);
const ROLES: RoleOut[] = [
  {
    id: 7,
    name: "Enfermeira",
    permissions: ["relatorio.gestante.visualizar"],
  },
];
const USERS: UserSummaryOut[] = [
  { id: 1, email: "gestora@example.test", name: "Gestora", is_admin: true, status: "ativo", role_id: null, prefeitura_ids: [10], access_scopes: [{ prefeitura_id: 10, prefeitura_name: "Jeriquara", all_teams: true, team_keys: [] }], current_term_version: "1.0", current_term_accepted_at: "2026-08-15T12:00:00Z" },
  { id: 2, email: "ativa@example.test", name: "Usuária Ativa", is_admin: false, status: "ativo", role_id: 7, prefeitura_ids: [10], access_scopes: [{ prefeitura_id: 10, prefeitura_name: "Jeriquara", all_teams: false, team_keys: ["ine:1234567"] }], current_term_version: "1.0", current_term_accepted_at: null },
  { id: 3, email: "convite@example.test", name: null, is_admin: false, status: "convidado", role_id: 7, prefeitura_ids: [], access_scopes: [], current_term_version: "1.0", current_term_accepted_at: null },
  { id: 4, email: "inativa@example.test", name: "Usuária Inativa", is_admin: false, status: "desativado", role_id: null, prefeitura_ids: [], access_scopes: [], current_term_version: null, current_term_accepted_at: null },
];

beforeEach(() => {
  vi.clearAllMocks();
  mockedUsers.list.mockResolvedValue(USERS);
  mockedUsers.update.mockResolvedValue(USERS[1]);
  mockedUsers.deactivate.mockResolvedValue(undefined);
  mockedUsers.reactivate.mockResolvedValue(undefined);
  mockedUsers.cancelInvitation.mockResolvedValue(undefined);
  mockedUsers.resendInvitation.mockResolvedValue({ user_id: 3, token: "novo-token", email_agendado: false });
  mockedUsers.teamCatalog.mockResolvedValue({
    prefeitura_id: 10,
    teams: [{ key: "ine:1234567", name: "ESF Centro", ine: "1234567" }],
  });
  mockedPrefeituras.list.mockResolvedValue([{ id: 10, ibge_code: "3500000", name: "Jeriquara", active: true }]);
});

describe("UsersManagement — FLO-55", () => {
  it("mostra ações por estado e impede auto-desativação na interface", async () => {
    render(<UsersManagement currentUserId={1} currentUserIsAdmin roles={ROLES} canAssignPrefeituras={false} />);

    expect(await screen.findByText("Usuária Ativa")).toBeInTheDocument();
    expect(screen.getByText("Convite pendente")).toBeInTheDocument();
    expect(screen.getAllByText("Versão 1.0 · pendente")).toHaveLength(2);
    expect(screen.getByText("Versão 1.0 · 15/08/2026")).toBeInTheDocument();
    expect(screen.getByText("Sem termo vigente")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Editar Gestora" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Desativar Gestora" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Desativar Usuária Ativa" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancelar convite de convite@example.test" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reativar Usuária Inativa" })).toBeInTheDocument();
    expect(mockedPrefeituras.list).not.toHaveBeenCalled();
  });

  it("não oferece ações sobre administrador a um gestor não administrador", async () => {
    render(
      <UsersManagement
        currentUserId={99}
        currentUserIsAdmin={false}
        roles={ROLES}
        canAssignPrefeituras={false}
      />,
    );

    await screen.findByText("Gestora");
    expect(screen.queryByRole("button", { name: "Editar Gestora" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Desativar Gestora" })).not.toBeInTheDocument();
  });

  it("edita nome e cargo sem enviar escopo que o ator não pode atribuir", async () => {
    const user = userEvent.setup();
    render(<UsersManagement currentUserId={1} currentUserIsAdmin roles={ROLES} canAssignPrefeituras={false} />);
    await screen.findByText("Usuária Ativa");

    await user.click(screen.getByRole("button", { name: "Editar Usuária Ativa" }));
    expect(screen.getByRole("dialog", { name: "Editar usuário" })).toHaveClass("sm:max-w-6xl");
    expect(screen.queryByText("Prefeituras permitidas")).not.toBeInTheDocument();
    await user.clear(screen.getByLabelText("Nome"));
    await user.type(screen.getByLabelText("Nome"), "Nome Atualizado");
    await user.type(screen.getByLabelText("Motivo da alteração"), "Mudança de função");
    await user.click(screen.getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() => expect(mockedUsers.update).toHaveBeenCalledWith(2, {
      name: "Nome Atualizado",
      motivo: "Mudança de função",
    }));
  });

  it("mantém o convite aberto e orienta quando o e-mail é inválido", async () => {
    const user = userEvent.setup();
    render(<UsersManagement currentUserId={1} currentUserIsAdmin roles={ROLES} canAssignPrefeituras={false} />);
    await screen.findByText("Usuária Ativa");

    await user.click(screen.getByRole("button", { name: "Convidar funcionário" }));
    await user.type(screen.getByLabelText("E-mail"), "teste");
    await user.click(screen.getByRole("button", { name: "Enviar convite" }));

    expect(await screen.findByText("Informe um e-mail válido, como nome@prefeitura.gov.br.")).toBeInTheDocument();
    expect(mockedUsers.invite).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Convidar funcionário" })).toBeInTheDocument();
  });

  it("organiza o convite em uma janela ampla com lotação por equipe", async () => {
    const user = userEvent.setup();
    render(
      <UsersManagement
        currentUserId={1}
        currentUserIsAdmin
        roles={ROLES}
        canAssignPrefeituras
      />,
    );
    await screen.findByText("Usuária Ativa");

    await user.click(screen.getByRole("button", { name: "Convidar funcionário" }));

    const dialog = screen.getByRole("dialog", { name: "Convidar funcionário" });
    expect(dialog).toHaveClass("sm:max-w-6xl");
    expect(dialog).toHaveClass("sm:w-[calc(100vw-3rem)]");
    expect(screen.getByText("Dados do convite")).toBeInTheDocument();
    expect(screen.getByText("Lotação e acesso")).toBeInTheDocument();

    await user.click(screen.getByRole("checkbox", { name: /Jeriquara/ }));
    expect(await screen.findByText("Equipes específicas")).toBeInTheDocument();
    expect(await screen.findByText("ESF Centro")).toBeInTheDocument();
  });

  it("envia lotação por prefeitura e equipe somente quando a capability foi concedida", async () => {
    const user = userEvent.setup();
    render(<UsersManagement currentUserId={1} currentUserIsAdmin roles={ROLES} canAssignPrefeituras />);
    await screen.findByText("Usuária Ativa");

    await user.click(screen.getByRole("button", { name: "Editar Usuária Ativa" }));
    expect(await screen.findByText("Lotação e acesso aos dados")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /Jeriquara/ })).toBeChecked();
    await user.click(screen.getByRole("checkbox", { name: /Jeriquara/ }));
    await user.type(screen.getByLabelText("Motivo da alteração"), "Revisão de lotação");
    await user.click(screen.getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() => expect(mockedUsers.update).toHaveBeenCalledWith(2, {
      access_scopes: [],
      motivo: "Revisão de lotação",
    }));
  });

  it("permite reutilizar o mesmo cargo e copiar a lotação de outro funcionário", async () => {
    const user = userEvent.setup();
    render(
      <UsersManagement
        currentUserId={1}
        currentUserIsAdmin
        roles={ROLES}
        canAssignPrefeituras
      />,
    );
    await screen.findByText("Usuária Ativa");

    await user.click(screen.getByRole("button", { name: "Editar Usuária Ativa" }));
    expect(await screen.findByText("Copiar lotação de outro funcionário")).toBeInTheDocument();
    expect(screen.getByText("Lotação e acesso aos dados")).toBeInTheDocument();
    expect(screen.getAllByText(/1 equipe/).length).toBeGreaterThan(0);
  });

  it("permite reduzir uma lotação de duas equipes para uma", async () => {
    const user = userEvent.setup();
    mockedUsers.list.mockResolvedValue([
      ...USERS.slice(0, 1),
      {
        ...USERS[1],
        access_scopes: [{
          prefeitura_id: 10,
          prefeitura_name: "Jeriquara",
          all_teams: false,
          team_keys: ["ine:1234567", "ine:7654321"],
        }],
      },
    ]);
    mockedUsers.teamCatalog.mockResolvedValue({
      prefeitura_id: 10,
      teams: [
        { key: "ine:1234567", name: "ESF Centro", ine: "1234567" },
        { key: "ine:7654321", name: "ESF Norte", ine: "7654321" },
      ],
    });
    render(<UsersManagement currentUserId={1} currentUserIsAdmin roles={ROLES} canAssignPrefeituras />);
    await screen.findByText("Usuária Ativa");

    await user.click(screen.getByRole("button", { name: "Editar Usuária Ativa" }));
    const equipeNorte = await screen.findByRole("checkbox", { name: /ESF Norte/ });
    expect(equipeNorte).toBeChecked();
    await user.click(equipeNorte);
    await user.type(screen.getByLabelText("Motivo da alteração"), "Ajuste de equipe");
    await user.click(screen.getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() => expect(mockedUsers.update).toHaveBeenCalledWith(2, {
      access_scopes: [{ prefeitura_id: 10, all_teams: false, team_keys: ["ine:1234567"] }],
      motivo: "Ajuste de equipe",
    }));
  });

  it("permite salvar a lotação de um usuário que nunca teve nome", async () => {
    // Em produção quase todos os usuários convidados não têm nome; o botão Salvar
    // não pode depender dele.
    const user = userEvent.setup();
    mockedUsers.list.mockResolvedValue([
      ...USERS.slice(0, 1),
      { ...USERS[1], name: null },
    ]);
    mockedUsers.teamCatalog.mockResolvedValue({
      prefeitura_id: 10,
      teams: [
        { key: "ine:1234567", name: "ESF Centro", ine: "1234567" },
        { key: "ine:7654321", name: "ESF Norte", ine: "7654321" },
      ],
    });
    render(<UsersManagement currentUserId={1} currentUserIsAdmin roles={ROLES} canAssignPrefeituras />);
    await screen.findByText("ativa@example.test");

    await user.click(screen.getByRole("button", { name: /Editar/ }));
    await user.click(await screen.findByRole("checkbox", { name: /ESF Norte/ }));
    const salvar = screen.getByRole("button", { name: "Salvar alterações" });
    expect(salvar).toBeDisabled();
    expect(screen.getByText(/Escreva o motivo/)).toBeInTheDocument();
    await user.type(screen.getByLabelText("Motivo da alteração"), "Atende duas equipes");
    expect(salvar).toBeEnabled();
    await user.click(salvar);

    await waitFor(() => expect(mockedUsers.update).toHaveBeenCalledWith(2, {
      access_scopes: [{ prefeitura_id: 10, all_teams: false, team_keys: ["ine:1234567", "ine:7654321"] }],
      motivo: "Atende duas equipes",
    }));
  });

  it.each([
    ["Desativar Usuária Ativa", "Desativar e revogar sessões", mockedUsers.deactivate, 2],
    ["Reativar Usuária Inativa", "Reativar usuário", mockedUsers.reactivate, 4],
    ["Cancelar convite de convite@example.test", "Cancelar convite", mockedUsers.cancelInvitation, 3],
  ] as const)("confirma e registra motivo em %s", async (openLabel, confirmLabel, service, id) => {
    const user = userEvent.setup();
    render(<UsersManagement currentUserId={1} currentUserIsAdmin roles={ROLES} canAssignPrefeituras={false} />);
    await screen.findByText("Usuária Ativa");

    await user.click(screen.getByRole("button", { name: openLabel }));
    const confirm = screen.getByRole("button", { name: confirmLabel });
    expect(confirm).toBeDisabled();
    await user.type(screen.getByLabelText("Motivo"), "Solicitação da gestão");
    await user.click(confirm);

    await waitFor(() => expect(service).toHaveBeenCalledWith(id, { motivo: "Solicitação da gestão" }));
  });

  it("mantém confirmação aberta e mostra a recusa segura do backend", async () => {
    mockedUsers.deactivate.mockRejectedValue(new ApiError(409, "Estado incompatível com a ação."));
    const user = userEvent.setup();
    render(<UsersManagement currentUserId={1} currentUserIsAdmin roles={ROLES} canAssignPrefeituras={false} />);
    await screen.findByText("Usuária Ativa");

    await user.click(screen.getByRole("button", { name: "Desativar Usuária Ativa" }));
    await user.type(screen.getByLabelText("Motivo"), "Solicitação da gestão");
    await user.click(screen.getByRole("button", { name: "Desativar e revogar sessões" }));

    expect(await screen.findByText("Estado incompatível com a ação.")).toBeInTheDocument();
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });
});
