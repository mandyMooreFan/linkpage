import { Button } from "../../ui/Button.js";
import { LADDER } from "../../ui/ladder.js";
import { TextArea, TextInput, UrlInput } from "../../ui/TextInput.js";
import { Select } from "../../ui/Select.js";
import { HEADING, TYPE } from "../../ui/type.js";
import {
  cloneElement,
  createContext,
  isValidElement,
  useContext,
  useId,
  type JSX,
  type ReactElement,
  type ReactNode,
} from "react";
import { FormProvider, useForm, useFormContext, useFormState } from "react-hook-form";
import { useEffect, useRef } from "react";

/**
 * The shell every question wears. `SPEC.md` §7.2, §7.4, §7.6.
 *
 * **One question per screen**, so there is one heading, one group of controls and one way
 * onward. The shape is the same at every width — §7.6's "the same interaction at two sizes"
 * applies to the questions as much as to the drawer, so nothing here branches on a viewport.
 *
 * **The escape is part of the shell, not part of a question.** §7.2 requires an always-present
 * "not for us" on every step the owner may decline, and putting it here rather than leaving it
 * to each screen is what makes "always-present" checkable: a question that forgets it has to
 * forget a prop, and `flow.test.tsx` walks every step asserting one is there.
 *
 * **The escape is a `secondary`, not a `quiet`** (#189). It is a real branch of the flow — "we
 * don't have set hours" is an answer, and the project it produces is as finished as the one
 * Continue produces — so §4's secondary recipe is what it is owed: the hairline outline, and the
 * radius, padding and type it already shares with `primary`, differing from it only in fill.
 * `quiet` gave it none of those, so a branch read as a footnote and, worse, read as *the same
 * kind of thing* as `Back` one line below it, which is genuinely tertiary. `Back` stays `quiet`
 * for exactly that reason: the two now differ because they differ.
 *
 * The two questions without an escape are the two the page cannot be built without — the
 * business name (§2.3) and the brand colour (§3.1). §4.6 is explicit that these are *collected*
 * rather than defaulted, so declining one would have to invent an answer, and inventing is the
 * thing this flow exists not to do.
 *
 * **A question is also what the review list opens when a row is edited** (§7.4, §7.1: "the list
 * holds everything that already exists"). Editing opening hours a month later *is* the hours
 * question, so the list renders the same component rather than a second form that could drift
 * from it — and the escape it already carries is the removal, since both roads end at a project
 * with no such key. Two things differ between a screen and a row, and both are properties of
 * the shell rather than of any question: the heading is an `<h2>` under the list's own title,
 * and the button says *Save* rather than *Continue*. `QuestionShellProvider` carries them, so
 * no question has to know where it is being rendered.
 */

/** What the surrounding screen makes of a question. See `QuestionShellProvider`. */
export interface QuestionShell {
  /** `1` on a screen of its own, `2` inside a review-list row. */
  readonly level: 1 | 2;
  /** The verb on the submit button when a question does not name its own. */
  readonly submitLabel: string;
}

/**
 * The row of exits on a phone (the owner's phone pass, 2026-12-22; option A of three drawn).
 *
 * From `wide` up the row is #409's: `Back` on the column's left edge, the escape and `Continue`
 * together on its right, each as wide as its words. On a phone that came out as three widths on
 * two ragged lines — three, stepping down the column, when the escape was a long one — and the
 * owner read it as untidy. So below `wide` **the escape spans the column on the first line, and
 * `Back` and `Continue` split the line under it evenly**, `Continue` still last and still under
 * the thumb. A screen with no escape is one line of two halves; a review-list row, which has no
 * `Back`, is the escape and then `Save`, each the column's width. The widths are `Button`'s two
 * named classes (`ROW_BELOW_WIDE`, `SHARE_BELOW_WIDE`); what is written here is the order and
 * the air between the two lines.
 *
 * **24px between the lines, where the wrapping row has 12** (`gap-y-6`). The escape is a
 * different kind of choice from the pair under it, so it stands further from them than they do
 * from each other. It is also what the sweep needed: at 12px, on the address question at 390 by
 * 844, the ZIP box showed 10px above the escape — a sliver nobody can press without pressing the
 * escape, and axe's `target-size` said so. At 24 the escape covers that box whole. That is one
 * frame at one height; a row held at the foot of the screen (#383) will show a sliver of some
 * field at some other height, as it did before this change, and `SPEC.md` §7.4 says so.
 *
 * **The escape is drawn first but is second in the document**, because the document's order is
 * the desktop row's and the Tab key follows that. `order-first` moves the box and not the stop,
 * so `reading-flow: flex-visual` is on the row beside it: where the browser has it, Tab and a
 * screen reader meet the three in the order they are drawn. Where it does not, they meet `Back`,
 * the escape, then `Continue` — every one still reachable, one step out of the drawn order —
 * and `SPEC.md` §7.12 says so rather than leaving it to be found.
 */
