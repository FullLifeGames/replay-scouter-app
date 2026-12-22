import type { MatchesFile } from "./files";

/** Takes a row along the first time it is asked for, and tells its new index; -1 stays "none". */
const taker = <T>(from: T[], to: T[]) => {
  const taken = new Map<number, number>();
  return (index: number) => {
    const row = from[index];
    if (row === undefined) {
      return -1;
    }
    let position = taken.get(index);
    if (position === undefined) {
      position = to.push(row) - 1;
      taken.set(index, position);
    }
    return position;
  };
};

/**
 * The part of a file that holds one Player's Matches, whole. The rows get new indices, as only the Players,
 * Games and Teams of these Matches come along; the tables of names stay as they are.
 */
export const playerPart = (file: MatchesFile, key: string): MatchesFile => {
  const player = file.players.findIndex(([known]) => known === key);
  const part: MatchesFile = {
    ...file,
    players: [],
    teams: [],
    games: [],
    matches: [],
  };
  if (player === -1) {
    return part;
  }

  const takePlayer = taker(file.players, part.players);
  const takeTeam = taker(file.teams, part.teams);

  for (const [thread, a, b, winner, day, games] of file.matches) {
    if (a !== player && b !== player) {
      continue;
    }
    const taken = games.map((index) => {
      const game = [...file.games[index]] as MatchesFile["games"][number];
      game[6] = takeTeam(game[6]);
      game[7] = takeTeam(game[7]);
      return part.games.push(game) - 1;
    });
    part.matches.push([
      thread,
      takePlayer(a),
      takePlayer(b),
      winner,
      day,
      taken,
    ]);
  }
  return part;
};
