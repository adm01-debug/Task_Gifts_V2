/**
 * @fileoverview Centralized error message handling for consistent user feedback
 * @module lib/errorMessages
 */

import { toast } from "sonner";

/**
 * Common error types mapped to user-friendly messages
 */
const ERROR_MESSAGES: Record<string, string> = {
  // Network errors
  "Failed to fetch": "Erro de conexão. Verifique sua internet e tente novamente.",
  "Network Error": "Sem conexão com o servidor. Tente novamente em alguns segundos.",
  "timeout": "A operação demorou muito. Tente novamente.",
  
  // Auth errors
  "Invalid login credentials": "Email ou senha incorretos.",
  "Email not confirmed": "Por favor, confirme seu email antes de fazer login.",
  "User already registered": "Este email já está cadastrado.",
  "Password should be at least 6 characters": "A senha deve ter pelo menos 6 caracteres.",
  
  // Permission errors
  "permission denied": "Você não tem permissão para esta ação.",
  "row-level security policy": "Você não tem permissão para esta ação.",
  "not authorized": "Sessão expirada. Faça login novamente.",
  "JWT expired": "Sua sessão expirou. Faça login novamente.",
  
  // Data errors
  "duplicate key": "Este registro já existe.",
  "JSON object requested": "Registro não encontrado.",
  "PGRST116": "Registro não encontrado.",
  "violates foreign key": "Este item está vinculado a outros registros.",
  "null value in column": "Preencha todos os campos obrigatórios.",
  
  // Rate limiting
  "too many requests": "Muitas tentativas. Aguarde um momento.",
  "rate limit": "Limite de requisições atingido. Tente em alguns minutos.",
};

/**
 * Get a user-friendly error message from an error object or string
 */
export function getErrorMessage(error: unknown): string {
  if (!error) return "Ocorreu um erro inesperado.";
  
  const errorString = error instanceof Error 
    ? error.message 
    : typeof error === "string" 
      ? error 
      : JSON.stringify(error);
  
  // Check for known error patterns
  for (const [pattern, message] of Object.entries(ERROR_MESSAGES)) {
    if (errorString.toLowerCase().includes(pattern.toLowerCase())) {
      return message;
    }
  }
  
  // Return original message if it's user-friendly (short and no technical terms)
  if (errorString.length < 100 && !errorString.includes("Error:") && !errorString.includes("undefined")) {
    return errorString;
  }
  
  return "Ocorreu um erro. Tente novamente.";
}

/**
 * Show an error toast with a user-friendly message
 */
export function showErrorToast(error: unknown, context?: string): void {
  const message = getErrorMessage(error);
  const title = context ? `Erro ao ${context}` : "Erro";
  
  toast.error(title, {
    description: message,
    duration: 5000,
  });
}

/**
 * Traduz erros do Supabase Auth pelo `code` (supabase-js v2), com queda para
 * o mapa de mensagens quando o provedor nao manda codigo.
 */
const AUTH_ERROR_CODES: Record<string, string> = {
  email_not_confirmed: "Confirme seu e-mail pelo link que enviamos antes de entrar.",
  invalid_credentials: "Email ou senha incorretos.",
  over_email_send_rate_limit: "Muitas tentativas de envio. Aguarde alguns minutos.",
  over_request_rate_limit: "Muitas tentativas. Aguarde alguns minutos.",
  weak_password: "Senha fraca: use ao menos 8 caracteres com letras e números.",
  same_password: "Escolha uma senha diferente da atual.",
  user_already_exists: "Este e-mail já está cadastrado.",
  email_exists: "Este e-mail já está cadastrado.",
  signup_disabled: "Novos cadastros estão desativados no momento.",
  session_expired: "Sua sessão expirou. Entre novamente.",
  flow_state_expired: "O link expirou. Peça um novo.",
  flow_state_not_found: "O link já foi usado ou expirou. Peça um novo.",
};

export function mapAuthError(error: unknown): string {
  if (error && typeof error === "object") {
    const codigo = (error as { code?: unknown }).code;
    if (typeof codigo === "string" && AUTH_ERROR_CODES[codigo]) {
      return AUTH_ERROR_CODES[codigo];
    }
  }
  return getErrorMessage(error);
}

/**
 * Show a success toast with consistent styling
 */
export function showSuccessToast(message: string, description?: string): void {
  toast.success(message, {
    description,
    duration: 3000,
  });
}

/**
 * Error handlers for common mutation patterns
 */
export const errorHandlers = {
  create: (entity: string) => (error: Error) => {
    showErrorToast(error, `criar ${entity}`);
  },
  update: (entity: string) => (error: Error) => {
    showErrorToast(error, `atualizar ${entity}`);
  },
  delete: (entity: string) => (error: Error) => {
    showErrorToast(error, `excluir ${entity}`);
  },
  load: (entity: string) => (error: Error) => {
    showErrorToast(error, `carregar ${entity}`);
  },
};
