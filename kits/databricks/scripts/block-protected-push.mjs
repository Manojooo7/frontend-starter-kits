#!/usr/bin/env node
/**
 * Refuse a direct push to a protected branch.
 *
 * Everything that reaches main must arrive through a merge request, so it
 * carries a review and a CI result. A direct push bypasses both.
 *
 * IMPORTANT — this is a convenience, not the control.
 *
 * A local hook can be skipped with `git push --no-verify`, and a teammate who
 * has not run `pnpm install` has no hooks at all. The real enforcement is
 * GitLab branch protection on the server side. Treat this
 * script as fast feedback that saves a mistake, never as the thing standing
 * between an unreviewed change and production.
 */

import { execSync } from 'node:child_process';

const PROTECTED = new Set(['main', 'master', 'dev', 'develop', 'staging']);

const branch = execSync('git rev-parse --abbrev-ref HEAD', { encoding: 'utf8' }).trim();

if (PROTECTED.has(branch)) {
  console.error(`
Push blocked: "${branch}" is a protected branch.

  Changes reach ${branch} through a merge request, so they carry a review
  and a CI result. Push a feature branch instead:

    git switch -c feat/your-change
    git push -u origin feat/your-change

  Then open a merge request.
`);
  process.exit(1);
}
