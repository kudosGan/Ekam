// Starts the signaling server and the Vite client together. Ctrl+C stops both.
import { spawn } from 'node:child_process';

// `npm run dev:pro` switches the Pro plan features on (see client/src/proplan).
const pro = process.argv.includes('--pro');
const env = pro ? { ...process.env, VITE_PRO_PLAN: '1', PRO_PLAN: '1' } : process.env;
if (pro) console.log('Pro plan features enabled');

const procs = [
  ['server', 'server'],
  ['client', 'client'],
].map(([name, cwd]) => {
  const p = spawn('npm run dev', { cwd, stdio: 'inherit', shell: true, env });
  p.on('exit', (code) => {
    console.log(`[${name}] exited (${code})`);
    stop();
  });
  return p;
});

let stopping = false;
function stop() {
  if (stopping) return;
  stopping = true;
  for (const p of procs) {
    if (process.platform === 'win32') spawn('taskkill', ['/pid', String(p.pid), '/T', '/F'], { stdio: 'ignore' });
    else p.kill();
  }
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
