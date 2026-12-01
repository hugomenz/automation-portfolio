# On-demand PR previews

Add the `deploy-preview` label to an open pull request targeting `main`. The build uses the PR head commit and `npm run build`. When the site is serving that commit, the Actions bot posts a link to it. Look for the same comment after a push. Remove the label or close the PR to delete its preview.

Each PR gets its own static Worker. For example, PR 123 uses `https://automation-portfolio-preview-pr-123.<account-subdomain>.workers.dev/`. Previews are public with a `noindex` header. Label only PRs whose preview you are willing to make public.

## Set up hosting once

1. In a Cloudflare account dedicated to previews, activate Workers and register a `workers.dev` subdomain. The [Workers Free plan](https://developers.cloudflare.com/workers/platform/limits/) supports up to 100 Workers per account. Static asset requests have no additional charge. [Static asset billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/)
2. Create a Cloudflare API token scoped to that account with `Workers Scripts: Edit`. It needs permission to create and delete preview Workers. Store it directly in GitHub as an environment secret. [Cloudflare API tokens](https://developers.cloudflare.com/fundamentals/api/get-started/create-token/)
3. In the repository's **Settings → Environments**, create `preview-host`. Restrict deployment branches to `main`. Add the environment variable `CLOUDFLARE_ACCOUNT_ID` and the environment secret `CLOUDFLARE_API_TOKEN`. Keep the token out of repository-wide secrets so PR builds cannot read it.
4. Once these workflows are on `main`, Actions creates the label. If label creation has been disabled in Actions, create it under **Issues → Labels**. For a PR that already has the label, toggle it once to start a preview build.

GitHub Pages supports one public site per repository. Its native PR preview action remains in alpha. The preview workflows reuse the static build and publish it to Cloudflare. GitHub Pages still handles production. [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) · [Deploy Pages](https://github.com/actions/deploy-pages#inputs-)

## Workflow and permissions

- **Build** runs for the preview label, updates to a labelled PR and reopening a labelled PR. A newer build cancels the earlier one for that PR. The build has a read-only token, keeps checkout credentials out of the workspace and receives no hosting secrets. Unlabelled PRs still run the repository checks, without compiling or publishing the site.
- **Publish and clean up** runs trusted code from `main`. It checks the source run and current PR head, treats the downloaded artifact as static data, and uses a hosting token in the separate `preview-host` environment. Publish and delete jobs are serialized per PR. Removing the label or closing the PR causes stale builds to be ignored.
- **Forks** use the same label and artifact path. GitHub may require a maintainer to approve the read-only fork workflow first. Keep GitHub's protections for fork credentials enabled. The publisher checks the fork repository ID, branch and head commit via the GitHub API. [GitHub fork workflow approval](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/approve-runs-from-forks)

If an upload or deletion fails, open the **Manage on-demand PR previews** run for that event. After checking the environment configuration, rerun the failed job while its artifact is still available, or toggle the label on an open PR to rebuild. Preview build artifacts are kept for two days.