const EXITS_BELOW_WIDE = "max-wide:gap-y-6 max-wide:[reading-flow:flex-visual]";
const ESCAPE_FIRST_BELOW_WIDE = "max-wide:order-first";

/**
 * The row of exits' hold on the foot of the viewport (§7.4; #383, spec-pass finding 10).
 *
 * The hours screen is seven day rows and a note, and its exits landed a screenful below the
 * fold at both widths: nothing an owner saw on arrival said the step could be skipped, or where
 * to go on. `sticky bottom-4` holds the row 16px off the foot of the viewport for as long as
 * the form runs on below it, and lets it go back to its own place — its rung under the last
 * control — once the form's end scrolls up to meet it; on a screen that fits, sticky never
 * engages and nothing moves. What scrolls under the row is masked rather than seen through the
 * gaps between buttons: the row is the ground's colour itself, the band is 16px more of it
 * under the row, down to the foot of the viewport, and the fade is 16px of it fading out above,
 * so a day row passing under the exits dims into them rather than being cut at a hard edge.
 * The band and the fade are out of flow, so the row's own box — and every rung measured from
 * it — is unchanged, and a run of the ritual is byte-identical. The document's
 * `scroll-padding-bottom` (`theme.css`) is the height of the row and its band at one line, so
 * a control the keyboard scrolls into view lands above the row, not under it.
 *
 * **Nothing painted lies behind the buttons except the row's own background** (#422). The
 * ground was first drawn by `::before`, over the row and the band together, and axe will not
 * judge the contrast of text whose ancestor paints a positioned pseudo-element that large: the
 * sweep came back *undecided* on `Back` and `Continue` on every question at both sizes. Nothing
 * was wrong on screen (16.02:1 and 9.29:1), but a contrast defect arriving later on any of
 * those screens would have gone unseen. The ticket's guess — the same plate as a real element —
 * was tried and measured, and axe refused it as well: a painted box at a negative `z-index`
 * behind the text reads to it as something *overlapping* the text. What it reads without
 * complaint is the plainest thing there is, a background on the text's own ancestor; so the
 * row carries the colour, and the two pieces that are still elements cover no text of the
 * row's. They are empty and `aria-hidden`, and take no press the pseudo-elements did not: the
 * band still answers for the 16px under the row, the fade still lets a press through.
 */
const STICKY_EXITS = "sticky bottom-4 bg-ground";
const EXITS_BAND = "absolute inset-x-0 top-full h-4 bg-ground";
const EXITS_FADE =
  "pointer-events-none absolute inset-x-0 bottom-full h-4 bg-linear-to-t from-ground to-transparent";

/** The flow: a question is the screen, and answering it moves on. */
const FLOW_SHELL: QuestionShell = { level: 1, submitLabel: "Continue" };

const ShellContext = createContext<QuestionShell>(FLOW_SHELL);

export function QuestionShellProvider({
  shell,
  children,
}: {
  readonly shell: QuestionShell;
  readonly children: ReactNode;
}): JSX.Element {
  return <ShellContext.Provider value={shell}>{children}</ShellContext.Provider>;
}

export interface Escape {
  /** Written as the owner's own sentence about their business, never as "skip". */
  readonly label: string;
  readonly onEscape: () => void;
}

