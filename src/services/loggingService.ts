/**
 * Centralized Logging Service
 * Provides consistent error handling and logging across the application
 */

import * as Sentry from "@sentry/react";

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogEntry {
  level: LogLevel;
  message: string;
  context?: string;
  data?: unknown;
  timestamp: string;
}

const isDev = import.meta.env.DEV;

/** Chaves cujo valor nunca deve ir para console, buffer em memória ou Sentry. */
const CHAVES_SENSIVEIS = /(email|e-?mail|senha|password|token|authorization|secret|api_?key|cpf|telefone|phone)/i;

/**
 * Remove valor de campo sensível antes de logar. O buffer em memória fica
 * acessível a qualquer código da página (e a extensão do navegador), então
 * não pode guardar e-mail nem token do usuário.
 */
function redigir(valor: unknown, profundidade = 0): unknown {
  if (profundidade > 4 || valor == null) return valor;
  if (valor instanceof Error) {
    return { name: valor.name, message: valor.message, stack: valor.stack };
  }
  if (Array.isArray(valor)) return valor.slice(0, 50).map((v) => redigir(v, profundidade + 1));
  if (typeof valor === 'object') {
    const saida: Record<string, unknown> = {};
    for (const [chave, v] of Object.entries(valor as Record<string, unknown>)) {
      saida[chave] = CHAVES_SENSIVEIS.test(chave) ? '[redigido]' : redigir(v, profundidade + 1);
    }
    return saida;
  }
  return valor;
}

class LoggingService {
  private logs: LogEntry[] = [];
  private maxLogs = 100;

  private createEntry(level: LogLevel, message: string, context?: string, data?: unknown): LogEntry {
    return {
      level,
      message,
      context,
      data: redigir(data),
      timestamp: new Date().toISOString(),
    };
  }

  private addLog(entry: LogEntry): void {
    this.logs.push(entry);
    if (this.logs.length > this.maxLogs) {
      this.logs.shift();
    }
  }

  private formatMessage(context: string | undefined, message: string): string {
    return context ? `[${context}] ${message}` : message;
  }

  debug(message: string, context?: string, data?: unknown): void {
    if (isDev) {
      const entry = this.createEntry('debug', message, context, data);
      this.addLog(entry);
      console.debug(this.formatMessage(context, message), data ?? '');
    }
  }

  info(message: string, context?: string, data?: unknown): void {
    const entry = this.createEntry('info', message, context, data);
    this.addLog(entry);
    if (isDev) {
      console.info(this.formatMessage(context, message), data ?? '');
    }
  }

  warn(message: string, context?: string, data?: unknown): void {
    const entry = this.createEntry('warn', message, context, data);
    this.addLog(entry);
    // `entry.data` ja passou por redigir(); `data` cru levaria e-mail, token e
    // cpf do objeto de erro do Supabase para o console do proprio usuario.
    console.warn(this.formatMessage(context, message), entry.data ?? '');
  }

  error(message: string, context?: string, error?: unknown): void {
    const entry = this.createEntry('error', message, context, error);
    this.addLog(entry);
    // Idem ao warn: o console de producao recebe a versao redigida. redigir()
    // preserva name/message/stack de Error, entao a depuracao nao perde nada.
    console.error(this.formatMessage(context, message), entry.data ?? '');
    
    // Send to global message system if available
    const msgSystem = (window as unknown as {
      __GLOBAL_MESSAGE_SYSTEM__?: {
        showMessage: (msg: string, level: string, title?: string) => void;
      };
    }).__GLOBAL_MESSAGE_SYSTEM__;
    if (msgSystem) {
      msgSystem.showMessage(message, "error", context || "Erro de Sistema");
    }
    
    // Telemetria jamais pode quebrar o fluxo: o catch é proposital.
    try {
      Sentry.captureException(
        error instanceof Error ? error : new Error(message),
        {
          tags: { context: context ?? 'app' },
          extra: { mensagem: message, dados: redigir(error) },
        },
      );
    } catch {
      /* Sentry indisponível (sem DSN em dev, bloqueio de rede): segue o jogo. */
    }
  }

  /**
   * Log an API/async operation error with standardized format
   */
  apiError(operation: string, error: unknown, context?: string): void {
    const errorMessage = error instanceof Error ? error.message : String(error);
    this.error(`${operation} failed: ${errorMessage}`, context, error);
  }

  /**
   * Get recent logs (useful for debugging)
   */
  getRecentLogs(count = 20): LogEntry[] {
    return this.logs.slice(-count);
  }

  /**
   * Clear all logs
   */
  clearLogs(): void {
    this.logs = [];
  }
}

export const logger = new LoggingService();
