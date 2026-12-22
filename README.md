# Replay Scouter App

This repository holds the code for the Showdown Replay Scouter UI.

It started as a UI wrapper for the [Showdown Replay Scouter API](https://github.com/FullLifeGames/Showdown-Replay-Scouter); the Classic view still is.

## Pages

| Route | Page |
| --- | --- |
| `#/replayScouter` | The Replay Scouter: scouts one or more Players from their replays in the browser. `/` and `/scouter` lead here unless the visitor chose the Classic view. |
| `#/scouter` | The Classic Scouter on the Replay Scouter API, unchanged. The choice between the two views is kept in the browser's local storage, and each view links to the other. |
| `#/tournamentTeams` | Tournament Teams: Matches, Teams and Players across Smogon tournaments, from the files TournamentTeamCollector writes ([ADR 0001](./docs/adr/0001-tournament-data-as-static-files.md)). The Classic view is `#/tournaments`. |
| `#/smogonDump` | The Smogon Dump of a search's Teams; the Classic one is `#/smogonDumpClassic`. |

## How the Replay Scouter works

- **Scouting in the browser.** The page reads Showdown's replay search (`replay.pokemonshowdown.com`, which allows any origin) newest first, 200 replays a page ("Load older", "Load all"), and downloads the logs 4 at a time, fewer while the site asks it to wait. Read Games stay in IndexedDB, so the next visit only downloads what is new.
- **The reader.** [`@fulllifegames/replay-scout`](https://github.com/FullLifeGames/PSDashboard/tree/master/packages/replay-scout) turns a log into both Teams, what each Pokémon showed and how the Game went. It has no dependencies and keeps one rule set with the C# reader behind the Classic view and Tournament Teams (PSDashboard ADR 0026). It comes from npm and is published with PS-Dashboard's releases. When it moves to a new version, `readerVersion` in `src/scout/store.ts` moves with it (a spec checks the two), so the Games cached in visitors' browsers are read again.
- **Replay files from your computer.** Saved replays (`.html`, `.log`, `.txt` or the replay site's `.json`) can be opened on the start page and are read only in the browser; nothing is uploaded. A battle opened twice, from two files or as a file and a link, counts once. The files are not kept: a link to such a session carries `local=1` and asks to open the files again.
- **Filters combine.** Free text, Formats, Players, Opponents, the Pokémon a Team brought (`has`) or faced (`vs`), result, end, rated, rating and month all narrow the same list. Ctrl+click (⌘+click on a Mac) on a Format, Pokémon, Lead, Tera type or Opponent leaves it out instead of keeping only it.
- **Links keep the page.** The address holds the search and every filter, so a link opens the same view. Filter changes replace the history entry; a tab change, a new search and a reset add one, so Back goes to the previous tab or search, read as deep as before.

| Parameter | Meaning |
| --- | --- |
| `name` | Players to scout, comma-separated |
| `format` | Formats of the search (Showdown ids) |
| `replay` | Replay ids or links to read instead of a search |
| `from`, `to` | Date range of the search |
| `pages` | How many pages of 200 were read (`all` for every page) |
| `local` | `1`: the session held replay files from the visitor's computer |
| `q` | Free text over Pokémon, Players and Formats |
| `in` | Formats to keep, `-id` leaves one out |
| `pl`, `opp` | Players and Opponents to keep, `-name` leaves one out |
| `has`, `vs` | Pokémon or Leads a Team brought or faced, `-` leaves out |
| `res`, `end`, `rated`, `minr`, `src`, `mo` | Result, how the Game ended, rated only, minimum rating, replay source, month |
| `tab`, `sort`, `rev`, `as`, `rep`, `sf`, `st` | Tab, sort and its direction, Teams layout, only Teams brought more than once, Stats Format and table |

The Classic view's parameters (`tier`, `opponent`, `minimum`, `maximum`, `replays`) are read too, so old links still open.

## Preview and production

Every push to `master` goes to GitHub Pages, https://fulllifegames.github.io/replay-scouter-app/ ([pages.yml](./.github/workflows/pages.yml)), for a last look. Production, https://fulllifegames.com/Tools/ReplayScouter/, is a separate deploy of a `master` commit once that commit is approved. The Tournament Teams pages on the preview read their files from fulllifegames.com, which has to allow the preview's origin (`Access-Control-Allow-Origin`) for them to load.

## Project setup

Node 24 (`.nvmrc`) and the Yarn release in `.yarn/releases`.
```
yarn install
```

### Compiles and hot-reloads for development
```
yarn dev
```

Both Tournament Teams pages read the files that TournamentTeamCollector writes from the live site.
The site sends no CORS header for them, so the dev server fetches them under `/tournament-teams/`;
`yarn preview` has no such proxy. To work on the new page (`#/tournamentTeams`) against a local
copy of its `Matches/` folder:
```
TOURNAMENT_MATCHES_DIR=/path/to/Matches yarn dev
```

### Compiles and minifies for production
```
yarn build
```

### Runs the minified production build
```
yarn preview
```

### Runs the tests
```
yarn test run
```

### Lints files
```
yarn lint
```

### Lints and fixes files (do this before every commit)
```
yarn lint:fix
```

### Checks the types, templates included
```
yarn types
```

### Generate API dependencies
```
Invoke-WebRequest -OutFile openapi-generator-cli.jar https://repo1.maven.org/maven2/org/openapitools/openapi-generator-cli/6.3.0/openapi-generator-cli-6.3.0.jar
java -jar .\openapi-generator-cli.jar generate -i "https://replayscouter.api.fulllifegames.com/swagger/v1/swagger.json" -g typescript-fetch -o src/api/
```