export interface QuestionProps {
  readonly title: string;
  /**
   * §7.3's orientation (#141): one quiet line above the title, so the screen's first words are
   * orientation and its first act is still the question. Step one carries it; nothing else
   * does — a preamble on every screen would be chrome, and the bar already says where you are.
   */
  readonly preamble?: string;
  /** One quiet line under the title, where the question genuinely needs one. */
  readonly hint?: ReactNode;
  readonly children?: ReactNode;
  /** Absent on the two required questions, and only there. */
  readonly escape?: Escape;
  /** Absent on step one, which is answered by choosing rather than by continuing. */
  readonly onSubmit?: () => void;
  /** Overrides the shell's verb, for a question whose button is about something else. */
  readonly submitLabel?: string;
  /**
   * §7.9 decision 1 (#368): the sentence `Continue` answers with while the screen has no answer
   * yet — `undefined` once it has one. **It never greys the button.** Pressed with this set, the
   * shell says it under the controls, in decision 3's slot, and holds; it clears the moment the
   * screen hands `undefined` instead.
   *
   * Paired with the escape, this is the mechanism behind "a ticked-but-empty section is not a
   * state that exists" at the surface: there is a way past every screen without answering it,
   * and it is never the button that writes. It used to be `submitDisabled`, and the button went
   * grey — which said something was wrong and nothing about what, and took the button out of the
   * tab order with it (#359, moment 4; CL-1).
   *
   * A screen whose whole answer is one field says this under that field instead, through the
   * field's own `validate` (the name, the tagline, a link's address): the sentence then carries
   * `aria-invalid` on the box it is about. A screen whose answer is spread over several controls
   * hands it here, once, for all of them.
   */
  readonly unanswered?: string;
  /** Shown while the flow is past its first screen. */
  readonly onBack?: () => void;
  /** Below the controls: §7.8's quiet line, and §7.9's message when there is one. */
  readonly footer?: ReactNode;
}

