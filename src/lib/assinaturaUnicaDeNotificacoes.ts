import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/**
 * `useNotifications` assina um canal de nome fixo e cada tela tem varios
 * consumidores (sino, barra inferior, pagina /notificacoes). `channel()`
 * devolve a mesma instancia para o mesmo nome, e o segundo `.on()` lanca
 * "cannot add postgres_changes callbacks ... after subscribe()".
 *
 * Aqui so o primeiro consumidor recebe o canal de verdade; enquanto ele existir,
 * os demais recebem um canal inerte que apenas repete o status (bolinha de
 * conexao do sino). Os dados chegam a todos pelo cache do React Query, que o
 * dono atualiza. O dono e o `BadgeDeNotificacoes`, montado em toda tela antes
 * dos demais.
 */
const NOME_DO_CANAL = "notifications-realtime";

type AoMudar = NonNullable<Parameters<RealtimeChannel["subscribe"]>[0]>;

const criarCanal = supabase.channel.bind(supabase);
const ouvintes = new Set<AoMudar>();
let dono: RealtimeChannel | null = null;
let status: Parameters<AoMudar>[0] | null = null;

function canalDoDono(opcoes: Parameters<typeof criarCanal>[1]) {
  const canal = criarCanal(NOME_DO_CANAL, opcoes);
  const inscrever = canal.subscribe.bind(canal);
  status = null;
  canal.subscribe = (aoMudar, prazo) =>
    inscrever((novo, erro) => {
      if (dono === canal) {
        status = novo;
        ouvintes.forEach((ouvinte) => ouvinte(novo, erro));
      }
      aoMudar?.(novo, erro);
    }, prazo);
  return canal;
}

function canalInerte(): RealtimeChannel {
  let ouvinte: AoMudar | undefined;
  const inerte = {
    on: () => inerte,
    subscribe: (aoMudar?: AoMudar) => {
      ouvinte = aoMudar;
      if (ouvinte) {
        ouvintes.add(ouvinte);
        if (status) ouvinte(status);
      }
      return inerte;
    },
    // `removeChannel` chama os dois.
    unsubscribe: async () => {
      if (ouvinte) ouvintes.delete(ouvinte);
      return "ok" as const;
    },
    teardown: () => {},
  } as unknown as RealtimeChannel;
  return inerte;
}

supabase.channel = (nome, opcoes) => {
  if (nome !== NOME_DO_CANAL) return criarCanal(nome, opcoes);
  if (dono && supabase.getChannels().includes(dono)) return canalInerte();
  dono = canalDoDono(opcoes);
  return dono;
};
