import * as fs from 'node:fs';
import * as path from 'node:path';
import { Command, CommanderError } from 'commander';
import { FIXTURES_DIR } from './paths';
import { listNamedFixtures, readNamedFixture } from './catalog';
import { resolveFixtureUser, seedNamedFixture } from './seed';
import { DEFAULT_FIXTURE_USER } from './users';

function tryLoadRepoEnv(): void {
  const repoRoot = path.resolve(FIXTURES_DIR, '..', '..', '..');
  const envFile = path.join(repoRoot, '.env');
  if (!fs.existsSync(envFile)) return;
  const text = fs.readFileSync(envFile, 'utf8');
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function createProgram(): Command {
  const program = new Command();
  program
    .name('seed')
    .description(
      'Seed a named markdown fixture via POST /api/test/fixtures. ' +
        'The name is the file stem under FIXTURES_DIR (no .md).',
    )
    .argument('[name]', 'fixture file stem (e.g. long-doc-500p)')
    .option('--reset', 'Reset previously registered fixture rows before seeding')
    .option('--title <text>', 'Override the document title')
    .option('--list', 'Print available fixture names and exit')
    .addHelpText(
      'after',
      `
Examples:
  npm run seed:fixture -- document-history
  npm run seed:fixture -- long-doc-500p
  npm run seed:fixture -- editor-roundtrip/pandoc-citations
  npm run seed:fixture -- --reset long-doc-500p
  npm run seed:fixture -- --title "Custom title" short-book-notes
  npm run seed:fixture -- --list

Requires a running API with ENABLE_TEST_FIXTURES=true and FIXTURES_TOKEN
(this command does not start the API). Default is --reset=false so multiple
seeds can coexist.

Owner resolution (first match wins):
  1. FIXTURE_USER_EMAIL / FIXTURE_USER_PASSWORD (/ FIXTURE_USER_NAME)
  2. \`{stem}.meta.json\` \`user\` (e.g. document-history)
  3. DEFAULT_FIXTURE_USER (${DEFAULT_FIXTURE_USER.email} / password123)

Env:
  API_URL / E2E_API_URL       API origin (default http://127.0.0.1:3001)
  FIXTURES_TOKEN              Must match API FIXTURES_TOKEN (x-fixtures-token)
  FIXTURE_USER_EMAIL          Override owner email
  FIXTURE_USER_PASSWORD       Override owner password
  FIXTURE_USER_NAME           Override owner display name
  FIXTURES_DIR                ${FIXTURES_DIR}
`,
    );
  return program;
}

export async function runSeedCli(argv: string[]): Promise<number> {
  tryLoadRepoEnv();
  const program = createProgram();
  program.exitOverride();

  let parsed: {
    name?: string;
    reset?: boolean;
    title?: string;
    list?: boolean;
  };

  try {
    program.parse(argv, { from: 'user' });
    const opts = program.opts<{
      reset?: boolean;
      title?: string;
      list?: boolean;
    }>();
    parsed = {
      name: program.args[0],
      reset: opts.reset,
      title: opts.title,
      list: opts.list,
    };
  } catch (error) {
    if (
      error instanceof CommanderError &&
      (error.code === 'commander.helpDisplayed' ||
        error.code === 'commander.help' ||
        error.code === 'commander.version')
    ) {
      return 0;
    }
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`error: ${message}\n`);
    return 1;
  }

  if (parsed.list) {
    for (const name of listNamedFixtures()) {
      process.stdout.write(`${name}\n`);
    }
    return 0;
  }

  if (!parsed.name) {
    process.stderr.write('error: fixture name is required\n');
    program.outputHelp({ error: true });
    return 1;
  }

  let fixture;
  try {
    fixture = readNamedFixture(parsed.name, { title: parsed.title });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${message}\n`);
    return 1;
  }

  const envEmail = process.env.FIXTURE_USER_EMAIL?.trim();
  const envPassword = process.env.FIXTURE_USER_PASSWORD;
  const user =
    envEmail && envPassword
      ? {
          email: envEmail,
          password: envPassword,
          name: process.env.FIXTURE_USER_NAME?.trim() || undefined,
        }
      : resolveFixtureUser(parsed.name);

  process.stdout.write(
    `Seeding "${fixture.name}" (${fixture.body.length} chars) as ${user.email} …\n`,
  );

  try {
    const result = await seedNamedFixture(parsed.name, {
      user,
      reset: parsed.reset ?? false,
      title: parsed.title,
    });
    const api = process.env.API_URL ?? process.env.E2E_API_URL ?? 'http://127.0.0.1:3001';
    process.stdout.write(
      `Document ${result.documentId}\n  title: ${result.title}\n  api:   ${api}/api/documents/${result.documentId}\n`,
    );
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`error: ${message}\n`);
    process.stderr.write(
      'The API must already be running with ENABLE_TEST_FIXTURES=true and FIXTURES_TOKEN.\n',
    );
    return 1;
  }
}

if (require.main === module) {
  void runSeedCli(process.argv.slice(2)).then((code) => {
    process.exit(code);
  });
}