export function Question({
  title,
  preamble,
  hint,
  children,
  escape,
  onSubmit,
  submitLabel,
  unanswered,
  onBack,
  footer,
}: QuestionProps): JSX.Element {
  const shell = useContext(ShellContext);

  /**
   * §7.9 decision 2 (#142): judgement speaks on `Continue` and not before, then re-checks
   * live. react-hook-form is the error store every question shares — `useJudged` below is how
   * a field opts in — and the judging itself runs synchronously at submit, because a valid
   * answer must advance in the same tick it always did. A field without a judge — the phone
   * is the one that has none, on purpose — is never judged on screen, and its notice stays the
   * review list's mark (decision 5). A submit with something unusable shows its sentences and
   * stays; a submit with no answer at all shows `unanswered` and stays (decision 1, #368). The
   * button itself is never disabled.
   */
  const form = useForm();
  const judges = useRef(new Map<string, () => string | true>());

  // The presence sentence lives in the same store as the judges' sentences, under a name no
  // field can take, so it clears and re-checks by the one mechanism (`useJudged`'s, below).
  const state = useFormState({ control: form.control });
  const presence = form.getFieldState(PRESENCE, state).error?.message;
  const latestUnanswered = useRef(unanswered);
  latestUnanswered.current = unanswered;
  useEffect(() => {
    if (presence === undefined) return;
    if (unanswered === undefined) form.clearErrors(PRESENCE);
    else if (unanswered !== presence) {
      form.setError(PRESENCE, { type: "unanswered", message: unanswered });
    }
    // Quick to stop: re-checked on every change to whether there is an answer.
  }, [unanswered]);

  return (
    <FormProvider {...form}>
      <JudgeContext.Provider value={judges.current}>
        {/*
         * A flex column on wide, so a footer can take the column's slack and sit at the foot
         * (#371, walk moment 2). Only the preset screen has one (§7.8); every other screen has
         * the same boxes in the same places, flex or not.
         */}
        <section className="font-serif wide:flex wide:flex-1 wide:flex-col">
          {/*
           * A form, so Enter submits — the owner typing a business name should not have to
           * find a button. `noValidate` because the browser's own bubbles are the modal §7.9
           * rules out.
           */}
          <form
            className="flex flex-col gap-4"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              let held = false;
              if (latestUnanswered.current === undefined) form.clearErrors(PRESENCE);
              else {
                form.setError(PRESENCE, { type: "unanswered", message: latestUnanswered.current });
                held = true;
              }
              for (const [name, judge] of judges.current) {
                const verdict = judge();
                if (verdict === true) form.clearErrors(name);
                else {
                  form.setError(name, { type: "unusable", message: verdict });
                  held = true;
                }
              }
              if (!held) onSubmit?.();
            }}
          >
            {preamble !== undefined && (
              <p className={`-mb-2 font-sans ${TYPE.quietLine.className}`} data-question-preamble>
                {preamble}
              </p>
            )}
            {shell.level === 1 ? (
              <h1 className={HEADING.page.className}>{title}</h1>
            ) : (
              <h2 className={HEADING.screen.className}>{title}</h2>
            )}
            {/*
             * **The same size as the preamble above the title** (B-30, design change 11). This was
             * `text-base`, which made one role — the component's own doc comment calls both of them
             * "one quiet line" — two sizes in one file, and made a hint the same size as the `Field`
             * label directly under it, separated from it by weight alone. `text-ink-quiet` was
             * always the instrument doing the de-emphasis, which is the order §2 asks for.
             */}
            {hint !== undefined && (
              <p className={`-mt-2 font-sans ${TYPE.quietLine.className}`} data-question-hint>
                {hint}
              </p>
            )}

            {/*
             * §1's ladder, and the widening the heading block never had. The two negative
             * margins above are correct grouping — they pull the preamble and the hint to 8px
             * of their title — but nothing then said the *group had ended*, so hint → first
             * field was the same 16px as field → field and the whole screen read as one stack.
             */}
            <div
              className={`${LADDER.outOfHeading.className} flex flex-col ${LADDER.betweenFields.className} font-sans`}
            >
              {children}
              {/*
               * Decision 1's sentence for a screen whose answer is spread over its controls: the
               * same slot, role and hook as `Field`'s message, so a test, the walk and a screen
               * reader meet one kind of sentence — and, like `Field`'s, no layout is reserved
               * for it when there is nothing to say.
               */}
              {presence !== undefined && (
                <p className={TYPE.notice.className} data-message data-unanswered role="alert">
                  {presence}
                </p>
              )}
            </div>

            {/*
             * The ways off a screen, in one row (§7.4; #370, walk moment 7). The desktop walk
             * saw `Continue`, the escape and `Back` as three shapes scattered down the column —
             * a fill, an outline, then a sentence a whole section further down (B-8 had given
             * `Back` the inter-section rung as "the most separate thing on the screen"). They
             * are one set of choices, so they stand together, on one baseline, wrapping onto a
             * second line when a long escape needs it rather than pushing the column wider.
             * `Back` comes inside the form to do it; it is still `type="button"`, so the form
             * never sees it. The row takes the rung `Continue` used to take on its own, and a
             * screen with no way off it draws no row.
             *
             * **Spread across the column, `Back` first** (#409, the owner's word after the tag).
             * #370 had left the three bunched at the left in the keyboard's old order — fill,
             * outline, sentence — and the owner read them on a laptop as still not right. So:
             * `Back` stands on the column's left edge and takes the slack (`mr-auto`), the
             * escape and `Continue` stand together on the right edge with `Continue` last, and
             * the DOM is that order too, so Tab crosses the row the way the eye does — `Back`,
             * the escape, `Continue`. §7.12's stop *count* does not move; only the order inside
             * this row. `Enter` in a field still submits, because `Continue` is still the one
             * submit. And `Back` is the escape's box now — outlined, not an underlined sentence
             * — so the fill still marks the one primary thing on the screen and the row is what
             * tells the two outlines apart. `layout.e2e.ts` measures the edges, the heights and
             * the order.
             *
             * **And on a screen of its own, the row stays in view when the screen is taller
             * than the viewport** — `STICKY_EXITS` above (#383, spec-pass finding 10). Not in
             * a review-list row: there the form is one row among others with the list's own
             * footer under them, and a `Save` held at the foot of the viewport reads as the
             * list's rather than the row's, so it stays at the row's end, where the row it
             * closes is.
             *
             * **Below `wide` the same three are drawn as two lines that fill the column** — the
             * escape, then `Back` and `Continue` in equal halves. `EXITS_BELOW_WIDE` above.
             */}
            {(onSubmit !== undefined || escape !== undefined || onBack !== undefined) && (
              <div
                className={[
                  "mt-6 flex flex-wrap items-center justify-end gap-x-4 gap-y-3",
                  EXITS_BELOW_WIDE,
                  shell.level === 1 ? STICKY_EXITS : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                data-question-exits
              >
                {shell.level === 1 && <span aria-hidden className={EXITS_BAND} data-exits-band />}

                {onBack !== undefined && (
                  // `wide:mr-auto` is the whole of what this call site hands the button: from
                  // `wide` up the row is `justify-end`, and the one thing that stands apart from
                  // the pack is the way *back*. No ink — a button never spells its own colour
                  // (B-21) — and no width (B-72); on a phone it shares its line with `Continue`.
                  <Button
                    weight="secondary"
                    shareBelowWide
                    className="wide:mr-auto"
                    onClick={onBack}
                  >
                    Back
                  </Button>
                )}

                {escape !== undefined && (
                  <Button
                    weight="secondary"
                    rowBelowWide
                    className={ESCAPE_FIRST_BELOW_WIDE}
                    data-escape
                    onClick={escape.onEscape}
                  >
                    {escape.label}
                  </Button>
                )}

                {onSubmit !== undefined && (
                  <Button type="submit" weight="primary" shareBelowWide>
                    {submitLabel ?? shell.submitLabel}
                  </Button>
                )}

                {shell.level === 1 && <span aria-hidden className={EXITS_FADE} data-exits-fade />}
              </div>
            )}
          </form>

          {footer !== undefined && (
            // The outer box takes the slack (`mt-auto` on wide); the inner keeps the rung above
            // the rule, so a tall question still gets its 32px before the footer.
            <div className="wide:mt-auto" data-question-footer>
              <div className="mt-8 border-t border-rule pt-4 font-sans">{footer}</div>
            </div>
          )}
        </section>
      </JudgeContext.Provider>
    </FormProvider>
  );
}

