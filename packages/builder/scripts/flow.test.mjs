/**
 * **The control for `flow.mjs`'s route.** `SPEC.md` §5.3, issue #336.
 *
 * The route was the other module held honest by none of §5.3's four ways. It is watched
 * *indirectly* — the census names a frame that never arrived — and that is how
 * [#270](../../issues/270) was caught **in the end, after three months**, during which every run
 * printed a skip line, exited 0, reported a cheerful `70 shots →`, and several tickets read past
 * it and reported a pair as a before and after. **Indirect and slow is the case a control exists
 * for.**
 *
 * **No browser.** `walkFlow` asks a page a small, fixed set of questions, so the known-bad cases
 * are reachable with a stub that answers them — the same move that made `census.mjs` checkable
 * *"without a browser, a server or a screenshot"*. What is under test is the route's own
 * reporting, not Playwright and not the census.
 *
 * **The trap, named on #336 before this was written.** `missing` refuses an empty list precisely
 * so a check over nothing cannot report nothing wrong — so every case here hands it a real
 * declared set, built by `flowFrames` from a real answers table, and the good case asserts the
 * silence as loudly as the bad cases assert the noise. **A control where `onMiss` always fires
 * proves nothing about a route that skips a screen.**
 */

import { afterEach, describe, expect, it, vi } from "vitest";
import { flowFrames, missing } from "./census.mjs";
import { SETTLE_LIMIT, settle, stepName, walkFlow } from "./flow.mjs";
import { LOGO_READ_LIMIT, answer } from "./wizard.mjs";

/**
 * The two steps in the real `ANSWERS` that need nothing typed, so the stub stays a stub. The logo
 * step is handed a file since #381 — which the stub takes without a word — and is still left by
 * its escape; this table is the test's own and only ever asked for its *arrive* frames.
 */
const SKIPPABLE = {
  "Do you have a logo?": { kind: "skip" },
  "Where else are you online?": { kind: "skip" },
};

/**
 * A page that serves headings from a script and advances when the walk presses on.
 *
 * `null` in the script means the flow is behind us; `{ h1: null }` means the flow is on screen
 * with nothing naming it, which is one of the four ways `walkFlow` gives up.
 */
function stubPage(script) {
  let at = 0;
  const step = () => script[at] ?? null;
  const generic = {
    count: async () => 1,
    first: () => generic,
    nth: () => generic,
    locator: () => generic,
    fill: async () => {},
    check: async () => {},
    setInputFiles: async () => {},
    click: async () => {},
    isEnabled: async () => true,
    isDisabled: async () => false,
    isChecked: async () => true,
    textContent: async () => null,
  };
  const advancing = { ...generic, first: () => advancing, click: async () => void (at += 1) };
  const h1 = {
    ...generic,
    first: () => h1,
    count: async () => (step()?.h1 ? 1 : 0),
    textContent: async () => step()?.h1 ?? null,
  };
  const flowRoot = { ...generic, first: () => flowRoot, count: async () => (step() ? 1 : 0) };

  return {
    locator: (sel) => {
      if (sel === '[data-screen="flow"]') return flowRoot;
      if (sel === '[data-screen="flow"] h1') return h1;
      if (sel === "[data-escape]") return advancing;
      return generic;
    },
    getByRole: (_role, options) =>
      String(options?.name ?? "").includes("Continue") ? advancing : generic,
    getByLabel: () => generic,
    evaluate: async () => undefined,
    waitForTimeout: async () => undefined,
  };
}

/** Run a script, collecting what the walk reached and what it gave up on. */
async function run(script) {
  const arrived = [];
  const missed = [];
  await walkFlow(stubPage(script), {
    onArrive: (_page, name) => void arrived.push(`${name}-arrive`),
    onMiss: (what, why) => void missed.push({ what, why }),
  });
  return { arrived, missed };
}

const INTENDED = flowFrames(SKIPPABLE);

