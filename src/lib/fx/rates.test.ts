import { describe, expect, it } from "vitest";
import { formatVnd, marketRateToVnd, parseUpstream, toVnd } from "@/lib/fx/rates";

const upstream = {
  result: "success",
  base_code: "USD",
  time_last_update_unix: 1_798_329_751,
  rates: { USD: 1, VND: 26_000, EUR: 0.925, SGD: 1.3 },
};

describe("exchange rates", () => {
  it("parses the provider response and rejects unusable ones", () => {
    const snap = parseUpstream(upstream);
    expect(snap.base).toBe("USD");
    expect(snap.updatedAt).toBe(new Date(1_798_329_751_000).toISOString());
    expect(() => parseUpstream({ ...upstream, result: "error" })).toThrow();
    expect(() => parseUpstream({ ...upstream, rates: { USD: 1, EUR: 0.9 } })).toThrow(/missing/);
    expect(() => parseUpstream({ ...upstream, rates: { USD: 1, VND: -5 } })).toThrow();
  });

  it("converts through the USD base and prefers the user's own rate", () => {
    const snap = parseUpstream(upstream);
    expect(marketRateToVnd("EUR", snap)).toBeCloseTo(28_108.1, 1);
    expect(marketRateToVnd("usd", snap)).toBe(26_000);
    expect(marketRateToVnd("XYZ", snap)).toBeNull();
    expect(marketRateToVnd("EUR", null)).toBeNull();
    expect(toVnd(2770, "EUR", snap)).toMatchObject({ kind: "market" });
    expect(toVnd(2770, "EUR", snap)!.vnd).toBeCloseTo(77_859_459, -1);
    expect(toVnd(2770, "EUR", snap, { EUR: 28_500 })).toEqual({ vnd: 78_945_000, rate: 28_500, kind: "manual" });
    expect(toVnd(2770, "EUR", null, { EUR: 28_500 })?.kind).toBe("manual");
    expect(toVnd(15_000_000, "VND", null)).toEqual({ vnd: 15_000_000, rate: 1, kind: "same" });
    expect(toVnd(100, "XYZ", snap)).toBeNull();
  });

  it("formats VND compactly", () => {
    expect(formatVnd(77_859_459, "vi-VN")).toBe("77,9 triệu ₫");
    expect(formatVnd(3_737_253_600, "vi-VN")).toBe("3,74 tỷ ₫");
    expect(formatVnd(77_859_459, "en-GB")).toBe("77.9 million ₫");
    expect(formatVnd(512_345, "vi-VN")).toBe("512.000 ₫");
  });
});
