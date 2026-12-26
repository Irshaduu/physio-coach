/**
 * The whole PhysioCoach on your own computer, with one command from the top folder:
 *
 *   node scripts/start.mjs
 *
 * Works on Windows, macOS and Linux. It needs Node (https://nodejs.org) and uv
 * (https://docs.astral.sh/uv). Everything it saves stays in server/db.sqlite3. Ctrl+C ends it.
 */
import { spawn, spawnSync } from 'node:child_process';
import { connect } from 'node:net';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';

const top = fileURLToPath(new URL('..', import.meta.url));
const [APP, SERVER] = [4173, 8010];
const windows = process.platform === 'win32';
const options = { cwd: top, stdio: 'inherit', shell: windows };

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 22)) fail('Please install Node 22.22 or newer.');
if (spawnSync('uv', ['--version'], { ...options, stdio: 'ignore' }).status !== 0) {
  fail('Please install uv first: https://docs.astral.sh/uv/getting-started/installation/');
}

for (const port of [APP, SERVER]) {
  if (await isUsed(port)) {
    fail(
      `Another program uses port ${port}. If it is PhysioCoach, open http://localhost:${APP}. If not, end that program first.`,
    );
  }
}

console.log('Getting ready. The first time takes a few minutes.');
run('uv', 'sync', '--locked', '--no-dev');
run('npm', 'ci', '--prefix', 'web', '--no-audit', '--no-fund');
run('npm', 'run', 'build', '--prefix', 'web');
run('uv', 'run', '--no-dev', 'server/manage.py', 'migrate', '-v0');

// The page's server is started directly: npm would leave it running at the end.
const page = [
  'web/node_modules/vite/bin/vite.js',
  'preview',
  'web',
  '--config',
  'web/vite.config.ts',
];
const parts = [
  start('uv', 'run', '--no-dev', 'server/manage.py', 'runserver', String(SERVER), '--noreload'),
  start('node', ...page, '--port', String(APP), '--strictPort', '--host'),
];
for (const part of parts) part.on('exit', () => stop(1));
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

for (let tries = 0; !(await answers()); tries++) {
  if (tries === 240) {
    console.error('PhysioCoach did not start. The lines above say why.');
    stop(1);
  }
  await wait(500);
}
console.log(`\nPhysioCoach is ready:   http://localhost:${APP}`);
for (const address of homeAddresses()) {
  console.log(`On a phone in the same Wi-Fi: http://${address}:${APP}`);
}
console.log('Ctrl+C ends it.\n');

function run(command, ...args) {
  if (spawnSync(command, args, options).status !== 0)
    fail(`This failed: ${command} ${args.join(' ')}`);
}

function start(command, ...args) {
  return spawn(command, args, { ...options, stdio: ['ignore', 'ignore', 'inherit'] });
}

function stop(code) {
  for (const part of parts) {
    // On Windows each part runs inside a shell, and ending the shell would leave the part running.
    if (windows) spawnSync('taskkill', ['/PID', String(part.pid), '/T', '/F'], { stdio: 'ignore' });
    else part.kill();
  }
  process.exit(code);
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

function isUsed(port) {
  return new Promise((done) => {
    const line = connect(port, 'localhost');
    line.once('connect', () => done(!!line.destroy()));
    line.once('error', () => done(false));
  });
}

function wait(ms) {
  return new Promise((done) => setTimeout(done, ms));
}

async function answers() {
  try {
    // The server first: asked through the page, it would print errors until it is awake.
    await fetch(`http://127.0.0.1:${SERVER}/api/health`);
    return (await fetch(`http://localhost:${APP}/api/health`)).ok;
  } catch {
    return false;
  }
}

function homeAddresses() {
  return Object.values(networkInterfaces())
    .flat()
    .filter((each) => each?.family === 'IPv4' && !each.internal)
    .map((each) => each.address);
}
