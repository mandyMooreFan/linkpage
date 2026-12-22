import tailwind from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

/**
 * The stamp the published builder carries (`src/version.ts`, #372).
 *
 * `GITHUB_SHA` is set by GitHub Actions and by nothing else, so a copy built on a person's own
 * machine has no stamp — on purpose; see `version.ts` for why the photographs need that. The day
 * is the day of the build, in UTC: the Pages workflow builds within seconds of the push it
 * publishes, so it is the day that copy went live.
 */
function stamp(mode: string): { commit: string; date: string } | null {
  const commit = loadEnv(mode, ".", "GITHUB_SHA").GITHUB_SHA ?? "";
  if (commit === "") return null;
  return { commit: commit.slice(0, 7), date: new Date().toISOString().slice(0, 10) };
}

// `base` is the GitHub Pages project path (https://<user>.github.io/linkpage/). Change it
// if the repo is renamed or moved to a custom domain, or the built assets 404.
export default defineConfig(({ mode }) => ({
  base: "/linkpage/",
  plugins: [react(), tailwind()],
  define: { __LINKPAGE_BUILD__: JSON.stringify(stamp(mode)) },
}));
