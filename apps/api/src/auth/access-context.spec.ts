import { AccessContext } from './access-context';

const ctx = (orgWide: string[], scoped: { companyId: string; branchId: string | null; permissions: string[] }[]) =>
  new AccessContext('u', 'o', 's', 'e', 'n', new Set(orgWide), scoped.map((s) => ({ ...s, permissions: new Set(s.permissions) })));

describe('AccessContext', () => {
  it('permissão de organização vale para qualquer empresa', () => {
    const c = ctx(['admin.branches.write'], []);
    expect(c.can('admin.branches.write', { companyId: 'x' })).toBe(true);
    expect(c.companyIdsFor('admin.branches.write')).toBeNull();
  });
  it('escopo de empresa vale para todas as filiais dela, mas não para outras empresas', () => {
    const c = ctx([], [{ companyId: 'c1', branchId: null, permissions: ['admin.branches.write'] }]);
    expect(c.can('admin.branches.write', { companyId: 'c1', branchId: 'qualquer' })).toBe(true);
    expect(c.can('admin.branches.write', { companyId: 'c2' })).toBe(false);
  });
  it('escopo de filial vale apenas para a filial', () => {
    const c = ctx([], [{ companyId: 'c1', branchId: 'b1', permissions: ['admin.branches.read'] }]);
    expect(c.can('admin.branches.read', { companyId: 'c1', branchId: 'b1' })).toBe(true);
    expect(c.can('admin.branches.read', { companyId: 'c1', branchId: 'b2' })).toBe(false);
    expect(c.can('admin.branches.read', { companyId: 'c1' })).toBe(false);
    expect(c.branchWhereFor('admin.branches.read')).toEqual({ OR: [{ companyId: { in: [] } }, { id: { in: ['b1'] } }] });
    expect(c.hasAny('admin.branches.read')).toBe(true);
    expect(c.hasAny('admin.branches.write')).toBe(false);
  });
});
