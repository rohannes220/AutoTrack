// PreToolUse hook (Edit|Write|MultiEdit): block edits to .env files (.env, .env.local,
// backend/.env.test, ...). Only .env.example is allowed. Exit code 2 blocks the tool call
// and shows the stderr message to Claude.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
const filePath = input.tool_input?.file_path;

if (!filePath) process.exit(0);

const name = path.basename(filePath);
const isEnvFile = name === '.env' || name.startsWith('.env.');

if (isEnvFile && name !== '.env.example') {
  process.stderr.write(
    `Blocked: editing ${filePath} is not allowed. .env files hold secrets; ` +
      'only .env.example may be edited.\n',
  );
  process.exit(2);
}

process.exit(0);