/**
 * The submit-time judges, one per field that opts in. A plain map rather than react-hook-form's
 * own registration because the judging must be synchronous — a valid answer advances in the
 * same tick it always did, and only an unusable one holds the screen to say its sentence.
 */
const JudgeContext = createContext<Map<string, () => string | true> | null>(null);

/** The store's name for decision 1's sentence. Not a field, so no field can collide with it. */
const PRESENCE = "__unanswered";

/**
 * Opt a field into §7.9's judgement (#142): silent until `Continue`, then the sentence under
 * the field, then re-checked on every change so it disappears the moment the value becomes
 * usable. Late to speak, quick to stop. Returns the sentence to show, or nothing.
 *
 * react-hook-form's form state is the store — `Question` provides it — so the sentence, its
 * timing and its clearing behave identically for every judged field in the builder.
 */
export function useJudged(
  name: string,
  value: string,
  validate: (value: string) => string | true,
): string | undefined {
  const form = useFormContext();
  const judges = useContext(JudgeContext);
  const latest = useRef({ value, validate });
  latest.current = { value, validate };

  useEffect(() => {
    judges?.set(name, () => latest.current.validate(latest.current.value));
    return () => {
      judges?.delete(name);
      // A field that leaves the screen takes its sentence with it: a submit must never be
      // held by a judgement nothing renders (a day switched to Closed, for instance).
      form.clearErrors(name);
    };
  }, [name, judges, form]);

  const state = useFormState();
  const error = form.getFieldState(name, state).error;

  // Quick to stop: once spoken, re-judge on every change until the sentence clears.
  useEffect(() => {
    if (error === undefined) return;
    const verdict = latest.current.validate(value);
    if (verdict === true) form.clearErrors(name);
    else if (verdict !== error.message) {
      form.setError(name, { type: "unusable", message: verdict });
    }
    // The judgement depends only on the value; everything else is read through refs.
  }, [value]);

  return error?.message;
}