describe("the route says so when it stops early (#336)", () => {
  it("walks a route that works, and says nothing — which is what makes the rest evidence", async () => {
    const { arrived, missed } = await run([
      { h1: "Do you have a logo?" },
      { h1: "Where else are you online?" },
      null,
    ]);

    expect(missed, "a walk that worked reports no miss").toEqual([]);
    expect(arrived).toEqual(INTENDED);
    expect(missing(INTENDED, arrived), "and the census finds nothing absent").toEqual([]);
  });

  it("skips a screen, and the census names the one that never arrived", async () => {
    const { arrived, missed } = await run([
      { h1: "Do you have a logo?" },
      { h1: "A question nobody wrote an answer for" },
    ]);

    expect(missed).toHaveLength(1);
    expect(missed[0].why).toContain("no answer known for");
    // The point of the whole file: the walk stopping is reported *by name*, not as a count.
    expect(missing(INTENDED, arrived)).toEqual(["02-where-else-are-you-online-arrive"]);
  });

  it("gives up when the flow is on screen with nothing naming it", async () => {
    const { missed } = await run([{ h1: null }]);
    expect(missed).toHaveLength(1);
    expect(missed[0].why).toContain("no heading to name it by");
  });

  it("gives up when the same step comes round again, rather than walking for ever", async () => {
    const { missed } = await run([
      { h1: "Do you have a logo?" },
      { h1: "Where else are you online?" },
      { h1: "Do you have a logo?" },
    ]);
    expect(missed).toHaveLength(1);
    expect(missed[0].why).toContain("came round again");
  });

  it("spells a step the way the census does, or every frame above is a phantom", () => {
    expect(stepName(1, "Do you have a logo?")).toBe("01-do-you-have-a-logo");
    expect(INTENDED).toEqual([
      "01-do-you-have-a-logo-arrive",
      "02-where-else-are-you-online-arrive",
    ]);
  });
});

/**
 * **A step that answers itself is looked at again, and a step that is answered and then declined
 * leaves by its escape** (#381).
 *
 * Two things the route did not do before, and both are the kind that fail quietly. The preset
 * step moves on the moment a row is pressed, so *answered* used to be a picture of the next
 * question; the route now presses `Back`, hands the step over with its answer showing, and
 * answers it again. And the logo step is given a file so its chosen state exists to be looked
 * at, then declined — if it were left by `Continue` instead, the project would carry a logo into
 * every later frame and all ten page variants, and nothing would say so.
 *
 * The stub here knows three controls by name, because which one was pressed is the whole question.
 */
function namedPage(script, { back = true } = {}) {
  let at = 0;
  const pressed = [];
  const step = () => script[at] ?? null;
  const base = {
    count: async () => 1,
    nth: () => base,
    locator: () => base,
    fill: async () => {},
    check: async () => {},
    setInputFiles: async () => {},
    click: async () => {},
    isEnabled: async () => true,
    isDisabled: async () => false,
    isChecked: async () => true,
    textContent: async () => null,
  };
  base.first = () => base;
  const control = (name, move, present = true) => {
    const one = {
      ...base,
      count: async () => (present ? 1 : 0),
      click: async () => {
        pressed.push(`${name} on “${step()?.h1}”`);
        at += move;
      },
    };
    one.first = () => one;
    return one;
  };
  const h1 = {
    ...base,
    count: async () => (step()?.h1 ? 1 : 0),
    textContent: async () => step()?.h1 ?? null,
  };
  h1.first = () => h1;
  const flowRoot = { ...base, count: async () => (step() ? 1 : 0) };
  flowRoot.first = () => flowRoot;

  const page = {
    locator: (sel) => {
      if (sel === '[data-screen="flow"]') return flowRoot;
      if (sel === '[data-screen="flow"] h1') return h1;
      if (sel === "[data-escape]") return control("escape", 1);
      return base;
    },
    getByRole: (_role, options) => {
      const name = String(options?.name ?? "");
      if (name === "Back") return control("Back", -1, back);
      if (name.includes("Continue")) return control("Continue", 1);
      return control(name, 1);
    },
    getByLabel: () => base,
    evaluate: async () => undefined,
    waitForTimeout: async () => undefined,
  };
  return { page, pressed, title: () => step()?.h1 ?? null };
}

