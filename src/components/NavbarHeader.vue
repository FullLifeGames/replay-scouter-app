<template>
  <div>
    <b-navbar toggleable="lg" class="bg-primary" data-bs-theme="dark">
      <!-- `to` goes through the router: the browser's address alone would leave an extra "/" in its
           history, which the router then forwards -->
      <b-navbar-brand to="/">Showdown Companion</b-navbar-brand>

      <!-- the library's button doesn't say whether the menu is open, so it is said here -->
      <b-navbar-toggle
        target="nav-collapse"
        aria-controls="nav-collapse"
        :aria-expanded="menuOpen"
      ></b-navbar-toggle>

      <b-collapse id="nav-collapse" v-model="menuOpen" is-nav>
        <b-navbar-nav>
          <!-- to "/": the router opens the new Scouter there, or the Classic view for a visitor who chose it -->
          <b-nav-item
            to="/"
            :active="['/replayScouter', '/scouter'].includes($route.path)"
            >Replay Scouter</b-nav-item
          >
          <!-- the Classic view at /tournaments is part of the same entry -->
          <b-nav-item
            to="/tournamentTeams"
            :active="$route.path === '/tournaments'"
            >Tournament Teams</b-nav-item
          >
          <b-nav-item
            to="/smogonDump"
            :active="$route.path === '/smogonDumpClassic'"
            >Smogon Team Dump</b-nav-item
          >
          <b-nav-item
            href="https://fulllifegames.com/Tools/PSDashboard"
            target="_blank"
            rel="noopener"
            >Analyze Replays</b-nav-item
          >
        </b-navbar-nav>

        <!-- Right aligned nav items; an attribute the item doesn't know lands on its <li>, so the links
             that show only an icon get their name through link-attrs -->
        <b-navbar-nav class="ms-auto">
          <b-nav-item
            href="https://github.com/FullLifeGames/replay-scouter-app/issues/new"
            target="_blank"
            rel="noopener"
            title="Report an issue on GitHub"
            ><i-bi-bug aria-hidden="true" /><span class="reportLabel ms-2"
              >Report Issue</span
            ></b-nav-item
          >
          <b-nav-item
            href="https://www.youtube.com/user/FullLifeGames"
            target="_blank"
            rel="noopener"
            :link-attrs="{ 'aria-label': 'YouTube' }"
            ><i-bi-youtube
          /></b-nav-item>
          <b-nav-item
            href="https://twitter.com/fulllifegames"
            target="_blank"
            rel="noopener"
            :link-attrs="{ 'aria-label': 'Twitter' }"
            ><i-bi-twitter
          /></b-nav-item>
          <b-nav-item
            href="https://github.com/FullLifeGames/replay-scouter-app"
            target="_blank"
            rel="noopener"
            :link-attrs="{ 'aria-label': 'GitHub' }"
            ><i-bi-github
          /></b-nav-item>
          <li class="nav-item">
            <form
              action="https://www.paypal.com/donate"
              method="post"
              target="_blank"
              rel="noopener"
            >
              <input
                type="hidden"
                name="hosted_button_id"
                value="LSAEWSQK7NJBJ"
              />
              <a
                class="nav-link"
                href="javascript:;"
                aria-label="Donate via PayPal"
                onclick="parentNode.submit()"
              >
                <i-bi-paypal />
              </a>
            </form>
          </li>
          <b-nav-item-dropdown :toggle-attrs="{ 'aria-label': 'Toggle theme' }">
            <template #button-content>
              <i-bi-circle-half class="toggle-theme" aria-hidden="true" />
              <span class="d-lg-none ms-2">Toggle theme</span>
            </template>
            <b-dropdown-item-button
              role="menuitemradio"
              button-class="d-flex align-items-center"
              data-bs-theme-value="light"
              :active="theme === 'light'"
              :aria-checked="theme === 'light'"
              @click="setMode('light')"
              ><i-bi-sun-fill class="me-2 opacity-50" />
              Light
              <i-bi-check2 v-if="theme === 'light'" class="ms-auto"
            /></b-dropdown-item-button>
            <b-dropdown-item-button
              role="menuitemradio"
              button-class="d-flex align-items-center"
              data-bs-theme-value="dark"
              :active="theme === 'dark'"
              :aria-checked="theme === 'dark'"
              @click="setMode('dark')"
              ><i-bi-moon-stars-fill class="me-2 opacity-50" />
              Dark
              <i-bi-check2 v-if="theme === 'dark'" class="ms-auto"
            /></b-dropdown-item-button>
            <b-dropdown-item-button
              role="menuitemradio"
              button-class="d-flex align-items-center"
              data-bs-theme-value="auto"
              :active="theme === 'auto'"
              :aria-checked="theme === 'auto'"
              @click="setMode('auto')"
              ><i-bi-circle-half class="me-2 opacity-50" />
              Auto
              <i-bi-check2 v-if="theme === 'auto'" class="ms-auto"
            /></b-dropdown-item-button>
          </b-nav-item-dropdown>
          <b-nav-item
            href="https://fulllifegames.com"
            target="_blank"
            rel="noopener"
            :link-attrs="{ 'aria-label': 'FullLifeGames website' }"
            ><img
              class="img-fluid img-profile rounded-circle mx-auto mb-2 navbarImage profileImage"
              src="https://fulllifegames.com/img/profile.jpg"
              alt="FullLifeGames"
          /></b-nav-item>
        </b-navbar-nav>
      </b-collapse>
    </b-navbar>
  </div>
</template>

<script lang="ts">
type Theme = "light" | "dark" | "auto";

const darkSystem = () => globalThis.matchMedia("(prefers-color-scheme: dark)");

/** The theme the visitor chose; without a choice the page follows the system. */
const readTheme = (): Theme => {
  const stored = localStorage.getItem("theme");
  return stored === "light" || stored === "dark" ? stored : "auto";
};

export default defineComponent({
  name: "NavbarHeader",
  data() {
    return { menuOpen: false, theme: readTheme() };
  },
  mounted() {
    this.applyTheme();
    darkSystem().addEventListener("change", this.applyTheme);
  },
  methods: {
    setMode(theme: Theme) {
      localStorage.setItem("theme", theme);
      this.theme = theme;
      this.applyTheme();
    },
    applyTheme() {
      const dark =
        this.theme === "dark" ||
        (this.theme === "auto" && darkSystem().matches);
      document.documentElement.dataset.bsTheme = dark ? "dark" : "light";
    },
  },
});
</script>

<style scoped>
.bg-primary {
  --bvn-primary: rgb(24, 25, 79);
  --bvn-bg-primary: linear-gradient(
    45deg,
    var(--bvn-primary) 0%,
    hsla(230, 25%, 18%, 1) 72%,
    rgb(10, 17, 30) 100%
  );
  background: var(--bvn-bg-primary) !important;
}
.bg-primary :deep(.navbar-toggler-icon) {
  mix-blend-mode: color-dodge !important;
}
.profileImage {
  height: 40px;
  margin-top: -8px;
  margin-bottom: -8px !important;
}
/* between lg and xl the bar has no room for the words: only the icon shows, screen readers still get them */
@media (min-width: 992px) and (max-width: 1199.98px) {
  .reportLabel {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
}
/* the caret after the icon sits in the middle of the icon, not on its baseline */
.navbar-nav :deep(.dropdown-toggle)::after {
  vertical-align: middle;
}
</style>

<style>
.navbar-toggler-icon {
  mix-blend-mode: color-burn;
}
</style>
