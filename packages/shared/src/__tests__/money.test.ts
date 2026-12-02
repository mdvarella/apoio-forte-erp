import { describe, expect, it } from 'vitest';
import { formatBRL, money, roundMoney, splitMoney } from '../money';

describe('money', () => {
  it('evita erro de ponto flutuante', () => {
    expect(money('0.1').plus('0.2').toString()).toBe('0.3');
  });
  it('arredonda HALF_UP em 2 casas', () => {
    expect(roundMoney('2.345').toFixed(2)).toBe('2.35');
    expect(roundMoney('2.344').toFixed(2)).toBe('2.34');
    expect(roundMoney('-2.345').toFixed(2)).toBe('-2.35');
  });
  it('rateio preserva o total exato', () => {
    const parts = splitMoney('100.00', 3);
    expect(parts.map((p) => p.toFixed(2))).toEqual(['33.34', '33.33', '33.33']);
    expect(parts.reduce((a, b) => a.plus(b), money(0)).toFixed(2)).toBe('100.00');
  });
  it('rejeita número de parcelas inválido', () => {
    expect(() => splitMoney(10, 0)).toThrow();
  });
  it('formata em BRL', () => {
    expect(formatBRL('1234.5').replace(/\s/g, ' ')).toBe('R$ 1.234,50');
  });
});
