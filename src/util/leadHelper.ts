import type { Pokemon, Replay, Team } from "@/api";

/** Who led this Game for the Team; undefined when the replay comes without its details. */
const leadsOf = (replay: Replay) =>
  replay.details?.sides?.find(
    (side) => side.side === replay.playerInfo?.playerValue,
  )?.leads;

const withLeads = (pokemon: Pokemon[], leads: string[]): Pokemon[] => {
  const led = new Set<Pokemon>();
  for (const lead of leads) {
    const left = pokemon.filter((mon) => !led.has(mon));
    const mon =
      left.find((mon) => mon.name === lead) ??
      left.find((mon) => mon.formName === lead);
    if (mon) {
      led.add(mon);
    }
  }
  return pokemon.map((mon) => ({ ...mon, lead: led.has(mon) }));
};

/**
 * The Team once for each lead it had, with the Games of that lead. After a Team Preview the lead changes
 * from Game to Game, and the Team marks everyone who led at least once: counted over all of its Games,
 * each of them would have led every time.
 */
export const splitByLeads = (team: Team): Team[] => {
  const split = new Map<string, Team>();
  for (const replay of team.replays ?? []) {
    const leads = leadsOf(replay);
    const key = JSON.stringify(leads?.toSorted() ?? null);
    const known = split.get(key);
    if (known) {
      known.replays!.push(replay);
    } else {
      split.set(key, {
        ...team,
        pokemon: leads ? withLeads(team.pokemon ?? [], leads) : team.pokemon,
        replays: [replay],
      });
    }
  }
  return split.size > 0 ? [...split.values()] : [team];
};

/** "Lead" for the Team's Pokémon at this index, or in how many Games when another one led some of them. */
export const leadLabel = (team: Team, index: number) => {
  const games = team.replays?.length ?? 0;
  let led = 0;
  for (const part of splitByLeads(team)) {
    if (part.pokemon?.[index]?.lead) {
      led += part.replays?.length ?? 0;
    }
  }
  return led > 0 && led < games ? `Lead in ${led} of ${games} Games` : "Lead";
};
