import { mendUrl, type Link } from "@linkpage/renderer";
import { useState, type JSX } from "react";
import { Field } from "../flow/questions/Question.js";
import type { Draft } from "../project/index.js";
import { moved, setLinks, withoutAt } from "./edits.js";
import { TextInput } from "../ui/TextInput.js";
import { UrlField } from "../ui/TextField.js";
import { Button } from "../ui/Button.js";
import { LADDER } from "../ui/ladder.js";
import { ROW_LIST, ROW_STACK_PADDING } from "../ui/row.js";
import { TYPE } from "../ui/type.js";

/**
 * The link buttons row: arrows, and a marked top slot. `SPEC.md` §7.5, §2.3, §7.6.
 *
 * > **Each button carries an up and a down arrow. No drag-and-drop, in v1 or planned.**
 *
 * Drag beats arrows when moving item 12 to position 3, and this list never reaches twelve; with
 * four buttons, "up, pressed twice" *is* direct manipulation. What drag would cost is exactly
 * what this editor cannot afford: a finger dragging inside a scrolling column, the browser
 * guessing between "move this" and "scroll the page", guessing wrong, and the owner concluding
 * the tool is broken. Two buttons per row are also the keyboard path, which a drag
 * implementation would have had to build anyway — two mechanisms where one does.
 *
 * > **The first button is marked as the one most people will tap.**
 *
 * §2.3 dropped the "featured" flag as *redundant* rather than as bloat — the owner already
 * controls list order, so **position is the emphasis mechanism**, and a second way to signal
 * importance would invite a page where everything is featured. But a mechanism nobody is told
 * about is not one the owner can use: the mark is what turns "the first button gets the
 * emphasis" from something the renderer quietly does into something they are choosing. It says
 * what is already true of the page rather than adding anything to it, which is why nothing in
 * `project.json` corresponds to it.
 *
 * **The rows are held here and written through as they change.** The page beside the list is
 * the feedback, and feedback after a Save button is not feedback — pressing *up* and watching
 * the page reorder is most of what makes arrows feel like direct manipulation at this length.
 * A row being typed into is local, because `setLinks` keeps the flow's rule (**a button exists
 * only once it has a URL**, §7.3) and a URL cleared for retyping would otherwise take the row
 * with it. The page shows the button leave and come back, which is that rule, visible.
 */

/**
 * A reorder arrow: one glyph, pressed a lot, on both ends of every row.
 *
 * **`tap-square` rather than `tap min-w-11`** (B-22). `tap` is a `min-height`, and this is the one
 * control in the tool whose *content* is narrower than §7.6's floor — a single arrow — so the
 * width had been written out by hand as `min-w-11`, which is 2.75rem restated beside the utility
 * that exists to hold that number once. The companion utility holds both axes at the one value.
 *
 * **`text-lg` is deliberate and stays**, and since #227 it is the *only* 18px left in the builder:
 * that ticket brought the ruled line's value down to the body step, so the arrows no longer share
 * the step with anything. `ui/type.ts` keeps the reason — a glyph sized to be pressable is not a
 * level of type hierarchy — and `controls.test.ts` holds the exception to **this constant** rather
 * than to a count of two, which is what let the recipe be written once without going red.
 *
 * Written once because it is written twice on the screen, and the pair must not drift.
 */
export const REORDER_CLASS =
  "tap-square rounded-sm border border-rule bg-transparent text-lg enabled:hover:border-ink " +
  "disabled:border-rule disabled:text-ink-quiet";

export interface LinkButtonsProps {
  readonly draft: Draft;
  readonly onChange: (draft: Draft) => void;
  /** Ticks the flow over for a new button — §7.1's re-entry, not a blank row here. */
  readonly onAddAnother: () => void;
  /** The escape, as on every other row: the section goes rather than emptying. */
  readonly onRemoveAll: () => void;
}

