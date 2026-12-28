import { describe, expect, it } from "vitest";
import { formatMinutes, parseDuration } from "@/shared/lib/duration";

describe("parseDuration", () => {
  it.each([
    ["1h 30m", 90],
    ["1h30m", 90],
    ["1h30", 90],
    ["1H 5M", 65],
    ["2h", 120],
    ["90m", 90],
    ["90 m", 90],
    ["1:30", 90],
    ["0:05", 5],
    ["1.5", 90],
    ["1,5", 90],
    ["1.5h", 90],
    [".5", 30],
    ["2", 120],
    ["0.33", 20],
    ["  3  ", 180],
    ["0", 0],
    ["", 0],
    ["   ", 0],
    ["25h", 1500],
  ])("reads %j as %i minutes", (text, minutes) => {
    expect(parseDuration(text)).toBe(minutes);
  });

  it.each(["2x", "-1", "1:75", "1h 75m", "h", "1.2.3", "1h 2h", "one"])("can't read %j", (text) => {
    expect(parseDuration(text)).toBeNull();
  });

  it.each([1, 45, 60, 90, 1440])("reads back what %i minutes is shown as", (minutes) => {
    expect(parseDuration(formatMinutes(minutes))).toBe(minutes);
  });
});
