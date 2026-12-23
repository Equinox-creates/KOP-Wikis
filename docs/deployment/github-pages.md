# GitHub Pages Deployment

All documentation pages live as plain Markdown files inside `docs/`.

## Publishing directly from the `main` branch

1. Open your repository **Settings → Pages** on GitHub.
2. Under **Build and deployment → Source**, select **Deploy from a branch**.
3. Choose the **`main`** branch and the **`/docs`** folder, then click **Save**.

No custom GitHub Actions workflow files are required, so pushes to GitHub work cleanly without additional workflow permissions.
