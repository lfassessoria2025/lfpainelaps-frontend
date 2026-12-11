import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useAuth } from "@/contexts/auth-context";
import { useCustosAcesso } from "@/hooks/use-custos-acesso";
import { http } from "@/lib/http";

vi.mock("@/contexts/auth-context", () => ({ useAuth: vi.fn() }));
vi.mock("@/lib/http", () => ({ http: { get: vi.fn() } }));

describe("useCustosAcesso", () => {
  it("não reaproveita a autorização após troca de usuário", async () => {
    const sessao = {
      login: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
      setAuthenticatedUser: vi.fn(),
    };
    const usuario = (id: number) => ({
      id,
      email: `u${id}@example.com`,
      name: null,
      is_admin: true,
      status: "ativo" as const,
      permissions: [],
    });
    vi.mocked(useAuth).mockReturnValue({ ...sessao, user: usuario(1) });
    vi.mocked(http.get).mockResolvedValueOnce({ permitido: true });
    const { result, rerender } = renderHook(() => useCustosAcesso());
    await waitFor(() => expect(result.current).toBe(true));
    vi.mocked(http.get).mockResolvedValueOnce({ permitido: false });
    vi.mocked(useAuth).mockReturnValue({ ...sessao, user: usuario(2) });
    act(() => rerender());
    expect(result.current).toBe(false);
    await waitFor(() => expect(http.get).toHaveBeenCalledTimes(2));
    expect(result.current).toBe(false);
  });
});
