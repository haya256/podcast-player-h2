import { test } from "node:test";
import assert from "node:assert/strict";
import { clamp, formatDb, formatPercent, formatRate, formatTime } from "../public/js/format.js";

test("formatTime", () => {
  assert.equal(formatTime(0), "0:00");
  assert.equal(formatTime(59.9), "0:59");
  assert.equal(formatTime(123), "2:03");
  assert.equal(formatTime(3723), "1:02:03");
  assert.equal(formatTime(NaN), "--:--");
  assert.equal(formatTime(Infinity), "--:--");
});

test("clamp", () => {
  assert.equal(clamp(5, 0, 1), 1);
  assert.equal(clamp(-5, 0, 1), 0);
  assert.equal(clamp(0.5, 0, 1), 0.5);
});

test("単位の表示", () => {
  assert.equal(formatDb(3), "+3 dB");
  assert.equal(formatDb(0), "0 dB");
  assert.equal(formatDb(-12), "-12 dB");
  assert.equal(formatPercent(0.4), "40%");
  assert.equal(formatRate(1.5), "1.50×");
});
