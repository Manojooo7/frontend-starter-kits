/**
 * Conventional Commits enforcement.
 *
 * A parseable history makes changes traceable and lets types be filtered from the log.
 *
 * Format:  <type>(<scope>): <subject>
 * Example: feat(auth): add idle session timeout
 */

export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // Types permitted. `security` is added beyond the conventional set so
    // security-relevant changes can be filtered straight out of the log.
    'type-enum': [
      2,
      'always',
      [
        'feat',
        'fix',
        'security',
        'refactor',
        'perf',
        'style',
        'docs',
        'test',
        'build',
        'ci',
        'chore',
        'revert',
      ],
    ],
    'scope-empty': [2, 'never'],
    'scope-case': [2, 'always', 'kebab-case'],
    'subject-empty': [2, 'never'],
    'subject-full-stop': [2, 'never', '.'],
    'header-max-length': [2, 'always', 100],
    'body-max-line-length': [2, 'always', 100],
  },
};
