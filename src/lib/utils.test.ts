import { describe, expect, it } from 'vitest';
import { addMoney, divideMoneyEqually, formatCurrency, subtractMoney } from './utils';

describe('money utils', () => {
  it('adds and subtracts decimal money safely', () => {
    expect(addMoney('1000.50', '250.25')).toBe('1250.75');
    expect(subtractMoney('1000.00', '250.50')).toBe('749.50');
  });

  it('distributes equal shares with deterministic remainder', () => {
    expect(divideMoneyEqually('10000.00', 3)).toEqual({ share: '3333.33', remainder: '0.01' });
  });

  it('formats NGN currency', () => {
    expect(formatCurrency('1500')).toContain('1,500.00');
  });
});
