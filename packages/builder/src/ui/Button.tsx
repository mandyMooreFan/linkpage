import type { ButtonHTMLAttributes, JSX, Ref } from "react";

/**
 * The tool's button weights, written once.
 *
 * **A component rather than `@apply` or a repeated utility string** (`SPEC.md` §7.4). `@apply`
 * rebuilds the indirection utilities exist to remove — a class whose meaning lives in another
 * file — and a repeated string is the same decision copied until one copy is wrong. It had been
 * copied at ten call sites, three of which had dropped `tap` and fallen under §7.6's touch floor,
 * and one of which had invented a fourth weight nobody named. `controls.test.ts` holds the rule
 * now by reading the sources.
 *
 * Paper has no boxes (§7.4), so weight is carried by fill and by type rather than by borders:
 * `primary` is the one filled thing on a screen, `secondary` is a hairline outline, and `quiet`
 * is a sentence you can press.
 *
 * **The three pressable weights differ only in fill, border and rule.** They share a padding, a
 * radius, a type size and a tap floor, so a primary and a secondary standing next to each other
 * are the same box. Two of those agreements are new: `primary` was `px-5` against everyone else's
 * `px-4`, and it declared no type size at all, inheriting one from whatever serif chain it
 * happened to sit in. **The box is `px-6 py-3` since #409** — 48px tall on the body size, a step
 * over the tap floor and a step wider — because the owner read the `px-4 py-2` box on a laptop
 * as a tag rather than a button. The step is taken once, here, by every box at once.
 *
 * **The fill is the tool's accent, not the ink** (#409; `--color-accent` in `theme.css`, which
 * is the progress bar's indigo under a second name). The owner's words: `Continue` in *the
 * tool's own accent*, fixed, never the colour the owner picked for their page. Ground-coloured
 * words stand on it at 9.30:1. It carries a transparent hairline too, so that it is the *same
 * height* as the outlined box beside it — without one the fill stood 48px to the outline's 50,
 * which `layout.e2e.ts` caught the first time the three were measured together. Everything else
 * about the weight is as it was: one fill, spent once per screen, stepping toward the ground
 * under the pointer.
 *
 * **`Back` is not a weight of its own, and since #409 it is not the quiet one either.** The
 * owner read an underlined word among boxes as a link rather than a button, so the ways off a
 * screen — `Back`, the escape, the replace fork's `Cancel` — are all `secondary`, the same box,
 * and it is the row (`Question.tsx`) that tells them apart by where they stand. `quiet` stays
 * for the sentences that sit beside an owner's own content: `Remove`, `Advanced`, *Or type a
 * code*.
 *
 * **Every weight says when it is unavailable**, and each says it with the instrument it has. Only
 * `primary` used to. A disabled `secondary` looked exactly like an enabled one, which mattered
 * most on the "Add" button — disabled on every screen load, because the box beside it starts
 * empty. `primary` drops its fill to `rule`, `secondary` keeps its hairline and steps its text
 * back to the quiet ink — and `quiet`, which now rests at that ink, drops the underline instead
 * (see the weight itself).
 *
 * **A button is as wide as its words, and the weight is where that is said** (`SPEC.md` §4, §6;
 * finding B-72, #230). `w-fit` on all three box weights, so a `primary` is the same object in a
 * flex column, in a flex row and in ordinary block flow. What was here before did not say a width
 * at all: `primary` carried `shrink-0`, which is a *main-axis* class and decides nothing about how
 * wide a button is drawn, and `secondary` and `quiet` carried `self-start`, which reaches the width
 * only by way of the cross axis and drags a screen's vertical alignment along with it. So the width
 * was each container's — `Continue` stretched the whole flow column while `Download index.html`,
 * the same weight one screen over, fit its words — and three containers had to write `items-start`
 * and then `w-full` on every child that was *not* a button, to put back the default they had just
 * taken away from it.
 *
 * **`w-fit` is a definite width, which is what makes this a rule rather than a preference**: a
 * flex parent's `align-items: stretch` has nothing left to stretch, so no ancestor can widen a
 * button by accident. `w-fit` also never overflows — it is capped at the space available — so a
 * long label wraps inside its column exactly as it did when it was stretched to it.
 *
 * **One ink for every small text-only button, declared here** (`SPEC.md` §4; finding B-21, #234).
 * `quiet` is the only weight that departs from the ink the screen sets, so it is the only one that
 * names a colour at rest: `primary` names `text-ground` because it sits on a fill, and `secondary`
 * and `inline` deliberately name none, taking the ink of the surface and the sentence they stand
 * in. That is the rule this file is now the single home of — before #234 `WEIGHT.quiet` declared
 * no colour at all and `Back` overrode it at its own call site, so the only place the tertiary
 * ink was written down was the one exception to it.
 *
 * **Every weight says it is pressable under the pointer, with the one thing it is made of**
 * (`SPEC.md` §7.4; #370, walk moment 8). The desktop walk hovered the outlined escape and got
 * nothing — no change of paint, an arrow for a cursor — so it read as not clickable. The hand
 * is not a weight's to give: Tailwind v4's reset took `cursor: pointer` off every `<button>`,
 * and `theme.css`'s base layer puts it back once, on every enabled button in the tool, so no
 * recipe spells a cursor (the `disabled:cursor-default` each weight used to carry restated the
 * browser's own default, B-1's declaration that draws nothing). The mark *is* the weight's:
 * `primary` steps its fill toward the ground (`bg-accent/85` — a shade of the same accent, the
 * way the renderer's hover is a step along a ramp and never a second colour), `secondary` turns its
 * hairline to ink, `quiet` takes the full ink it rests a step below, and `inline`, which has
 * only its sentence's ink, thickens its line — the move a text field makes when it is reached.
 * Each is `enabled:hover:` rather than `hover:`, so an unavailable control changes nothing under
 * the pointer and the disabled vocabulary stays the only thing it says. `controls.test.ts`
 * holds that each mark draws something the weight does not already wear; `hover.e2e.ts` hovers
 * every button on every screen and reads what changed.
 */
