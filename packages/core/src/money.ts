const SCALE = 4n;
const FACTOR = 10n ** SCALE;
const MONEY_PATTERN = /^(0|[1-9]\d*)(\.\d{1,4})?$/;

/** Nonnegative decimal string with up to four fraction digits. */
export type Money = string;

export function parseMoney(value: string): bigint {
  if (!MONEY_PATTERN.test(value)) {
    throw new Error("invalid money");
  }
  const [whole = "0", fraction = ""] = value.split(".");
  const frac = (fraction + "0000").slice(0, 4);
  return BigInt(whole) * FACTOR + BigInt(frac);
}

export function formatMoney(units: bigint): Money {
  if (units < 0n) {
    throw new Error("invalid money");
  }
  const whole = units / FACTOR;
  const frac = (units % FACTOR).toString().padStart(4, "0").replace(/0+$/, "");
  return frac.length === 0 ? whole.toString() : `${whole.toString()}.${frac}`;
}

export function addMoney(a: Money, b: Money): Money {
  return formatMoney(parseMoney(a) + parseMoney(b));
}
