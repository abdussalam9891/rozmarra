import { describe, expect, it } from "vitest";
import {
  compareWindow,
  dayPassedThisMonth,
  monthStartOf,
  monthLabelShort,
  monthTitle,
  addDays,
  currentMonthIST,
  dayLabel,
  formatTimeIST,
  isISODate,
  isMonthKey,
  monthKeyOf,
  monthLabel,
  monthRange,
  shiftMonth,
  toISTDate,
  todayIST,
  yesterdayIST,
} from "./dates";

describe("todayIST — IST day boundaries (UTC+5:30)", () => {
  it("23:59:59 IST is still the same IST day", () => {
    // 2026-12-05 23:59:59 IST = 2026-12-05 18:29:59Z
    expect(todayIST(new Date("2026-12-05T18:29:59Z"))).toBe("2026-12-05");
  });

  it("00:00 IST starts the next IST day", () => {
    // 2026-12-06 00:00 IST = 2026-12-05 18:30Z
    expect(todayIST(new Date("2026-12-05T18:30:00Z"))).toBe("2026-12-06");
  });

  it("an entry at 00:30 IST belongs to that IST day, not the UTC day", () => {
    // 2026-12-06 00:30 IST = 2026-12-05 19:00Z (UTC still says the 5th)
    const instant = new Date("2026-12-05T19:00:00Z");
    expect(instant.toISOString().slice(0, 10)).toBe("2026-12-05");
    expect(todayIST(instant)).toBe("2026-12-06");
  });

  it("05:29 IST is the IST day even though UTC is the previous day", () => {
    expect(todayIST(new Date("2026-12-05T23:59:00Z"))).toBe("2026-12-06");
  });

  it("crosses month and year boundaries in IST", () => {
    // 2027-01-01 00:00 IST = 2026-12-31 18:30Z
    expect(todayIST(new Date("2026-12-31T18:29:59Z"))).toBe("2026-12-31");
    expect(todayIST(new Date("2026-12-31T18:30:00Z"))).toBe("2027-01-01");
    // 2026-03-01 00:10 IST = 2026-02-28 18:40Z
    expect(todayIST(new Date("2026-02-28T18:40:00Z"))).toBe("2026-03-01");
  });

  it("toISTDate accepts ISO strings (e.g. created_at timestamptz)", () => {
    expect(toISTDate("2026-12-05T19:00:00+00:00")).toBe("2026-12-06");
    expect(toISTDate("2026-12-06T00:30:00+05:30")).toBe("2026-12-06");
    expect(() => toISTDate("not a date")).toThrow();
  });

  it("yesterdayIST is relative to the IST day", () => {
    expect(yesterdayIST(new Date("2026-12-05T19:00:00Z"))).toBe("2026-12-05");
    expect(yesterdayIST(new Date("2027-01-01T00:00:00Z"))).toBe("2026-12-31");
  });
});

describe("addDays", () => {
  it("handles month, year and leap-year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
    expect(addDays("2026-12-06", 0)).toBe("2026-12-06");
    expect(addDays("2026-12-06", -36)).toBe("2026-10-31");
  });
});

describe("isISODate", () => {
  it("validates real calendar dates", () => {
    expect(isISODate("2026-12-06")).toBe(true);
    expect(isISODate("2028-02-29")).toBe(true);
    expect(isISODate("2027-02-29")).toBe(false);
    expect(isISODate("2026-13-01")).toBe(false);
    expect(isISODate("2026-12-6")).toBe(false);
    expect(isISODate("06-12-2026")).toBe(false);
  });
});

describe("dayLabel", () => {
  const today = "2026-12-06"; // a Sunday
  it("uses Aaj / Kal", () => {
    expect(dayLabel("2026-12-06", today)).toBe("Aaj");
    expect(dayLabel("2026-12-05", today)).toBe("Kal");
  });

  it("uses 'Sat, 5 Dec' style for older days", () => {
    expect(dayLabel("2026-12-04", today)).toBe("Fri, 4 Dec");
    expect(dayLabel("2026-11-28", today)).toBe("Sat, 28 Nov");
  });

  it("adds the year for other years", () => {
    expect(dayLabel("2025-12-05", today)).toBe("Fri, 5 Dec 2025");
  });

  it("Kal works across a year boundary", () => {
    expect(dayLabel("2026-12-31", "2027-01-01")).toBe("Kal");
  });
});