describe("a step is looked at with its answer showing (#381)", () => {
  const PRESET = "What kind of business is this?";

  it("comes back to a step that answered itself before handing it over, then goes on", async () => {
    const stub = namedPage([{ h1: PRESET }, { h1: "Where else are you online?" }, null]);
    const answered = [];
    const missed = [];
    await walkFlow(stub.page, {
      onAnswered: (_page, name) => void answered.push([name, stub.title()]),
      onMiss: (what, why) => void missed.push({ what, why }),
    });

    expect(missed).toEqual([]);
    // The point: when the preset step is handed over as answered, the preset step is on screen.
    expect(answered[0]).toEqual(["01-what-kind-of-business-is-this", PRESET]);
    expect(stub.pressed.slice(0, 3)).toEqual([
      `Food & drink on “${PRESET}”`,
      "Back on “Where else are you online?”",
      `Food & drink on “${PRESET}”`,
    ]);
    // And the walk still reaches the step after it.
    expect(answered[1]?.[0]).toBe("02-where-else-are-you-online");
  });

  it("says so, by name, when Back does not bring the step back", async () => {
    const stub = namedPage([{ h1: PRESET }, { h1: "Where else are you online?" }, null], {
      back: false,
    });
    const answered = [];
    const missed = [];
    await walkFlow(stub.page, {
      onAnswered: (_page, name) => void answered.push(name),
      onMiss: (what, why) => void missed.push({ what, why }),
    });

    expect(missed).toHaveLength(1);
    expect(missed[0].what).toContain(PRESET);
    expect(missed[0].why).toContain("did not return to it");
    expect(answered, "a step that could not be shown is not reported as shown").toEqual([]);
  });

  it("leaves a step it answered and then declines by the escape, never by Continue", async () => {
    const stub = namedPage([{ h1: "Do you have a logo?" }, null]);
    const answered = [];
    await walkFlow(stub.page, { onAnswered: (_page, name) => void answered.push(name) });

    expect(answered, "the chosen state is handed over").toEqual(["01-do-you-have-a-logo"]);
    expect(stub.pressed).toEqual(["escape on “Do you have a logo?”"]);
  });
});

/**
 * **The logo step's wait ends when the screen says so, and each way it can end badly is named.**
 *
 * The first cut waited a flat three seconds for the chosen-file line and went red on CI in one
 * walk of four, with a message that could not tell a slow runner from a refused file. The wait
 * now follows the drop zone, which the builder holds disabled while it reads.
 */
describe("the logo step is waited for by its own signal (#381)", () => {
  function logoPage({ chosenAfter = Infinity, busyFor = 0, notice = null }) {
    let polls = 0;
    const waits = [];
    const any = {
      count: async () => 1,
      setInputFiles: async () => {},
      isDisabled: async () => polls < busyFor,
      textContent: async () => notice,
    };
    any.first = () => any;
    const chosen = { ...any, count: async () => (polls >= chosenAfter ? 1 : 0) };
    const said = { ...any, count: async () => (notice === null ? 0 : 1) };
    said.first = () => said;
    return {
      waits,
      locator: (sel) =>
        sel.includes("[data-chosen]") ? chosen : sel.includes("[data-notice]") ? said : any,
      evaluate: async () => undefined,
      waitForTimeout: async (ms) => {
        polls += 1;
        waits.push(ms);
      },
    };
  }
  const LOGO = { kind: "logo", decline: true };

  it("waits past three seconds for a picture that is still being read, and takes it", async () => {
    // 60 polls of 100ms is six seconds: twice what the first cut allowed.
    const page = logoPage({ chosenAfter: 60, busyFor: 60 });
    await expect(answer(page, LOGO)).resolves.toBe(true);
    expect(page.waits).toHaveLength(60);
  });

  it("names a refusal with the sentence the builder gave, without waiting out the limit", async () => {
    const page = logoPage({ busyFor: 3, notice: "That file isn’t a picture we can use." });
    await expect(answer(page, LOGO)).rejects.toThrow(
      "refused it (“That file isn’t a picture we can use.”)",
    );
    expect(page.waits.length).toBeLessThan(20);
  });

  it("says it was still reading when the limit runs out", async () => {
    const page = logoPage({ busyFor: Infinity });
    await expect(answer(page, LOGO)).rejects.toThrow(
      `was still reading it ${LOGO_READ_LIMIT / 1000}s later`,
    );
  });
});

