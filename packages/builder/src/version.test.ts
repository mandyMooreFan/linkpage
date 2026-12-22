import { describe, expect, it } from "vitest";
import { BUILD, UNPUBLISHED, readBuild, versionLine } from "./version.js";

describe("which copy of the builder this is (#372)", () => {
  it("says the day it was published, then the commit", () => {
    expect(versionLine({ commit: "2fa3584", date: "2026-12-22" })).toBe(
      "Version 22 Dec 2026 · 2fa3584",
    );
    // No leading zero on the day, and every month has a name.
    expect(versionLine({ commit: "a9f6332", date: "2027-01-05" })).toBe(
      "Version 5 Jan 2027 · a9f6332",
    );
  });

  it("says a copy with no stamp is unpublished, in words that never change", () => {
    expect(versionLine(null)).toBe(UNPUBLISHED);
    expect(UNPUBLISHED).toBe("Unpublished copy");
  });

  it("takes a stamp only when it is a whole one", () => {
    expect(readBuild({ commit: "2fa3584", date: "2026-12-22" })).toEqual({
      commit: "2fa3584",
      date: "2026-12-22",
    });
    for (const bad of [
      null,
      undefined,
      "2fa3584",
      {},
      { commit: "2fa3584" },
      { commit: "2fa3584", date: "" },
      { commit: "2fa3584", date: "22 Dec 2026" },
      { commit: "2fa3584", date: "2026-13-01" },
      { commit: "", date: "2026-12-22" },
      { commit: "2fa35", date: "2026-12-22" },
      { commit: "not-hex", date: "2026-12-22" },
      // The whole forty characters is not what the line prints; the build cuts it to seven.
      { commit: "2fa3584c0ffee2fa3584c0ffee2fa3584c0ffee0", date: "2026-12-22" },
    ]) {
      expect(readBuild(bad), JSON.stringify(bad)).toBeNull();
    }
  });

  it("gives this copy a line, whichever kind of copy it is", () => {
    // Under GitHub Actions the tests run on a stamped build; anywhere else, on an unstamped one.
    expect(versionLine(BUILD)).toMatch(
      /^(Version \d{1,2} [A-Z][a-z]{2} \d{4} · [0-9a-f]{7}|Unpublished copy)$/,
    );
  });
});
