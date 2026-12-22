<template>
  <div>
    <b-navbar toggleable="lg" class="bg-primary" data-bs-theme="dark">
      <!-- each link goes through the router (navigate): the browser's address alone would leave an
           extra "/" in its history, which the router then forwards -->
      <router-link v-slot="{ href, navigate }" to="/" custom>
        <b-navbar-brand :href="href" @click="navigate"
          >Showdown Companion</b-navbar-brand
        >
      </router-link>

      <!-- the library's button doesn't say whether the menu is open, so it is said here -->
      <b-navbar-toggle
        target="nav-collapse"
        aria-controls="nav-collapse"
        :aria-expanded="menuOpen"
      ></b-navbar-toggle>

      <b-collapse id="nav-collapse" v-model="menuOpen" is-nav>
        <b-navbar-nav>
          <!-- to "/": the router opens the new Scouter there, or the Classic view for a visitor who chose it -->
          <router-link v-slot="{ href, navigate, isExactActive }" to="/" custom>
            <b-nav-item
              :href="href"
              :active="
                isExactActive ||
                $route.path === '/replayScouter' ||
                $route.path === '/scouter'
              "
              @click="navigate"
              >Replay Scouter</b-nav-item
            >
          </router-link>
          <router-link
            v-slot="{ href, navigate, isExactActive }"
            to="/tournamentTeams"
            custom
          >
            <!-- the Classic view at /tournaments is part of the same entry -->
            <b-nav-item
              :href="href"
              :active="isExactActive || $route.path === '/tournaments'"
              @click="navigate"
              >Tournament Teams</b-nav-item
            >
          </router-link>
          <router-link
            v-slot="{ href, navigate, isExactActive }"
            to="/smogonDump"
            custom
          >
            <b-nav-item
              :href="href"
              :active="isExactActive || $route.path === '/smogonDumpClassic'"
              @click="navigate"
              >Smogon Team Dump</b-nav-item
            >
          </router-link>
          <b-nav-item
            href="https://fulllifegames.com/Tools/PSDashboard"
            target="_blank"
            rel="noopener"
            >Analyze Replays</b-nav-item
          >
        </b-navbar-nav>

        <!-- Right aligned nav items -->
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
            aria-label="YouTube"
            ><i-bi-youtube
          /></b-nav-item>
          <b-nav-item
            href="https://twitter.com/fulllifegames"
            aria-label="Twitter"
            ><i-bi-twitter
          /></b-nav-item>
          <b-nav-item
            href="https://github.com/FullLifeGames/replay-scouter-app"
            aria-label="GitHub"
            ><i-bi-github
          /></b-nav-item>
          <li class="nav-item">
            <form
              action="https://www.paypal.com/donate"
              method="post"
              target="_top"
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
          <b-nav-item-dropdown toggle-text="Toggle theme">
            <template #button-content>
              <i-bi-circle-half class="toggle-theme" aria-hidden="true" />
              <span class="d-lg-none ms-2">Toggle theme</span>
            </template>
            <b-dropdown-item-button
              data-bs-theme-value="light"
              @click="setMode('light')"
              ><i-bi-sun-fill class="me-2 opacity-50 theme-icon" />
              Light
              <i-bi-check2 class="ms-auto d-none"
            /></b-dropdown-item-button>
            <b-dropdown-item-button
              data-bs-theme-value="dark"
              @click="setMode('dark')"
              ><i-bi-moon-stars-fill class="me-2 opacity-50 theme-icon" />
              Dark
              <i-bi-check2 class="ms-auto d-none"
            /></b-dropdown-item-button>
            <b-dropdown-item-button
              data-bs-theme-value="auto"
              @click="setMode('auto')"
              ><i-bi-circle-half class="me-2 opacity-50 theme-icon" />
              Auto
              <i-bi-check2 class="ms-auto d-none"
            /></b-dropdown-item-button>
          </b-nav-item-dropdown>
          <b-nav-item
            href="https://fulllifegames.com"
            aria-label="FullLifeGames website"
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

export default defineComponent({
  name: "NavbarHeader",
  data() {
    return { menuOpen: false };
  },
  mounted() {
    // From: https://getbootstrap.com/docs/5.3/customize/color-modes/#javascript
    const storedTheme: Theme | null = localStorage.getItem(
      "theme",
    ) as Theme | null;

    this.setTheme(this.getPreferredTheme(storedTheme));

    globalThis
      .matchMedia("(prefers-color-scheme: dark)")
      .addEventListener("change", () => {
        if (storedTheme !== "light" && storedTheme !== "dark") {
          this.setTheme(this.getPreferredTheme(storedTheme));
        }
      });

    globalThis.addEventListener("DOMContentLoaded", () => {
      this.showActiveTheme(this.getPreferredTheme(storedTheme));
    });
  },
  methods: {
    getPreferredTheme(storedTheme: Theme | null) {
      if (storedTheme) {
        return storedTheme;
      }

      return globalThis.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
    },
    setMode(theme: Theme | null) {
      if (theme !== null) {
        localStorage.setItem("theme", theme);
        this.setTheme(theme);
        this.showActiveTheme(theme);
      }
    },
    setTheme(theme: Theme) {
      document.documentElement.dataset.bsTheme =
        theme === "auto" &&
        globalThis.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : theme;
    },
    showActiveTheme(theme: Theme) {
      const activeThemeIcon = document.querySelector(".theme-icon-active use");
      const buttonToActive = document.querySelector(
        `[data-bs-theme-value="${theme}"]`,
      );
      if (buttonToActive !== null && activeThemeIcon !== null) {
        const svgQuery = buttonToActive.querySelector("svg use");
        if (svgQuery !== null) {
          const svgOfActiveButton = svgQuery.getAttribute("href");

          if (svgOfActiveButton !== null) {
            for (const element of document.querySelectorAll(
              "[data-bs-theme-value]",
            )) {
              element.classList.remove("active");
            }

            buttonToActive.classList.add("active");
            activeThemeIcon.setAttribute("href", svgOfActiveButton);
          }
        }
      }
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