/**
 * **`settle` reads the screen, not only the clock.**
 *
 * The frame this is for: a browser's first launch after install was late with its first frame,
 * `<main>`'s fade-in had not started when the 400ms ran out, and `desktop/01-…-arrive.png` came
 * out pure white while the walk read the heading off the same document and carried on.
 *
 * **Still no browser.** What `settle` runs in the page is one function over
 * `document.getAnimations()`, so the stub page runs that same function against a document that
 * holds whatever animations the case needs — the function under test is the real one.
 */
describe("settle waits for what is still moving, and refuses what never stops", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  /** `<main>`'s fade-in, mid-flight unless the case says otherwise. */
  const fade = (over = {}) => ({
    playState: "running",
    pending: false,
    animationName: "fade-in",
    effect: { target: { tagName: "MAIN" }, getComputedTiming: () => ({ endTime: 320 }) },
    finished: new Promise(() => {}),
    ...over,
  });

  const pageHolding = (animations) => {
    vi.stubGlobal("document", { getAnimations: () => animations });
    return { waitForTimeout: async () => undefined, evaluate: async (fn, arg) => fn(arg) };
  };

  it("hands on a screen with nothing moving — the silence the other cases are measured against", async () => {
    await expect(settle(pageHolding([]))).resolves.toBeUndefined();
    await expect(
      settle(pageHolding([fade({ playState: "finished", finished: Promise.resolve() })])),
    ).resolves.toBeUndefined();
  });

  it("holds a screen whose fade is still running until the fade is over", async () => {
    let finish;
    const finished = new Promise((resolve) => (finish = resolve));
    let handedOn = false;
    const settling = settle(pageHolding([fade({ finished })])).then(() => (handedOn = true));

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(handedOn, "the 400ms has passed and the fade has not: it must still be waiting").toBe(
      false,
    );

    finish();
    await settling;
    expect(handedOn).toBe(true);
  });

  it("counts a fade that has not started yet — the cold browser's case — as still moving", async () => {
    let finish;
    const finished = new Promise((resolve) => (finish = resolve));
    let handedOn = false;
    const notStarted = fade({ playState: "running", pending: true, finished });
    const settling = settle(pageHolding([notStarted])).then(() => (handedOn = true));

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(handedOn).toBe(false);
    finish();
    await settling;
  });

  it("refuses a screen that never stops moving, and names what was moving", async () => {
    vi.useFakeTimers();
    const refusal = expect(settle(pageHolding([fade()]))).rejects.toThrow(
      /still moving 5s after it should have settled \(fade-in on <main>\)/,
    );
    await vi.advanceTimersByTimeAsync(SETTLE_LIMIT);
    await refusal;
  });

  it("is not held by an animation that is paused, endless, or cancelled", async () => {
    const paused = fade({ playState: "paused" });
    const endless = fade({
      effect: { target: { tagName: "SPAN" }, getComputedTiming: () => ({ endTime: Infinity }) },
    });
    const cancelled = fade({ finished: Promise.reject(new Error("cancelled")) });
    await expect(settle(pageHolding([paused, endless, cancelled]))).resolves.toBeUndefined();
  });
});
