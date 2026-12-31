import { test } from "node:test";
import assert from "node:assert/strict";
import { decimalUnits, quoteLineCents } from "../src/lib/quotation-money.ts";

test("quotation totals are calculated in cents with 3-decimal quantities", () => {
  assert.equal(quoteLineCents("2", "125000.50"), 25000100);
  assert.equal(quoteLineCents("1.250", "100.02"), 12503);
  assert.equal(quoteLineCents("1", "0.00"), 0);
  assert.equal(quoteLineCents("0.001", "5.00"), 1);
});
test("reject invalid amounts and excess precision", () => {
  for (const quantity of ["", "0", "-1", "1.0001", "1e3", "1000.001"]) assert.equal(quoteLineCents(quantity, "10"), null);
  for (const price of ["", "-1", "1.001", "NaN", "10000000.01"]) assert.equal(quoteLineCents("1", price), null);
  assert.equal(decimalUnits("1250.25", 2, 1_000_000_000), 125025);
});