export type ButtonWeight = "primary" | "secondary" | "quiet" | "inline";

/**
 * Exported so `controls.test.ts` can assert the weights agree, rather than re-spelling them and
 * drifting from the thing it is guarding.
 */
export const WEIGHT: Record<ButtonWeight, string> = {
  primary:
    "tap w-fit rounded-sm border border-transparent bg-accent px-6 py-3 font-sans text-base text-ground " +
    "enabled:hover:bg-accent/85 disabled:bg-rule disabled:text-ink-quiet",
  secondary:
    "tap w-fit rounded-sm border border-rule bg-transparent px-6 py-3 font-sans text-base " +
    "enabled:hover:border-ink disabled:border-rule disabled:text-ink-quiet",
  /**
   * A sentence you can press — `Back`, `Remove`, `Cancel`, "Or type a code" (§4's tertiary).
   *
   * **`text-ink-quiet`, and it is the weight that says so** (B-21, #234). The owner's call is one
   * rule for every small text-only button rather than a split by what the button does: the
   * rejected alternative had navigation (`Back`) reading lighter than acting on your own work
   * (`Remove`, `Cancel`), which is two buckets a new button has to be sorted into and one more
   * thing to get wrong. It also agrees with #191's swap, which gives the owner's own content the
   * full ink and the tool's own words the quiet one — and `Back` and `Remove` are equally the
   * tool's words. **5.60:1 on the ground and 5.98:1 on the surface**, both over §3.3's 4.5 for
   * body text; `controls.test.ts` asserts both, because a colour decision that is only argued in
   * prose is one nobody can fail.
   *
   * **The size is what keeps it a control rather than a hint.** #198 gave a hint
   * `text-sm text-ink-quiet` and #227 warned that a grey underlined tertiary is nearly that
   * recipe. It is not: this is `text-base` (16px) with an underline, against 14px with none, so
   * two of the three instruments still differ and the underline — which in paper *is* the control
   * (§7.4) — is the one that says *press me*.
   *
   * **Which is also why the disabled treatment is the underline and not the ink.** `secondary`
   * says unavailable by stepping its text back to `ink-quiet`; that move is not available to a
   * weight already resting there, and leaving `disabled:text-ink-quiet` here would have been a
   * declaration that draws nothing — B-1's defect, re-made. Taking the underline away leaves a
   * grey line of type that no longer offers to be pressed, at no cost in contrast.
   */
  quiet:
    "tap w-fit bg-transparent py-3 font-sans text-base text-ink-quiet underline " +
    "underline-offset-4 enabled:hover:text-ink disabled:no-underline",
  /**
   * A link inside a sentence — "Already have a project file? **Open it.**"
   *
   * **The one weight deliberately without the tap floor**, and the reason it is a named weight
   * rather than a hand-written string: a 44px-tall word in the middle of a line would push the
   * text apart. Naming it is what stops the next person reaching for `className` instead, which
   * is how the floor got dropped from two real buttons that did need it.
   *
   * **It names no ink on purpose, and that is not an exception to B-21's rule** — it is the rule
   * arriving by inheritance. A word in the middle of a sentence has to be the colour of that
   * sentence or it stops being part of it, and its one call site is a `text-ink-quiet` paragraph
   * (`PresetQuestion.tsx`), so `Open it.` already renders at the same quiet ink `quiet` now
   * declares. Declaring it here would be the same pixels today and the wrong instruction
   * tomorrow: dropped into a full-ink sentence, a link that recedes from the words around it is a
   * link nobody sees.
   *
   * **It names no width either, and for the same kind of reason** (B-72, #230). The other three
   * are boxes, and a box has to say how wide it is or its container will. This one is a *word*:
   * its width is the run of type it sits in, it is never a flex item and never a block, and
   * `w-fit` on it would be a width for a thing that has none. If a call site ever needs it to be
   * a box, what it needs is one of the other three.
   */
  inline:
    "bg-transparent p-0 font-sans text-base underline underline-offset-4 " +
    "enabled:hover:decoration-2",
};

