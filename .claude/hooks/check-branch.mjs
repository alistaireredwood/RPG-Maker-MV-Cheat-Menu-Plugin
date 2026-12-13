import { readFileSync } from 'node:fs';

const BRANCH_PATTERN =
  /^(feature|fix|chore|refactor|test)\/([A-Z]+-\d+-)?[a-z0-9]+(-[a-z0-9]+)*$/;
const CREATE_BRANCH =
  /\bgit\s+(?:checkout\s+-[bB]|switch\s+(?:-[cC]|--create|--force-create))\s+["']?([^\s"';&|]+)/g;

const { tool_input: input } = JSON.parse(readFileSync(0, 'utf8'));
const branches = [...(input?.command ?? '').matchAll(CREATE_BRANCH)];
const invalid = branches
  .map(([, name]) => name)
  .filter((name) => !BRANCH_PATTERN.test(name));

if (invalid.length > 0) {
  const skill = new URL('../skills/git-conventions/SKILL.md', import.meta.url);
  console.error(`Branch name breaks the convention: ${invalid.join(', ')}\n`);
  console.error(readFileSync(skill, 'utf8'));
  process.exitCode = 2;
}