/**
 * The elements a `<label>` can actually be *for*.
 *
 * `htmlFor` pointing at anything else associates the label with nothing, which is worse than the
 * imprecise name it would have replaced — so `Field` checks rather than assumes. The check exists
 * because the obvious version of it does not work: the *Something else* row **is** a single valid
 * element, a `<span>` wrapping two controls, so "did I get one element?" cheerfully answers yes
 * and produces a label attached to a span.
 *
 * A component is excluded by default for the same reason: what it renders is its own business and
 * may not be labelable at all. **The two exceptions are ours**, and they have to be named here or
 * the check quietly stops working. `TextInput` and `TextArea` each render exactly one labelable
 * host element and forward every attribute they are handed, so they are associable in the way an
 * `<input>` is — but they are functions, not strings, so the host-element test says no. It said no
 * to *every text field in the builder* between #183, which replaced the raw inputs with them, and
 * #187, which noticed: each one fell through to the wrapping-label branch below, where the hint
 * rejoins the accessible name — which is bug #91, restored by a refactor that changed no markup.
 * `TextField.test.tsx` now mounts the real component rather than a bare `<input>`, so the next
 * control that grows a wrapper fails a test instead of losing its description in silence.
 *
 * **`UrlInput` is the next control that grew one** (#197), and it is why this register is worth
 * more than the three lines it costs. It renders a `<span>` holding the `https://` prefix and the
 * box, which is exactly the shape the check below refuses to guess about — one element, two
 * children, and only one of them labelable. Named here, it is associated as precisely as an
 * `<input>`; unnamed, every web-address field in the builder would have gone back to the
 * wrapping branch and taken its hint into its name with it, for the second time.
 *
 * Note what it did *not* need: `htmlFor`. That seam is for a row holding more than one
 * **control**, and a prefix is not a control — it is text on the line. The half of it #187 built
 * for this ticket, a description that still reaches a control inside a wrapper, is the half that
 * mattered, and `UrlInput` gets it here.
 */
const LABELABLE = new Set(["button", "input", "meter", "output", "progress", "select", "textarea"]);
const LABELABLE_CONTROLS = new Set<unknown>([TextInput, TextArea, UrlInput, Select]);

type Associable = ReactElement<{
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
}>;

function labelableControl(children: ReactNode): Associable | undefined {
  if (!isValidElement(children)) return undefined;
  const labelable =
    typeof children.type === "string"
      ? LABELABLE.has(children.type)
      : LABELABLE_CONTROLS.has(children.type);
  return labelable ? (children as Associable) : undefined;
}

/**
 * A labelled control. The label is always visible — a placeholder is not a label.
 *
 * **A real `<label>` pointed at one control, always.** Two bugs came out of not doing that, and
 * they were the same bug twice: a `<label>` names the control inside it from *everything* inside
 * it, so anything else in there joins the name. A hint did (#91), and so did the Add button in the
 * *Something else* row, whose input announced as `"Something elseAdd"` (#98).
 *
 * So `Field` stopped wrapping and started pointing. It generates an id, clones it onto the control
 * and uses `htmlFor`, which fixes both by construction: the only thing that can join a name now is
 * the label's own text. A composite — more than one control in a row — names which one it means by
 * passing `htmlFor` itself.
 *
 * **`htmlFor` rather than `aria-labelledby`, and the difference is a real one I got wrong first.**
 * #91 used `aria-labelledby` because it needs no id on the control. It names correctly and reads
 * correctly, and it silently costs the click target: clicking the words *Corner softness* stopped
 * focusing the slider, because only a real label association does that. An id is cheap; that is not.
 *
 * A hint sits outside the label and is attached with `aria-describedby` — the attribute that means
 * *supplementary*, which is what a hint is.
 *
 * **And it sits below the control**, so a field reads *name → box → explanation* rather than
 * explanation first (#187). Nothing about the association moves with it: `aria-describedby` names
 * the hint wherever it is on screen, which is exactly why the order is free to be the right one.
 *
 * **The gaps are `ladder.ts`'s, not this file's.** They were zero — label→control and hint→control
 * both — with only the input's own padding holding them apart, which is where the owner's first
 * complaint started and where the focus ring found room to strike a hint out (B-57).
 *
 * **The message slot is §7.9's, and it is written here once rather than fourteen times.**
 *
 * - **Below the control**, because that is where the eye already is.
 * - **The hint stays.** A hint is frequently *the fix*, and deleting it at the moment of complaint
 *   is the worst possible timing — so the message **joins** the hint in `aria-describedby` rather
 *   than replacing it. The attribute takes a list, which is the whole reason this works.
 * - **No layout is reserved when it is absent**, so a screen with nothing wrong is byte-for-byte
 *   the calm screen it was designed as.
 * - **The control is marked `aria-invalid` while the message stands, and the message is the
 *   `role="alert"` §7.9 already owns** (CL-1). The walk found the colour field announcing nothing
 *   at all: no `aria-invalid`, and the sentence — when it appeared — arriving politely enough
 *   that a person who had just pressed `Continue` was not told. `role="alert"` is the same
 *   mechanism `RefusalNotice` uses for §7.9's other half, so the two failures the section covers
 *   now speak the same way rather than through two live regions with different manners. **It is
 *   the existing slot's role, not a second region**: an off-screen announcer beside a visible
 *   sentence is the duplicate CL-1 forbids, and it would read twice to anyone listening.
 *
 * Nothing passes `message` yet: the per-field rules that produce one are #109 and #112 to #114.
 * It lands here because §7.4 settles the component layer in one pass, and writing it later would
 * mean editing every field again.
 */
