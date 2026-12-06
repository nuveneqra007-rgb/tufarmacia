#!/usr/bin/env node
/**
 * Arranca apps/api (puerto 4000) y apps/web (puerto 3000) en paralelo sin dependencias externas.
 */
import { spawn } from 'node:child_process';

const services = [
  { name: 'API', color: '\x1b[36m', args: ['run', 'dev:api'] },
  { name: 'WEB', color: '\x1b[32m', args: ['run', 'dev:web'] },
];

const children = [];

for (const svc of services) {
  const child = spawn('npm', svc.args, {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: process.env,
  });
  const prefix = `${svc.color}[${svc.name}]\x1b[0m `;
  child.stdout.on('data', (chunk) => {
    for (const line of chunk.toString().split('\n')) {
      if (line.trim()) process.stdout.write(`${prefix}${line}\n`);
    }
  });
  child.stderr.on('data', (chunk) => {
    for (const line of chunk.toString().split('\n')) {
      if (line.trim()) process.stderr.write(`${prefix}${line}\n`);
    }
  });
  children.push(child);
}

const shutdown = () => {
  for (const child of children) {
    if (!child.killed) child.kill('SIGTERM');
  }
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
