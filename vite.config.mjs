import { createReadStream, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createGzip } from "node:zlib";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import Components from "unplugin-vue-components/vite";
import Icons from "unplugin-icons/vite";
import IconsResolver from "unplugin-icons/resolver";
import AutoImport from "unplugin-auto-import/vite";
import { Dex, toID } from "@pkmn/sim";

import { BootstrapVueNextResolver } from "bootstrap-vue-next/resolvers";

// Mods in @pkmn/mods whose formats Showdown doesn't offer anymore
const skippedMods = new Set(["gen9dlc1"]);

// Builds the format list at build time and provides it as "virtual:formats",
// so the bundle doesn't need @pkmn/sim and all of its data just for the names.
// @pkmn/sim only bundles formats that need no mods, so the rest (like the
// Champions formats) come from every mod in @pkmn/mods that isn't skipped
const virtualFormatsId = "virtual:formats";

// Terastallization exists in Gen 9 only; a Format can ban it with the Terastal Clause (National
// Dex, Monotype, 1v1), and the Champions mods have no Tera at all (canTerastallize returns null)
const allowsTera = (format) => {
  if (!/^\[Gen 9\b/.test(format.name) || format.mod?.startsWith("champions")) {
    return false;
  }
  if (Dex.formats.get(format.name).exists) {
    return !Dex.formats
      .getRuleTable(Dex.formats.get(format.name))
      .has("terastalclause");
  }
  return !(format.ruleset ?? []).some(
    (rule) => toID(rule) === "terastalclause",
  );
};
const formatsPlugin = () => {
  return {
    name: "formats",
    resolveId(id) {
      if (id === virtualFormatsId) {
        return `\0${virtualFormatsId}`;
      }
    },
    async load(id) {
      if (id === `\0${virtualFormatsId}`) {
        // @pkmn/mods doesn't export its package.json, so it's read from disk
        const modsPackage = JSON.parse(
          readFileSync(
            path.resolve(
              import.meta.dirname,
              "node_modules/@pkmn/mods/package.json",
            ),
            "utf8",
          ),
        );
        const mods = Object.keys(modsPackage.exports)
          .filter((subpath) => subpath !== ".")
          .map((subpath) => subpath.slice(2))
          .filter((name) => !skippedMods.has(name));
        const moddedFormats = await Promise.all(
          mods.map(async (name) => {
            const { Formats } = await import(`@pkmn/mods/${name}`);
            return Formats;
          }),
        );
        const formats = [...Dex.formats.all(), ...moddedFormats.flat()]
          // Format lists can contain section headers, which have no name
          .filter((format) => format.name)
          .map((format) => {
            return {
              id: toID(format.name),
              name: format.name,
              tera: allowsTera(format),
            };
          });
        return `export default ${JSON.stringify(formats)};`;
      }
    },
  };
};

// Serves a local copy of the collector's Matches/ folder to the dev server, so that the new
// Tournament Teams page can be worked on without the live site:
//   TOURNAMENT_MATCHES_DIR=/path/to/Matches yarn dev
const localMatchesPath = "/local-matches/";
const localMatchesPlugin = () => {
  const directory = process.env.TOURNAMENT_MATCHES_DIR
    ? path.resolve(process.env.TOURNAMENT_MATCHES_DIR)
    : null;
  const serve = (server) => {
    server.middlewares.use(localMatchesPath, (request, response) => {
      const name = decodeURIComponent((request.url ?? "").split("?")[0]);
      const file = path.join(directory, name);
      if (
        !file.startsWith(directory + path.sep) ||
        !file.endsWith(".json") ||
        !existsSync(file)
      ) {
        response.statusCode = 404;
        response.end();
        return;
      }
      response.setHeader("Content-Type", "application/json");
      response.setHeader("Content-Encoding", "gzip");
      createReadStream(file).pipe(createGzip()).pipe(response);
    });
  };
  return {
    name: "local-matches",
    // only the dev server: a build never points at the local folder
    config: (_, { command, isPreview }) =>
      directory && command === "serve" && !isPreview
        ? {
            define: {
              "import.meta.env.VITE_TOURNAMENT_MATCHES_URL":
                JSON.stringify(localMatchesPath),
            },
          }
        : {},
    configureServer(server) {
      if (directory) {
        serve(server);
      }
    },
  };
};

// The site sends no CORS header for the collector's files, so the dev server fetches them for the
// page: both Tournament Teams views read the live data from http://<dev server>/tournament-teams/.
// A build reads them from the site itself.
const tournamentTeamsPath = "/tournament-teams/";
const tournamentTeamsProxyPlugin = () => ({
  name: "tournament-teams-proxy",
  config: (_, { command, isPreview, mode }) =>
    command === "serve" && !isPreview && mode !== "test"
      ? {
          define: {
            "import.meta.env.VITE_TOURNAMENT_TEAMS_URL":
              JSON.stringify(tournamentTeamsPath),
          },
          server: {
            proxy: {
              [tournamentTeamsPath]: {
                target: "https://fulllifegames.com",
                changeOrigin: true,
                rewrite: (requestPath) =>
                  requestPath.replace(
                    tournamentTeamsPath,
                    "/Tools/TournamentTeams/",
                  ),
              },
            },
          },
        }
      : {},
});

// Packages that get a file of their own, so that a new version of the app doesn't make a returning
// visitor download them again. A package takes what it needs along unless that is listed before it,
// so vue comes first of all and luxon stands before its adapter. bootstrap-vue-next isn't here: most of its
// components are only on the Classic pages, and a file of its own would load all of them with every page
const ownChunks = [
  "@pkmn/img",
  "@pkmn/sets",
  "chart.js",
  "luxon",
  "chartjs-adapter-luxon",
  "dompurify",
  "fuse.js",
  "lodash.random",
  "vue-chartjs",
  "vue-router",
  "vue-select",
];

const config = defineConfig({
  resolve: {
    alias: {
      "@": `${path.resolve(import.meta.dirname, "src")}`,
    },
  },

  build: {
    minify: true,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "vue", test: /\/node_modules\/(@vue|vue)\// },
            ...ownChunks.map((name) => ({
              name,
              // styles stay together in the order main.ts imports them
              test: (id) =>
                id.includes(`/node_modules/${name}/`) && !id.endsWith(".css"),
            })),
          ],
        },
      },
    },
  },

  plugins: [
    formatsPlugin(),
    tournamentTeamsProxyPlugin(),
    localMatchesPlugin(),
    vue(),
    Components({
      resolvers: [BootstrapVueNextResolver(), IconsResolver()],
      dts: "src/components.d.ts",
    }),
    Icons({
      compiler: "vue3",
      autoInstall: true,
    }),
    AutoImport({
      imports: ["vue", "vue-router", "@vueuse/core"],
      dts: "src/auto-imports.d.ts",
      eslintrc: {
        enabled: true,
      },
    }),
  ],

  server: {
    port: 3333,
    base: "./",
  },

  base: "./",

  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/testSetup.ts"],
    reporters: "dot",
    server: {
      deps: {
        inline: ["vue"],
      },
    },
  },
});

export default config;
