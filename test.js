// Run with:  node --test
const test = require("node:test");
const assert = require("node:assert/strict");
const calc = require("./calc.js");

const close = (actual, expected, tol = 1e-9) =>
  assert.ok(Math.abs(actual - expected) < tol, "expected " + actual + " to be close to " + expected);

const put = {
  type: "cashSecuredPut", stockPrice: 50, strike: 48, premium: 1.2,
  contracts: 1, days: 30, fee: 0.65
};
const call = {
  type: "coveredCall", stockPrice: 50, costBasis: 49, strike: 52, premium: 1.0,
  contracts: 2, days: 45, fee: 0.65
};

test("cash-secured put: credit, break-even, capital and returns", () => {
  const r = calc.calculate(put);
  assert.deepEqual(r.errors, []);
  close(r.credit, 119.35);                       // 1.20 * 100 - 0.65
  close(r.breakeven, 48 - 1.1935);               // strike minus net premium per share
  close(r.capital, 4800);                        // strike * 100
  close(r.maxProfit, 119.35);
  close(r.premiumYield, 119.35 / 4800);
  close(r.annualizedPremiumYield, (119.35 / 4800) * (365 / 30));
  close(r.discountToCurrentPct, (50 - 46.8065) / 50);
});

test("cash-secured put: max loss is break-even times shares", () => {
  const r = calc.calculate(put);
  close(r.maxLoss, 46.8065 * 100);
});

test("covered call: credit, break-even and capped profit", () => {
  const r = calc.calculate(call);
  assert.deepEqual(r.errors, []);
  close(r.credit, 200 - 1.3);                    // 1.00 * 200 - 0.65 * 2
  close(r.netPremiumPerShare, 198.7 / 200);
  close(r.breakeven, 49 - 198.7 / 200);
  close(r.capital, 49 * 200);
  close(r.maxProfit, (52 - 49) * 200 + 198.7);   // stock gain to strike plus premium
  close(r.maxReturn, r.maxProfit / r.capital);
  close(r.annualizedMaxReturn, r.maxReturn * (365 / 45));
  close(r.downsideProtectionPct, (198.7 / 200) / 50);
});

test("payoff at expiration matches the closed-form results", () => {
  // Put: worth the full credit when price >= strike, loses $1 per $1 below break-even.
  close(calc.profitAtExpiration(put, 60), 119.35);
  close(calc.profitAtExpiration(put, 48), 119.35);
  close(calc.profitAtExpiration(put, 46.8065), 0, 1e-6);
  close(calc.profitAtExpiration(put, 0), 119.35 - 4800);
  // Call: profit capped at the strike, break-even at cost basis minus premium.
  close(calc.profitAtExpiration(call, 70), calc.calculate(call).maxProfit);
  close(calc.profitAtExpiration(call, call.costBasis - 198.7 / 200), 0, 1e-6);
});

test("payoff curve covers 50% to 150% of the stock price", () => {
  const curve = calc.payoffCurve(put, 11);
  assert.equal(curve.length, 11);
  close(curve[0].price, 25);
  close(curve[10].price, 75);
});

test("warnings fire for in-the-money and below-basis strikes", () => {
  const itmPut = calc.calculate(Object.assign({}, put, { strike: 55 }));
  assert.equal(itmPut.warnings.length, 1);
  const lowCall = calc.calculate(Object.assign({}, call, { strike: 47 }));
  assert.equal(lowCall.warnings.length, 2);      // below basis and in the money
  assert.equal(calc.calculate(put).warnings.length, 0);
});

test("invalid input returns errors instead of numbers", () => {
  assert.ok(calc.calculate(Object.assign({}, put, { premium: 0 })).errors.length > 0);
  assert.ok(calc.calculate(Object.assign({}, put, { days: -5 })).errors.length > 0);
  assert.ok(calc.calculate(Object.assign({}, put, { contracts: 1.5 })).errors.length > 0);
  assert.ok(calc.calculate(Object.assign({}, put, { fee: -1 })).errors.length > 0);
  assert.ok(calc.calculate(Object.assign({}, put, { strike: NaN })).errors.length > 0);
  assert.ok(calc.calculate(Object.assign({}, call, { costBasis: 0 })).errors.length > 0);
  assert.ok(calc.calculate(Object.assign({}, put, { type: "straddle" })).errors.length > 0);
});

test("cost basis is only required for covered calls", () => {
  const r = calc.calculate(Object.assign({}, put, { costBasis: NaN }));
  assert.deepEqual(r.errors, []);
});
