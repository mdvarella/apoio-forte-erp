export const ACTION_LABELS: Record<string, string> = {
  CREATE: 'Criação', UPDATE: 'Alteração', DEACTIVATE: 'Inativação', REACTIVATE: 'Reativação', UNLOCK: 'Desbloqueio', PASSWORD_RESET: 'Redefinição de senha',
  AUTH_LOGIN: 'Login', AUTH_LOGOUT: 'Logout', AUTH_LOGIN_FAILED: 'Falha de login', AUTH_ACCOUNT_LOCKED: 'Conta bloqueada',
  AUTH_MFA_FAILED: 'Falha MFA', AUTH_MFA_ENABLED: 'MFA ativado', AUTH_MFA_DISABLED: 'MFA desativado', AUTH_PASSWORD_CHANGED: 'Troca de senha',
  AUTH_REFRESH_REUSE_DETECTED: 'Reuso de sessão detectado',
};
export const ENTITY_LABELS: Record<string, string> = { company: 'Empresa', branch: 'Filial', user: 'Usuário', role: 'Perfil', session: 'Sessão' };
export const actionLabel = (a: string) => ACTION_LABELS[a] ?? a;
export const entityLabel = (e: string) => ENTITY_LABELS[e] ?? e;