export function Field({
  label,
  hint,
  message,
  htmlFor,
  children,
}: {
  readonly label: ReactNode;
  readonly hint?: ReactNode;
  /**
   * §7.9's one line, when there is something the tool cannot use.
   *
   * Consequence first, then the fix — and *invalid*, *format* and *valid* are banned, because
   * they name our diagnosis rather than the owner's situation.
   */
  readonly message?: ReactNode;
  /**
   * The id of the control this labels, for a field holding more than one.
   *
   * Only composites need it. The *Something else* row is an input and an Add button, and `Field`
   * must not guess which of the two the label belongs to — so that caller says.
   */
  readonly htmlFor?: string;
  readonly children: ReactNode;
}): JSX.Element {
  const generatedId = useId();
  const hintId = useId();
  const messageId = useId();

  const control = labelableControl(children);

  // Both, in that order, and only the ones that exist. `aria-describedby` takes a list, which is
  // what lets a hint and a message coexist rather than one replacing the other.
  const describedBy =
    [hint === undefined ? undefined : hintId, message === undefined ? undefined : messageId]
      .filter((id) => id !== undefined)
      .join(" ") || undefined;

  // A caller's own id wins over ours: it may already be referenced by something else.
  const target = htmlFor ?? control?.props.id ?? (control === undefined ? undefined : generatedId);

  // Nothing to point at — several controls and no `htmlFor`. Wrapping is the only association
  // left, and it is what this component did before; the name is imprecise but present, which
  // beats a label attached to nothing. No caller is in this state.
  const labelText = <span className="block text-base font-medium">{label}</span>;
  // The offsets are the container's, not each span's: the same string used to render 4px here and
  // 12px inside a gapped copy of it, which is one hint at three distances (B-11).
  const hintText =
    hint === undefined ? null : (
      <span className={`block ${TYPE.quietLine.className}`} id={hintId} data-hint>
        {hint}
      </span>
    );
  // Live, so it is announced when it appears rather than only when the control is next reached —
  // and `alert` rather than `status`, because it answers a press the owner has just made and a
  // polite region can wait behind whatever else is speaking (CL-1).
  const messageText =
    message === undefined ? null : (
      <span className={`block ${TYPE.notice.className}`} id={messageId} data-message role="alert">
        {message}
      </span>
    );

  const stack = `flex flex-col ${LADDER.withinField.className}`;

  if (target === undefined) {
    return (
      <label className={stack} data-field>
        {labelText}
        {children}
        {hintText}
        {messageText}
      </label>
    );
  }

  return (
    <div className={stack} data-field>
      <label className="block text-base font-medium" htmlFor={target}>
        {label}
      </label>
      {control === undefined
        ? children
        : cloneElement(control, {
            // A caller naming its own `htmlFor` has already put that id on the control; the
            // description still has to be attached, or a hint on a composite reaches nobody.
            ...(htmlFor === undefined ? { id: target } : {}),
            ...(describedBy === undefined ? {} : { "aria-describedby": describedBy }),
            // Only while a sentence stands. `aria-invalid` is a claim about *this value*, so it
            // arrives and leaves with the message rather than being written once and left on.
            ...(message === undefined ? {} : { "aria-invalid": true }),
          })}
      {hintText}
      {messageText}
    </div>
  );
}
