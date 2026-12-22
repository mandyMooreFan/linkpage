/**
 * **Which copy of the builder this is** (§7.8; #372).
 *
 * The published builder is rebuilt on every push to `main`, so "the live site" is a moving
 * target, and every walk of it has to record which copy it saw. Until this, the only place that
 * said was the Pages deploy log. The build now stamps itself (`vite.config.ts`) and the menu
 * says so on its last line — quiet, below the one thing the menu does.
 *
 * **Only a published copy is stamped.** The stamp is the commit GitHub Actions built from and the
 * day it built it; a copy built anywhere else has neither and says so with a fixed sentence.
 * That is deliberate, not a missing feature: §7.4's before-and-after photographs are taken from
 * local builds and compared byte for byte, and a line that changed with every commit would make
 * every pair of menu frames differ for a reason that is not a change.
 *
 * **Nothing here reaches the exported page.** §6.7's guarantee — the same project gives the same
 * bytes, no timestamps — is the renderer's, and the renderer is not told any of this.
 */

/** What `vite.config.ts` writes in: `null` for a copy that was not built to be published. */
declare const __LINKPAGE_BUILD__: unknown;

export interface Build {
  /** The first seven characters of the commit the copy was built from. */
  readonly commit: string;
  /** The day it was built, `YYYY-MM-DD`, in UTC. */
  readonly date: string;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The sentence a copy with no stamp carries. Fixed, so the photographs of the menu hold still. */
export const UNPUBLISHED = "Unpublished copy";

/**
 * A stamp, if what the build wrote in is one. Anything else — absent, half-filled, the wrong
 * shape — is no stamp, because a line that says `Version undefined` is worse than one that says
 * the copy is unpublished.
 */
export function readBuild(raw: unknown): Build | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { commit, date } = raw as { commit?: unknown; date?: unknown };
  if (typeof commit !== "string" || !/^[0-9a-f]{7}$/.test(commit)) return null;
  if (typeof date !== "string" || !/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(date))
    return null;
  return { commit, date };
}

/**
 * The line as the menu shows it: `Version 22 Dec 2026 · 2fa3584`.
 *
 * The day comes first because it is the half a person can read; the commit is the half a
 * reviewer copies into a record. Written out from the stamp's own digits rather than through
 * `Date`, so the line is the same in every time zone the builder is opened in.
 */
export function versionLine(build: Build | null): string {
  if (build === null) return UNPUBLISHED;
  const [year, month, day] = build.date.split("-");
  return `Version ${Number(day)} ${MONTHS[Number(month) - 1]} ${year} · ${build.commit}`;
}

/** This copy's stamp. `typeof` guards the one place the constant might not have been written in. */
export const BUILD: Build | null = readBuild(
  typeof __LINKPAGE_BUILD__ === "undefined" ? null : __LINKPAGE_BUILD__,
);
