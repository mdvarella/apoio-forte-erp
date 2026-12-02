import Decimal from 'decimal.js';

/**
 * Utilitários monetários. Nunca usar `number` para dinheiro em regras de negócio.
 * Arredondamento padrão: HALF_UP em 2 casas (documentado em docs/FINANCIAL_CALCULATIONS.md, FIN-R01).
 */
export const MoneyDecimal = Decimal.clone({ precision: 34, rounding: Decimal.ROUND_HALF_UP });
export type Money = InstanceType<typeof MoneyDecimal>;

export const money = (v: Decimal.Value): Money => new MoneyDecimal(v);
export const roundMoney = (v: Decimal.Value): Money => new MoneyDecimal(v).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

/** Rateia um valor em N partes, distribuindo centavos residuais nas primeiras parcelas (soma exata). */
export function splitMoney(total: Decimal.Value, parts: number): Money[] {
  if (!Number.isInteger(parts) || parts <= 0) throw new Error('parts deve ser inteiro positivo');
  const cents = new MoneyDecimal(total).times(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
  const base = cents.dividedToIntegerBy(parts);
  const remainder = cents.minus(base.times(parts)).toNumber();
  return Array.from({ length: parts }, (_, i) => base.plus(i < remainder ? 1 : 0).dividedBy(100));
}

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const formatBRL = (v: Decimal.Value): string => brl.format(roundMoney(v).toNumber());
