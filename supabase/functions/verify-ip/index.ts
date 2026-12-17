import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { resolveClientIp } from "../_shared/clientIp.ts";
import { consultarIpBloqueado, ipConsultavel } from "../_shared/blocklist.ts";
import { consultarPaisBloqueado, paisDoCliente } from "../_shared/geoBlock.ts";
import { aplicarLimiteDeTaxa, RATE_LIMITS } from "../_shared/rate-limiter.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-request-id, x-forwarded-for, x-real-ip',
};

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Limite de taxa do endpoint `/functions/verify-ip` pela regra cadastrada em
    // `rate_limit_rules`; o bloqueio grava em `rate_limit_logs` (painel do admin).
    const respostaLimite = await aplicarLimiteDeTaxa(req, "verify-ip", corsHeaders, RATE_LIMITS.standard);
    if (respostaLimite) return respostaLimite;

    // Só o header sobrescrito pelo proxy é confiável. Ver _shared/clientIp.ts.
    const { ip: resolvedIp, trusted } = resolveClientIp(req);
    const clientIp = resolvedIp ?? 'unknown';

    // Initialize Supabase client with service role for admin access
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // A blocklist vem antes de tudo, inclusive da whitelist vazia: um IP
    // bloqueado por força bruta ou pelo painel não pode ser liberado por estar
    // na allowlist nem pela allowlist estar desligada. Com a whitelist vazia o
    // fluxo saía em "libera geral" antes desta checagem, e bloquear um IP não
    // impedia nada — `blocked_ips` era decorativa até aqui.
    const bloqueio = await consultarIpBloqueado(supabase, clientIp);

    if (bloqueio.falhou) {
      // Indisponibilidade da consulta não pode travar o acesso de toda a base
      // (mesma política do restante do gate), mas fica registrada para auditoria.
      console.error('[verify-ip] Error checking blocklist:', bloqueio.erro);
    }

    if (bloqueio.bloqueado) {
      try {
        await supabase.from('ip_access_logs').insert({
          ip_address: clientIp,
          endpoint: '/verify-ip',
          was_allowed: false,
          reason: 'ip_na_blocklist',
          user_agent: req.headers.get('user-agent') || null,
        });
      } catch {
        // log de falha é best-effort; o bloqueio vale mesmo sem registro
      }
      return new Response(
        JSON.stringify({
          allowed: false,
          ip: clientIp,
          reason: 'ip_blocked',
          message: 'Este endereço de rede está bloqueado. Fale com o administrador.',
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403 }
      );
    }

    // Geobloqueio: mesma ordem da blocklist — vale ANTES do "whitelist vazia",
    // senão ligar `geo_settings.is_enabled` nao mudaria nada. A regra de
    // "recurso desligado" e de `block_unknown_countries` fica na RPC
    // `is_country_allowed`; aqui so a aplicacao.
    const pais = paisDoCliente(req);
    const geo = await consultarPaisBloqueado(supabase, pais);

    if (geo.falhou) {
      // Indisponibilidade da consulta nao pode travar a base inteira (mesma
      // politica da blocklist), mas fica registrada para auditoria.
      console.error('[verify-ip] Error checking geo block:', geo.erro);
    }

    if (geo.bloqueado) {
      const ipGeoLog = ipConsultavel(clientIp);
      if (ipGeoLog) {
        try {
          await supabase.rpc('log_geo_access', {
            p_ip_address: ipGeoLog,
            p_country_code: geo.pais,
            p_country_name: null,
            p_user_id: null,
            p_was_allowed: false,
            p_reason: 'pais fora da allowlist',
            p_user_agent: req.headers.get('user-agent') || null,
            p_endpoint: '/verify-ip',
          });
        } catch {
          // log de falha é best-effort; o bloqueio vale mesmo sem registro
        }
      }
      try {
        await supabase.from('ip_access_logs').insert({
          ip_address: clientIp,
          endpoint: '/verify-ip',
          was_allowed: false,
          reason: 'pais_nao_permitido',
          user_agent: req.headers.get('user-agent') || null,
        });
      } catch {
        // idem
      }
      return new Response(
        JSON.stringify({
          allowed: false,
          ip: clientIp,
          reason: 'country_blocked',
          message: 'Acesso nao permitido a partir deste pais. Fale com o administrador.',
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403 }
      );
    }

    // Whitelist vazia => recurso desligado (libera geral). Usamos `count`,
    // não `data.length`: com head:true o corpo vem nulo e a contagem antiga
    // resultava sempre em 0, desativando a whitelist silenciosamente.
    const { count: activeCount, error: countError } = await supabase
      .from('ip_whitelist')
      .select('id', { count: 'exact', head: true })
      .eq('is_active', true);

    if (countError) {
      console.error('[verify-ip] Error counting whitelist:', countError);
      // Fail closed: se nao da para saber se a whitelist esta ativa, bloqueia.
      try {
              await supabase
                .from('ip_access_logs')
                .insert({
                  ip_address: clientIp,
                  endpoint: '/verify-ip',
                  was_allowed: false,
                  reason: 'whitelist_check_error',
                  user_agent: req.headers.get('user-agent') || null,
                });
            } catch {
              // log de falha é best-effort; não traz bloqueio adicional
            }
      return new Response(
        JSON.stringify({
          allowed: false,
          ip: clientIp,
          reason: 'whitelist_check_error',
          message: 'Nao foi possivel verificar a whitelist de IPs, acesso bloqueado',
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 503 }
      );
    }

    const totalActive = activeCount ?? 0;
    if (totalActive === 0) {
      console.log('[verify-ip] Whitelist is empty, allowing all IPs');
      return new Response(
        JSON.stringify({ 
          allowed: true, 
          ip: clientIp,
          reason: 'whitelist_empty',
          message: 'Whitelist vazia, todos os IPs permitidos'
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Whitelist ATIVA e IP não determinável com confiança => fail closed.
    if (!trusted) {
      await supabase.from('ip_access_logs').insert({
        ip_address: 'unknown',
        endpoint: '/verify-ip',
        was_allowed: false,
        reason: 'IP de origem não pôde ser determinado com confiança',
        user_agent: req.headers.get('user-agent') || null,
      });
      return new Response(
        JSON.stringify({
          allowed: false,
          ip: 'unknown',
          reason: 'untrusted_source_ip',
          message: 'Não foi possível validar a origem da sua conexão',
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403 }
      );
    }

    // Check if IP is in whitelist
    const { data: whitelistEntry, error: checkError } = await supabase
      .from('ip_whitelist')
      .select('id, description, expires_at')
      .eq('ip_address', clientIp)
      .eq('is_active', true)
      .maybeSingle();

    if (checkError) {
      console.error('[verify-ip] Error checking IP:', checkError);
      return new Response(
        JSON.stringify({ 
          allowed: false,
          ip: clientIp,
          reason: 'check_error',
          message: 'Erro ao verificar IP'
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 503 }
      );
    }

    // Check if entry exists and is not expired
    // `Boolean(...)` porque `whitelistEntry && ...` devolvia `null` quando não
    // havia entrada e o contrato `IpVerificationResult.allowed: boolean` mentia.
    const isAllowed = Boolean(
      whitelistEntry &&
      (!whitelistEntry.expires_at || new Date(whitelistEntry.expires_at) > new Date())
    );

    // Log the access attempt
    const { error: logError } = await supabase
      .from('ip_access_logs')
      .insert({
        ip_address: clientIp,
        endpoint: '/verify-ip',
        was_allowed: isAllowed,
        reason: isAllowed ? 'IP na whitelist' : 'IP não autorizado',
        user_agent: req.headers.get('user-agent') || null
      });

    if (logError) {
      console.error('[verify-ip] Error logging access:', logError);
    }

    console.log(`[verify-ip] IP ${clientIp} - Allowed: ${isAllowed}`);

    return new Response(
      JSON.stringify({ 
        allowed: isAllowed, 
        ip: clientIp,
        reason: isAllowed ? 'whitelisted' : 'not_whitelisted',
        message: isAllowed 
          ? `Acesso permitido - ${whitelistEntry?.description || 'IP autorizado'}`
          : 'Seu IP não está autorizado a acessar este sistema'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('[verify-ip] Unexpected error:', error);
    return new Response(
      JSON.stringify({ 
        allowed: false, 
        ip: 'unknown',
        reason: 'error',
        message: 'Erro interno, acesso bloqueado' 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
