import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export interface WorktreeInfo {
  worktreePath: string;
  branchName: string;
}

export function isGitRepo(cwd: string): boolean {
  try {
    const out = execFileSync('git', ['rev-parse', '--is-inside-work-tree'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
    return out === 'true';
  } catch {
    return false;
  }
}

export function getGitRoot(cwd: string): string {
  return execFileSync('git', ['rev-parse', '--show-toplevel'], {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

export function createIsolatedWorktree(
  repoCwd: string,
  agentId: string,
  worktreeRootDir: string,
): WorktreeInfo {
  if (!isGitRepo(repoCwd)) {
    throw new Error(
      `Directory "${repoCwd}" is not a Git repository. Write mode requires a Git repository for safe git worktree isolation (or pass allowInPlace: true explicitly).`,
    );
  }

  const gitRoot = getGitRoot(repoCwd);
  fs.mkdirSync(worktreeRootDir, { recursive: true });

  const safeId = agentId.replace(/[^a-zA-Z0-9_-]/g, '');
  const branchName = `agent/${safeId}`;
  const worktreePath = path.join(worktreeRootDir, safeId);

  execFileSync('git', ['worktree', 'add', worktreePath, '-b', branchName], {
    cwd: gitRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  return { worktreePath, branchName };
}

export function removeIsolatedWorktree(
  repoCwd: string,
  worktreePath: string,
  branchName?: string | null,
): void {
  try {
    const gitRoot = isGitRepo(repoCwd) ? getGitRoot(repoCwd) : repoCwd;
    if (fs.existsSync(worktreePath)) {
      execFileSync('git', ['worktree', 'remove', '--force', worktreePath], {
        cwd: gitRoot,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    }
    if (branchName) {
      // Only delete unmerged branch safely with -d; ignore if user already merged or still inspecting
      try {
        execFileSync('git', ['branch', '-d', branchName], {
          cwd: gitRoot,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
        });
      } catch {
        // Keep unmerged branch so work is not lost accidentally
      }
    }
  } catch {
    // Best-effort cleanup
  }
}
