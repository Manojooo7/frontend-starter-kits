#!/usr/bin/env node
/**
 * Refuse to push from a branch whose name does not follow the convention.
 *
 * Branch names appear in merge commits, PR
 * titles, and release notes. A consistent, parseable name is what lets a change
 * be traced back to its purpose months later.
 *
 * Convention:  <type>/<short-kebab-description>
 * Example:     security/idle-session-timeout
 */

import { execSync } from 'node:child_process';

const PATTERN =
  /^(feat|fix|security|refactor|perf|docs|test|build|ci|chore|hotfix|revert)\/[a-z0-9._-]+$/;

// Long-lived branches are exempt: they are not feature work, and pushing to
// them is blocked separately by block-protected-push.mjs.
const EXEMPT = new Set(['main', 'master', 'dev', 'develop', 'staging', 'uat', 'pre-prod', 'prod']);

/**
 * The branch under test.
 *
 * In GitLab CI the working copy is a detached HEAD, so `git rev-parse
 * --abbrev-ref HEAD` returns the literal string "HEAD" and every pipeline
 * would fail the convention check for the wrong reason. The CI variables are
 * consulted first:
 *
 *   CI_MERGE_REQUEST_SOURCE_BRANCH_NAME  set only in merge-request pipelines
 *   CI_COMMIT_BRANCH                     set in branch pipelines, absent for tags
 *
 * Locally none of these exist and it falls through to git, so the pre-push
 * hook behaves exactly as before.
 */
const branch = (
  process.env.CI_MERGE_REQUEST_SOURCE_BRANCH_NAME ||
  process.env.CI_COMMIT_BRANCH ||
  execSync('git rev-parse --abbrev-ref HEAD', { encoding: 'utf8' })
).trim();

if (EXEMPT.has(branch)) {
  process.exit(0);
}

if (!PATTERN.test(branch)) {
  // The same check runs from the pre-push hook and from CI, so name the
  // context rather than always claiming a push was blocked.
  const context = process.env.GITLAB_CI ? 'Pipeline failed' : 'Push blocked';

  console.error(`
${context}: branch name "${branch}" does not match the convention.

  Expected:  <type>/<short-kebab-description>
  Types:     feat fix security refactor perf docs test build ci chore hotfix revert

  Examples:  feat/otp-resend-timer
             security/csrf-token-header
             fix/login-error-copy

  Rename it with:
    git branch -m <new-name>
`);
  process.exit(1);
}
