import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { http } from "@/lib/http";

/** A visibilidade segue a autorização financeira, independente do cargo. */
export function useCustosAcesso() {
  const { user } = useAuth();
  const [acesso, setAcesso] = useState<{
    userId: number;
    permitido: boolean;
  } | null>(null);

  useEffect(() => {
    setAcesso(null);
    if (!user) return;
    const controller = new AbortController();
    void http
      .get<{ permitido: boolean }>("/custos/acesso", controller.signal)
      .then((resposta) => {
        if (!controller.signal.aborted)
          setAcesso({ userId: user.id, permitido: resposta.permitido });
      })
      .catch(() => {
        if (!controller.signal.aborted) setAcesso(null);
      });
    return () => controller.abort();
  }, [user]);

  return Boolean(user && acesso?.userId === user.id && acesso.permitido);
}
