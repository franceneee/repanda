# repanda

a simple PWA app for tracking workouts

## GitHub Pages

Push this project to the `main` branch of a GitHub repository. In the repository's
**Settings → Pages**, set **Source** to **GitHub Actions**. The included workflow
tests the app, builds `dist/`, and publishes it whenever `main` changes. You can
also run it manually from the Actions tab.

Run `npm run build` to prepare the static site locally. Only application assets
are copied; local backups, development tools, and dependencies stay out of the
deployed site.

Workout records stay in each browser's IndexedDB. Before moving from localhost,
export your data from **Backup**, then import it at your deployed address.
GitHub Pages does not sync workouts between devices.
