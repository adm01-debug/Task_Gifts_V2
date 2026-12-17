import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/**
 * Usuario da sessao local (etapa 38).
 *
 * `supabase.auth.getUser()` faz um GET a `/auth/v1/user` em toda chamada; em um
 * servico que roda a cada acao isso vira um round-trip extra antes do request
 * real. `getSession()` le do storage e renova o token so quando precisa, entao
 * o RLS continua validando o JWT normalmente.
 *
 * `getUser()` fica reservado para checagens sensiveis (troca de senha, 2FA).
 *
 * O ramo sem `getSession` existe para clientes parciais (mocks de teste e
 * ambiente sem supabase-js completo): nele caimos no `getUser()` de sempre.
 */
export async function usuarioDaSessao(): Promise<User | null> {
  const auth = supabase.auth as typeof supabase.auth | undefined;
  if (typeof auth?.getSession === "function") {
    const { data } = await auth.getSession();
    return data?.session?.user ?? null;
  }
  const { data } = await supabase.auth.getUser();
  return data?.user ?? null;
}
