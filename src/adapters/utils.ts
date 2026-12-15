import { execFile, execFileSync, spawn, type ChildProcess } from 'node:child_process';

function resolveWindowsCommand(command: string): { cmd: string; useShell: boolean } {
  if (process.platform !== 'win32') {
    return { cmd: command, useShell: false };
  }
  const lower = command.toLowerCase();
  if (lower.endsWith('.exe')) {
    return { cmd: command, useShell: false };
  }
  if (lower.endsWith('.cmd') || lower.endsWith('.bat')) {
    return { cmd: command, useShell: true };
  }
  try {
    const out = execFileSync('where.exe', [command], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const lines = out
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const exe = lines.find((l) => l.toLowerCase().endsWith('.exe'));
    if (exe) return { cmd: exe, useShell: false };
    const cmdShim = lines.find(
      (l) => l.toLowerCase().endsWith('.cmd') || l.toLowerCase().endsWith('.bat'),
    );
    if (cmdShim) return { cmd: cmdShim, useShell: true };
  } catch {
    // fallback
  }
  return { cmd: command, useShell: false };
}

const SAFE_ARG_RE = /^[a-zA-Z0-9._:/@[\]-]+$/;

export function assertSafeCliArg(label: string, value: string): string {
  if (!SAFE_ARG_RE.test(value)) {
    throw new Error(`Invalid characters in ${label}: "${value}"`);
  }
  return value;
}

export function spawnCli(
  command: string,
  args: string[],
  cwd: string,
  extraEnv?: Record<string, string>,
): ChildProcess {
  const { cmd, useShell } = resolveWindowsCommand(command);
  return spawn(cmd, args, {
    cwd,
    env: { ...process.env, ...extraEnv },
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
    shell: useShell,
  });
}

export function killProcessTree(child: ChildProcess): Promise<void> {
  return new Promise((resolve) => {
    if (!child.pid) {
      resolve();
      return;
    }
    if (process.platform === 'win32') {
      execFile('taskkill', ['/pid', String(child.pid), '/T', '/F'], () => resolve());
    } else {
      try {
        child.kill('SIGTERM');
      } catch {
        // ignore
      }
      resolve();
    }
  });
}

export function createLineParser(onLine: (line: string) => void): (chunk: Buffer | string) => void {
  let buffer = '';
  return (chunk: Buffer | string) => {
    buffer += chunk.toString();
    let idx: number;
    while ((idx = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, idx).replace(/\r$/, '');
      buffer = buffer.slice(idx + 1);
      if (line.trim().length > 0) {
        onLine(line);
      }
    }
  };
}

export function extractTextFromJsonEvent(evt: Record<string, unknown>): string | null {
  if (typeof evt.result === 'string' && evt.result.trim()) {
    return evt.result;
  }
  if (typeof evt.text === 'string' && evt.text.trim()) {
    return evt.text;
  }
  const message = evt.message as Record<string, unknown> | undefined;
  if (message && Array.isArray(message.content)) {
    const parts = message.content
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object' && 'text' in item && typeof (item as { text: unknown }).text === 'string') {
          return (item as { text: string }).text;
        }
        return '';
      })
      .filter(Boolean);
    if (parts.length > 0) return parts.join('\n');
  }
  return null;
}
