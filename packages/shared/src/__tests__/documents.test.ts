import { describe, expect, it } from 'vitest';
import { formatCNPJ, isValidCNPJ, isValidCPF } from '../documents';

describe('CNPJ', () => {
  it('aceita CNPJ válido com e sem máscara', () => {
    expect(isValidCNPJ('11.222.333/0001-81')).toBe(true);
    expect(isValidCNPJ('11222333000181')).toBe(true);
  });
  it('rejeita dígito verificador incorreto, tamanho errado e sequências repetidas', () => {
    expect(isValidCNPJ('11.222.333/0001-82')).toBe(false);
    expect(isValidCNPJ('1122233300018')).toBe(false);
    expect(isValidCNPJ('00000000000000')).toBe(false);
  });
  it('formata', () => expect(formatCNPJ('11222333000181')).toBe('11.222.333/0001-81'));
});

describe('CPF', () => {
  it('valida', () => {
    expect(isValidCPF('529.982.247-25')).toBe(true);
    expect(isValidCPF('529.982.247-24')).toBe(false);
    expect(isValidCPF('111.111.111-11')).toBe(false);
  });
});
