# PROTOTYPE: Replay Scouter v2 mockups

Throwaway. This branch (`prototype/scouter-v2-mockups`) is never merged.

**Question:** what should the Replay Scouter v2 look like, in the look of the Tournament Teams page?

**Run:** `yarn dev --host`, then open `#/scouterMockups?v=E` (A to E, or the bar at the bottom).

| | Layout |
|---|---|
| A | The Tournament Teams page as it is: search on top, filters left, tabs Games / Teams / Stats |
| B | Search first: a landing page with recent searches; results full width, filters in one row |
| C | Player profile: formats, Pokémon, leads, Tera, opponents and activity at a glance, then the lists |
| D | Two players side by side in a Format both play, with their Games against each other |
| E | The combination chosen on 2026-12-06: A, with a start page that lays out every search option, Formats that keep their place once read, C's profile as a Profile tab, and "Only Teams brought more than once" |

**Data:** the newest 400 public replays of soulwind and the newest 200 of starmaster, downloaded once on 2026-12-05 and read by a throwaway Python script (`data/*.json`). That reader is a stand-in for the planned package: abilities, items and Illusion are only roughly right.

**Mocked:** the search reads the saved Games, not Showdown; "Reading replays" counts them in at a fixed pace, 200 at a time, newest first. Recent searches, Classic view and the Tournament Games links are placeholders.

Components of the Tournament Teams page render the Games: `TeamIcons`, `TeamSets`, `StatsTable`, `UsageOverTime`.
