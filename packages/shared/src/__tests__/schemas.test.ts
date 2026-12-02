import { describe, expect, it } from 'vitest';
import { companyCreateSchema, passwordSchema, DEFAULT_ROLES, ALL_PERMISSIONS, hasPermission } from '../index';

describe('schemas', () => {
  it('normaliza CNPJ para dígitos', () => {
    const r = companyCreateSchema.parse({ legalName: 'Apoio Forte Locações Ltda', tradeName: 'Apoio Forte', cnpj: '11.222.333/0001-81' });
    expect(r.cnpj).toBe('11222333000181');
    expect(r.timezone).toBe('America/Sao_Paulo');
  });
  it('rejeita CNPJ inválido', () => {
    expect(companyCreateSchema.safeParse({ legalName: 'Xyz Ltda', tradeName: 'Xy', cnpj: '11.222.333/0001-00' }).success).toBe(false);
  });
  it('exige senha forte', () => {
    expect(passwordSchema.safeParse('curta').success).toBe(false);
    expect(passwordSchema.safeParse('semnumerosAqui').success).toBe(false);
    expect(passwordSchema.safeParse('SenhaForte2026').success).toBe(true);
  });
});

describe('perfis', () => {
  it('contém os 13 perfis da especificação, com permissões válidas', () => {
    expect(Object.keys(DEFAULT_ROLES)).toHaveLength(13);
    for (const r of Object.values(DEFAULT_ROLES)) for (const p of r.permissions) expect(ALL_PERMISSIONS).toContain(p);
  });
  it('hasPermission exige todas as permissões', () => {
    expect(hasPermission(['admin.users.read'], ['admin.users.read', 'admin.users.write'])).toBe(false);
    expect(hasPermission(['admin.users.read'], 'admin.users.read')).toBe(true);
  });
});
