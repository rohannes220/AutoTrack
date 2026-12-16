// Stop hook: run `npm test` before Claude finishes. If tests fail, exit 2 with the tail
// of the output so Claude keeps working. When stop_hook_active is true, Claude is already
// continuing because of this hook, so exit 0 to avoid an infinite loop. In CI (for example
// the Claude review job) the workflow runs the tests itself, so skip.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import process from 'node:process';

if (process.env.CI || process.env.GITHUB_ACTIONS) process.exit(0);

const TAIL_LINES = 60;

const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
if (input.stop_hook_active) process.exit(0);

const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();

// On Windows npm is npm.cmd, which needs a shell to start. The command is fixed, never user input.
const result = spawnSync('npm', ['test'], {
  cwd: projectDir,
  shell: process.platform === 'win32',
  encoding: 'utf8',
  env: { ...process.env, CI: 'true', FORCE_COLOR: '0' },
  maxBuffer: 50 * 1024 * 1024,
});

if (result.status !== 0) {
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}${result.error ? String(result.error) : ''}`;
  const tail = output.trimEnd().split('\n').slice(-TAIL_LINES).join('\n');
  process.stderr.write(`npm test failed (last ${TAIL_LINES} lines):\n${tail}\n`);
  process.exit(2);
}

process.exit(0);
