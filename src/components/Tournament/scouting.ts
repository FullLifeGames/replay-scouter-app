import type { InjectionKey } from "vue";

/**
 * Provided by the Scouter page: the statistics there count Games read from replays, which belong to
 * no Tournament, so they speak of Games and leave out the Matches and Tournaments.
 */
export const scoutingKey: InjectionKey<boolean> = Symbol("scouting");

export interface StatsContext {
  /** Word for individual entries in drill-down prompts ("Matches", "Games", or "Teams"). */
  unit: "Matches" | "Games" | "Teams";
  /** Hide win-rate columns and toggles when the dataset has no battle outcomes (e.g. Smogon Dump). */
  hideWinRate?: boolean;
  /** Hide the Tournament Teams KPI row (when the host page shows its own summary). */
  hideTournamentKpis?: boolean;
}

export const statsContextKey: InjectionKey<StatsContext> =
  Symbol("statsContext");