/**
 * **On a phone, a screen's actions line up with the column** (#380, then the owner's phone pass
 * of 2026-12-22). B-72's rule stands from `wide` up — a button is as wide as its words — and
 * below it there are two named ways to be wider, so that nobody reaches for `className` to get
 * either:
 *
 * - **`ROW_BELOW_WIDE`, a button alone on its line spans it.** The owner made this ruling once,
 *   for the review list's *See the page* (#380: a box that fits its words under `Menu` and
 *   `Download` read as a stray third button), and then walked the whole builder on a phone and
 *   read every other stacked button the same way: three ways off a question at three widths,
 *   stepping down the column; the replace fork's three choices; the sheet's two downloads.
 * - **`SHARE_BELOW_WIDE`, buttons that share a line split it evenly.** `Back` and `Continue`;
 *   `Menu` and `Download`; *Edit your page* and `Download`. It is `flex-1`, so it asks for a flex
 *   row to stand in, and one that ends up alone on its line spans it, which is the first rule
 *   arriving by itself.
 *
 * **What they are not for** is a helper inside a form — *Add another time*, *to weekdays*, `Add`,
 * `Close`, `Remove`. Those act on the thing beside them rather than on the screen, and they keep
 * fitting their words at every width.
 *
 * Each is a class laid over the weight rather than a second recipe, so `WEIGHT` is still the whole
 * of what a weight is and everything that recognises a button by its weight still does.
 * `controls.test.ts` holds that the two classes are written here only, and names every call site
 * that asks for one.
 */
export const ROW_BELOW_WIDE = "max-wide:w-full";
export const SHARE_BELOW_WIDE = "max-wide:flex-1";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly weight?: ButtonWeight;
  /** Alone on its line on a phone, so it spans the line — see `ROW_BELOW_WIDE`. */
  readonly rowBelowWide?: boolean;
  /** Shares its line on a phone, so it takes an even share of it — see `SHARE_BELOW_WIDE`. */
  readonly shareBelowWide?: boolean;
  /**
   * Forwarded, because focus is a real requirement here rather than a convenience: §7.8's
   * replace confirmation moves focus to its safe action, and §7.7's sheet holds the keyboard.
   */
  readonly ref?: Ref<HTMLButtonElement>;
}

export function Button({
  weight = "secondary",
  type = "button",
  rowBelowWide = false,
  shareBelowWide = false,
  className,
  ...rest
}: ButtonProps): JSX.Element {
  const classes = [
    WEIGHT[weight],
    rowBelowWide ? ROW_BELOW_WIDE : "",
    shareBelowWide ? SHARE_BELOW_WIDE : "",
    className ?? "",
  ];
  return <button type={type} className={classes.filter(Boolean).join(" ")} {...rest} />;
}
