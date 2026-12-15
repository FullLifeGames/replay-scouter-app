import type { Condition } from "@/tournament/filter";

/** Ctrl+click, or ⌘+click on a Mac, leaves out what was clicked instead of showing only it. */
export const leavesOut = (event?: MouseEvent) =>
  Boolean(event && (event.ctrlKey || event.metaKey));

export const leaveOutKey =
  typeof navigator !== "undefined" &&
  /Mac/.test(navigator.userAgent) &&
  !/iPhone|iPad|iPod/.test(navigator.userAgent)
    ? "⌘"
    : "Ctrl";

/** The hint next to everything a click filters on and Ctrl+click leaves out. */
export const leaveOutHint = `${leaveOutKey}+click leaves out`;

/**
 * What a Ctrl+click asks for instead of the Conditions: the one Condition left out. Several
 * Conditions, or ones about the other side, have no opposite among the filters ("not this pair"),
 * so they stay as they are.
 */
export const leftOut = (
  conditions: Condition[],
  against?: Condition[],
): Condition[] | null =>
  conditions.length === 1 && (against?.length ?? 0) === 0
    ? [{ ...conditions[0], exclude: true }]
    : null;

/** "with" or, when every Condition leaves something out, "without": for "Showing Games with …". */
export const withOrWithout = (conditions: Condition[]) =>
  conditions.length > 0 && conditions.every((condition) => condition.exclude)
    ? "without"
    : "with";