describe("formatTimeIST", () => {
  it("shows IST wall-clock time", () => {
    expect(formatTimeIST("2026-12-05T19:00:00Z").replace(/\s/g, " ")).toMatch(
      /^12:30 am$/i,
    );
    expect(formatTimeIST("2026-12-06T10:35:00Z").replace(/\s/g, " ")).toMatch(
      /^4:05 pm$/i,
    );
  });
});

describe("months", () => {
  it("monthKeyOf / currentMonthIST", () => {
    expect(monthKeyOf("2026-12-06")).toBe("2026-12");
    // 2027-01-01 00:30 IST — already January in IST
    expect(currentMonthIST(new Date("2026-12-31T19:00:00Z"))).toBe("2027-01");
  });

  it("shiftMonth crosses years", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-06", -18)).toBe("2024-12");
    expect(() => shiftMonth("2026-13", 1)).toThrow();
  });

  it("monthRange gives SQL-friendly bounds", () => {
    expect(monthRange("2026-12")).toEqual({
      start: "2026-12-01",
      endExclusive: "2027-01-01",
      lastDay: "2026-12-31",
    });
    expect(monthRange("2028-02").lastDay).toBe("2028-02-29");
    expect(monthRange("2027-02").lastDay).toBe("2027-02-28");
  });

  it("isMonthKey", () => {
    expect(isMonthKey("2026-12")).toBe(true);
    expect(isMonthKey("2026-00")).toBe(false);
    expect(isMonthKey("2026-1")).toBe(false);
  });

  it("monthLabel", () => {
    expect(monthLabel("2026-12")).toBe("December 2026");
  });
});

describe("monthLabelShort / monthTitle", () => {
  it("labels months for the switcher and titles", () => {
    expect(monthLabelShort("2026-12")).toBe("Dec 2026");
    expect(monthTitle("2026-12", "2026-12")).toBe("December");
    expect(monthTitle("2026-01", "2026-12")).toBe("January");
    expect(monthTitle("2025-11", "2026-01")).toBe("November 2025");
    expect(() => monthTitle("2026-13", "2026-12")).toThrow();
  });
});

describe("compareWindow", () => {
  it("current month: the same days of last month", () => {
    expect(compareWindow("2026-12", "2026-12-13")).toEqual({ start: "2026-11-01", endExclusive: "2026-11-14", days: 13 });
    expect(compareWindow("2026-12", "2026-12-01")).toEqual({ start: "2026-11-01", endExclusive: "2026-11-02", days: 1 });
  });
  it("last month as short as today's day or shorter: all of it", () => {
    // Mar 30 and Mar 31 vs a 28-day Feb; Mar 28 too (all 28 days).
    for (const today of ["2026-03-28", "2026-03-30", "2026-03-31"]) {
      expect(compareWindow("2026-03", today)).toEqual({ start: "2026-02-01", endExclusive: "2026-03-01", days: null });
    }
    expect(compareWindow("2026-03", "2026-03-27")).toEqual({ start: "2026-02-01", endExclusive: "2026-02-28", days: 27 });
    // Leap year: Feb has 29.
    expect(compareWindow("2028-03", "2028-03-28").days).toBe(28);
    expect(compareWindow("2028-03", "2028-03-29").days).toBeNull();
    // Dec 31 vs a 30-day Nov, Jan 31 vs a 31-day Dec.
    expect(compareWindow("2026-12", "2026-12-30").days).toBeNull();
    expect(compareWindow("2027-01", "2027-01-30")).toEqual({ start: "2026-12-01", endExclusive: "2026-12-31", days: 30 });
    expect(compareWindow("2027-01", "2027-01-31").days).toBeNull();
  });
  it("past months: whole month vs whole month", () => {
    expect(compareWindow("2026-11", "2026-12-13")).toEqual({ start: "2026-10-01", endExclusive: "2026-11-01", days: null });
    expect(compareWindow("2026-01", "2026-12-13")).toEqual({ start: "2025-12-01", endExclusive: "2026-01-01", days: null });
  });
});

describe("monthly rules (F-16)", () => {
  it("knows when this month's day has gone by", () => {
    expect(dayPassedThisMonth(1, "2026-12-13")).toBe(true);
    expect(dayPassedThisMonth(12, "2026-12-13")).toBe(true);
    expect(dayPassedThisMonth(13, "2026-12-13")).toBe(false); // today: posted right away
    expect(dayPassedThisMonth(28, "2026-12-13")).toBe(false);
  });
  it("finds the 1st of the month", () => {
    expect(monthStartOf("2026-12-13")).toBe("2026-12-01");
  });
});
