import { z } from 'zod';
import { isValidCNPJ, onlyDigits } from './documents';
import { ALL_PERMISSIONS } from './permissions';

const UF = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'] as const;
export const UF_LIST = UF;

export const cnpjSchema = z
  .string()
  .transform(onlyDigits)
  .refine(isValidCNPJ, { message: 'CNPJ inválido' });

const optionalText = (max: number) => z.string().trim().max(max).optional().or(z.literal('').transform(() => undefined));

export const addressSchema = z.object({
  street: optionalText(200),
  number: optionalText(20),
  district: optionalText(100),
  city: optionalText(100),
  state: z.enum(UF).optional(),
  zipCode: z.string().transform(onlyDigits).refine((v) => v === '' || v.length === 8, 'CEP deve ter 8 dígitos').optional(),
});

export const companyCreateSchema = z.object({
  legalName: z.string().trim().min(3, 'Razão social obrigatória').max(200),
  tradeName: z.string().trim().min(2, 'Nome fantasia obrigatório').max(120),
  cnpj: cnpjSchema,
  stateRegistration: optionalText(30),
  municipalRegistration: optionalText(30),
  email: z.string().trim().email('E-mail inválido').optional().or(z.literal('').transform(() => undefined)),
  phone: optionalText(30),
  timezone: z.string().default('America/Sao_Paulo'),
  address: addressSchema.optional(),
});
export const companyUpdateSchema = companyCreateSchema.partial().extend({ version: z.number().int().nonnegative() });
export type CompanyCreateInput = z.infer<typeof companyCreateSchema>;
export type CompanyUpdateInput = z.infer<typeof companyUpdateSchema>;

export const branchCreateSchema = z.object({
  companyId: z.string().uuid('Empresa inválida'),
  code: z.string().trim().min(1).max(20).regex(/^[A-Z0-9_-]+$/i, 'Use letras, números, - ou _'),
  name: z.string().trim().min(2, 'Nome obrigatório').max(120),
  cnpj: cnpjSchema.optional().or(z.literal('').transform(() => undefined)),
  email: z.string().trim().email('E-mail inválido').optional().or(z.literal('').transform(() => undefined)),
  phone: optionalText(30),
  address: addressSchema.optional(),
});
export const branchUpdateSchema = branchCreateSchema.omit({ companyId: true }).partial().extend({ version: z.number().int().nonnegative() });
export type BranchCreateInput = z.infer<typeof branchCreateSchema>;
export type BranchUpdateInput = z.infer<typeof branchUpdateSchema>;

/** Política de senha: SEC-R02. */
export const passwordSchema = z
  .string()
  .min(12, 'A senha deve ter ao menos 12 caracteres')
  .max(128)
  .regex(/[a-z]/, 'Inclua uma letra minúscula')
  .regex(/[A-Z]/, 'Inclua uma letra maiúscula')
  .regex(/\d/, 'Inclua um número');

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('E-mail inválido'),
  password: z.string().min(1, 'Informe a senha'),
});
export const mfaVerifySchema = z.object({ mfaToken: z.string().min(10), code: z.string().regex(/^\d{6}$/, 'Código de 6 dígitos') });
export const mfaCodeSchema = z.object({ code: z.string().regex(/^\d{6}$/, 'Código de 6 dígitos') });
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1), newPassword: passwordSchema });

export const roleAssignmentSchema = z.object({
  roleId: z.string().uuid(),
  companyId: z.string().uuid().nullable().optional(),
  branchId: z.string().uuid().nullable().optional(),
});

export const userCreateSchema = z.object({
  name: z.string().trim().min(3, 'Nome obrigatório').max(120),
  email: z.string().trim().toLowerCase().email('E-mail inválido'),
  password: passwordSchema,
  roles: z.array(roleAssignmentSchema).min(1, 'Atribua ao menos um perfil'),
});
export const userUpdateSchema = z.object({
  name: z.string().trim().min(3).max(120).optional(),
  roles: z.array(roleAssignmentSchema).min(1).optional(),
  version: z.number().int().nonnegative(),
});
export type UserCreateInput = z.infer<typeof userCreateSchema>;
export type UserUpdateInput = z.infer<typeof userUpdateSchema>;

export const roleCreateSchema = z.object({
  code: z.string().trim().min(2).max(40).regex(/^[A-Z0-9_]+$/, 'Use MAIÚSCULAS, números e _'),
  name: z.string().trim().min(2).max(80),
  description: optionalText(300),
  permissions: z.array(z.enum(ALL_PERMISSIONS as [string, ...string[]])).default([]),
});
export const roleUpdateSchema = roleCreateSchema.omit({ code: true }).partial().extend({ version: z.number().int().nonnegative() });

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(20),
  search: z.string().trim().max(100).optional(),
  includeInactive: z.enum(['true', 'false']).optional().transform((v) => v === 'true'),
});
export type Pagination = z.infer<typeof paginationSchema>;
export interface Paginated<T> { data: T[]; total: number; page: number; pageSize: number }
