// PostToolUse hook (Edit|Write|MultiEdit): format the edited file with Prettier and,
// for .js/.jsx files, run ESLint --fix. Exits 2 with the remaining ESLint errors so
// Claude sees them and can fix them.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const filePath = input.tool_input?.file_path;

if (!filePath) process.exit(0);

const absPath = path.resolve(projectDir, filePath);
const relPath = path.relative(projectDir, absPath);

// Only touch existing files inside the project.
if (!existsSync(absPath) || relPath.startsWith('..') || path.isAbsolute(relPath)) {
  process.exit(0);
}

const bin = (name) => path.join(projectDir, 'node_modules', '.bin', name);
const run = (cmd, args) => spawnSync(cmd, args, { cwd: projectDir, encoding: 'utf8' });

if (existsSync(bin('prettier'))) {
  // --ignore-unknown skips file types Prettier can't parse; .prettierignore is respected.
  const prettier = run(bin('prettier'), [
    '--write',
    '--ignore-unknown',
    '--log-level',
    'warn',
    absPath,
  ]);
  if (prettier.status !== 0) {
    process.stderr.write(`Prettier failed on ${relPath}:\n${prettier.stderr || prettier.stdout}`);
  }
}

if (/\.jsx?$/.test(absPath) && existsSync(bin('eslint'))) {
  const eslint = run(bin('eslint'), ['--fix', '--no-warn-ignored', absPath]);
  if (eslint.status !== 0) {
    process.stderr.write(`ESLint errors remain in ${relPath}:\n${eslint.stdout}${eslint.stderr}`);
    process.exit(2);
  }
}

process.exit(0);
