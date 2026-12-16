import type { RollToastEntry } from '../types';

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Regra oficial de Ordem Paranormal:
 * - Se atributo > 0: rola N dados d20 e escolhe o MAIOR + bônus.
 * - Se atributo <= 0: rola (2 + |atributo|) dados d20 e escolhe o MENOR + bônus.
 */
export function rollOrdemTest(
  label: string,
  attributeValue: number,
  bonus: number
): RollToastEntry {
  const isDisadvantage = attributeValue <= 0;
  const diceCount = isDisadvantage ? 2 + Math.abs(attributeValue) : attributeValue;
  const rolls = Array.from({ length: diceCount }, () => randInt(1, 20));
  const chosen = isDisadvantage ? Math.min(...rolls) : Math.max(...rolls);
  const total = chosen + bonus;

  const bonusStr = bonus === 0 ? '' : bonus > 0 ? `+${bonus}` : `${bonus}`;
  const formula = isDisadvantage
    ? `${diceCount}d20 (menor)${bonusStr}`
    : `${diceCount}d20${bonusStr}`;

  return {
    id: crypto.randomUUID(),
    label,
    formula,
    rolls,
    chosen,
    bonus,
    total,
    isCrit: chosen === 20,
    isFumble: chosen === 1,
    timestamp: Date.now(),
  };
}

/**
 * Rola fórmulas livres de dano/rituais/dados: ex "1d10", "3d8+3", "2d6+1d4+5", "3d10x10"
 */
export function rollDiceFormula(
  label: string,
  rawFormula: string
): RollToastEntry | null {
  const cleaned = rawFormula.replace(/\s+/g, '').toLowerCase();
  if (!cleaned) return null;

  const tokens = cleaned.match(/[+-]?[^+-]+/g);
  if (!tokens) return null;

  const allRolls: number[] = [];
  let flatBonus = 0;
  let diceSum = 0;
  let valid = false;

  for (const tok of tokens) {
    const sign = tok.startsWith('-') ? -1 : 1;
    const body = tok.replace(/^[+-]/, '');

    const diceMatch = body.match(/^(\d*)d(\d+)(?:[*x](\d+))?$/);
    if (diceMatch) {
      const count = Math.min(50, Math.max(1, Number(diceMatch[1] || '1')));
      const sides = Math.min(1000, Math.max(2, Number(diceMatch[2])));
      const mult = diceMatch[3] ? Math.min(100, Math.max(1, Number(diceMatch[3]))) : 1;
      valid = true;
      for (let i = 0; i < count; i += 1) {
        const r = randInt(1, sides);
        allRolls.push(sign * r);
        diceSum += sign * r * mult;
      }
    } else if (/^\d+$/.test(body)) {
      valid = true;
      flatBonus += sign * Number(body);
    } else {
      return null;
    }
  }

  if (!valid) return null;

  return {
    id: crypto.randomUUID(),
    label,
    formula: cleaned,
    rolls: allRolls,
    bonus: flatBonus,
    total: diceSum + flatBonus,
    timestamp: Date.now(),
  };
}
