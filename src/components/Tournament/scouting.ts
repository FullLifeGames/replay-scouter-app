import type { InjectionKey } from "vue";

/**
 * Provided by the Scouter page: the statistics there count Games read from replays, which belong to
 * no Tournament, so they speak of Games and leave out the Matches and Tournaments.
 */
export const scoutingKey: InjectionKey<boolean> = Symbol("scouting");
