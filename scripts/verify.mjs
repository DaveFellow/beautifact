// Runs every verify step in parallel and prints a short report.
// The first failing step cancels the others.
// A passing step prints one line. The failing step prints the last lines of its output;
// its full output is in reports/verify/<step>.log.
// Usage: node scripts/verify.mjs
import { Buffer } from 'node:buffer';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';

const STEPS = ['typecheck', 'lint', 'layers', 'secrets', 'test:coverage', 'audit:deps'];
const LOG_DIR = 'reports/verify';
const TAIL_LINES = 40;
const isWindows = process.platform === 'win32';

rmSync(LOG_DIR, { recursive: true, force: true });
mkdirSync(LOG_DIR, { recursive: true });

const running = new Map();
let firstFailure = null;

// Kills a step and every process it started (npm runs the tool as a child).
function cancel(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  try {
    if (isWindows) {
      spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      process.kill(-child.pid, 'SIGTERM');
    }
  } catch {
    // Already gone.
  }
}

function run(step) {
  const started = Date.now();
  return new Promise((resolve) => {
    const child = spawn('npm', ['run', '--silent', step], {
      shell: isWindows,
      detached: !isWindows,
      env: { ...process.env, FORCE_COLOR: '0' },
    });
    running.set(step, child);
    const chunks = [];
    child.stdout.on('data', (chunk) => chunks.push(chunk));
    child.stderr.on('data', (chunk) => chunks.push(chunk));

    let done = false;
    const finish = (code) => {
      if (done) return;
      done = true;
      running.delete(step);
      const output = Buffer.concat(chunks).toString('utf8');
      const log = `${LOG_DIR}/${step.replace(/[^a-z0-9-]/gi, '-')}.log`;
      writeFileSync(log, output);
      const cancelled = firstFailure !== null && firstFailure !== step;
      const status = cancelled ? 'CANCELLED' : code === 0 ? 'PASS' : 'FAIL';
      if (status === 'FAIL' && firstFailure === null) {
        firstFailure = step;
        for (const other of running.values()) cancel(other);
      }
      resolve({ step, status, output, log, seconds: (Date.now() - started) / 1000 });
    };
    child.on('error', (error) => {
      chunks.push(Buffer.from(String(error)));
      finish(1);
    });
    child.on('close', (code) => finish(code ?? 1));
  });
}

// Ctrl+C stops every step, not only this script.
process.on('SIGINT', () => {
  for (const child of running.values()) cancel(child);
  process.exit(130);
});

const results = await Promise.all(STEPS.map(run));

for (const { step, status, seconds } of results) {
  const time = status === 'CANCELLED' ? '' : `  ${seconds.toFixed(1)}s`;
  console.log(`${status.padEnd(9)}  ${step}${time}`);
}

const failed = results.find((result) => result.status === 'FAIL');
if (failed) {
  const lines = failed.output.trimEnd().split('\n');
  const shown = Math.min(TAIL_LINES, lines.length);
  console.log(`\n--- ${failed.step}: last ${shown} of ${lines.length} lines (full log: ${failed.log}) ---`);
  console.log(lines.slice(-TAIL_LINES).join('\n'));
  console.log(`\nVERIFY: FAIL (${failed.step}; the other running steps were cancelled)`);
  process.exit(1);
}

console.log('\nVERIFY: PASS');
process.exit(0);