export function LinkButtons({
  draft,
  onChange,
  onAddAnother,
  onRemoveAll,
}: LinkButtonsProps): JSX.Element {
  /** Seeded once: the editor is mounted by opening the row, so it opens on what is stored. */
  const [rows, setRows] = useState<readonly Link[]>(draft.links);

  function commit(next: readonly Link[]): void {
    setRows(next);
    onChange(setLinks(draft, next));
  }

  const edit = (at: number, patch: Partial<Link>): void =>
    commit(rows.map((link, index) => (index === at ? { ...link, ...patch } : link)));

  return (
    // No `items-start`: it was here to stop *Add another button* and the escape below it
    // stretching, and cost the row list a `w-full` to put the default back. The weights say
    // `w-fit` now (B-72, #230), and a paragraph is the same paragraph either way — it wraps at
    // the column's width whether the box around it is that wide or only as wide as the words.
    <div className="flex flex-col gap-4">
      <p className={TYPE.quietLine.className}>
        People read from the top. The first button is the one most of them will tap.
      </p>

      {/*
       * The list's own row spec (B-43): the separation and the padding are the review list's,
       * written once in `ui/row.ts`. These rows held four fields at `py-3` under a per-row
       * `border-b`, a third spelling of the same idea.
       */}
      <ol className={`w-full ${ROW_LIST}`}>
        {rows.map((link, index) => (
          // Positional keys: a button's identity on this screen *is* where it is in the order,
          // which is the same thing the arrows change and the page reads.
          <li
            key={index}
            // Two fields inside one row, so they are a rung apart rather than sharing the gap a
            // label keeps from its own control — and the row's own padding takes the *section*
            // rung, because a boundary no wider than the gap inside it stops reading as one.
            className={`flex flex-col ${LADDER.betweenFields.className} ${ROW_STACK_PADDING.className}`}
            data-button-row
          >
            {index === 0 && (
              // A quiet line, not a notice. It wore the notice colour, which `type.ts` keeps
              // for the tool saying something will not work (§7.9) — so the one row with
              // nothing wrong in it was the one set in the colour of a refusal, and it shared
              // `data-mark` with the review row's refusal mark. Position is the emphasis
              // (§2.3); the words only say so, and a line that says so is a quiet line.
              <p className={`m-0 ${TYPE.quietLine.className}`} data-top-slot>
                Most people will tap this one
              </p>
            )}

            <Field label="What it says">
              <TextInput
                type="text"
                value={link.label}
                onChange={(event) => edit(index, { label: event.target.value })}
              />
            </Field>

            <UrlField
              label="Where it goes"
              value={link.url}
              onValueChange={(url) => edit(index, { url })}
              // §7.9 decision 4 (#142): the mend is shown here on leaving the box — this editor
              // has no Continue, and leaving the box is what "done answering" is on it.
              // Mid-typing stays untouched: mending under the owner's fingers is the told-off
              // feeling #142 exists to remove. What is left for it to mend since #197 is the
              // trim: the scheme is on the line from the first keystroke, so the correction the
              // owner used to watch happen is now shown to them in advance instead.
              onCommit={(url) => edit(index, { url: mendUrl(url) })}
            />

            <div className="flex items-center gap-2">
              {/*
               * The disabled arrows say *unavailable* in the vocabulary every other disabled
               * control in the tool uses — `disabled:text-ink-quiet disabled:border-rule`, the
               * pair `Button`'s weights spend (item 1.8, finding B-25). They used to say it in
               * `text-rule`, which at 1.31:1 on the ground is not a state but a disappearance:
               * the top row's *up* and the bottom row's *down* are disabled every time this
               * editor opens, so what the owner saw was two arrows where there should be four.
               */}
              <button
                type="button"
                className={REORDER_CLASS}
                disabled={index === 0}
                aria-label={`Move ${link.label} up`}
                onClick={() => commit(moved(rows, index, index - 1))}
              >
                <span aria-hidden="true">↑</span>
              </button>
              <button
                type="button"
                className={REORDER_CLASS}
                disabled={index === rows.length - 1}
                aria-label={`Move ${link.label} down`}
                onClick={() => commit(moved(rows, index, index + 1))}
              >
                <span aria-hidden="true">↓</span>
              </button>
              <Button
                weight="quiet"
                aria-label={`Remove ${link.label}`}
                onClick={() => commit(withoutAt(rows, index))}
              >
                Remove
              </Button>
            </div>
          </li>
        ))}
      </ol>

      {/*
       * A new button is territory the owner has not covered, so it goes back through the flow
       * (§7.1): the pick-list and then "where does it go?", the same two screens as day one. A
       * blank row here would be the blank field the flow exists so that nobody faces one.
       */}
      <Button onClick={onAddAnother}>Add another button</Button>

      {/*
       * The same escape the flow's link step offers, so it wears the same weight (#189): a real
       * branch, `secondary`, marked with the hook that says so.
       */}
      <Button weight="secondary" rowBelowWide data-escape onClick={onRemoveAll}>
        No buttons for now
      </Button>
    </div>
  );
}
