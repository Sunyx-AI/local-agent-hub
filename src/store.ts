import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { AgentMode, AgentRecord, AgentStatus, MessageRecord, ProviderId } from './types.js';

export class HubStore {
  private db: DatabaseSync;

  constructor(dbPath: string) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS agents (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        provider TEXT NOT NULL,
        model TEXT,
        mode TEXT NOT NULL,
        original_cwd TEXT NOT NULL,
        effective_cwd TEXT NOT NULL,
        worktree_path TEXT,
        branch_name TEXT,
        cli_session_id TEXT,
        status TEXT NOT NULL,
        last_output TEXT,
        last_error TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        agent_id TEXT NOT NULL,
        role TEXT NOT NULL,
        sender TEXT,
        content TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (agent_id) REFERENCES agents(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS activity_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        agent_id TEXT NOT NULL,
        text TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (agent_id) REFERENCES agents(id) ON DELETE CASCADE
      );
    `);

    // Smooth migration for existing databases created before the sender column existed
    try {
      this.db.exec('ALTER TABLE messages ADD COLUMN sender TEXT;');
    } catch {
      // Column already exists
    }
  }

  createAgent(input: {
    id: string;
    title: string;
    provider: ProviderId;
    model?: string | null;
    mode: AgentMode;
    originalCwd: string;
    effectiveCwd: string;
    worktreePath?: string | null;
    branchName?: string | null;
  }): AgentRecord {
    const now = new Date().toISOString();
    const stmt = this.db.prepare(`
      INSERT INTO agents (
        id, title, provider, model, mode,
        original_cwd, effective_cwd, worktree_path, branch_name,
        cli_session_id, status, last_output, last_error, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 'running', NULL, NULL, ?, ?)
    `);
    stmt.run(
      input.id,
      input.title,
      input.provider,
      input.model ?? null,
      input.mode,
      input.originalCwd,
      input.effectiveCwd,
      input.worktreePath ?? null,
      input.branchName ?? null,
      now,
      now,
    );
    return this.getAgent(input.id)!;
  }

  getAgent(id: string): AgentRecord | undefined {
    const row = this.db.prepare('SELECT * FROM agents WHERE id = ?').get(id);
    return row as unknown as AgentRecord | undefined;
  }

  listAgents(limit = 50): AgentRecord[] {
    const rows = this.db
      .prepare('SELECT * FROM agents ORDER BY updated_at DESC LIMIT ?')
      .all(limit);
    return rows as unknown as AgentRecord[];
  }

  updateAgent(
    id: string,
    patch: Partial<{
      cli_session_id: string | null;
      status: AgentStatus;
      last_output: string | null;
      last_error: string | null;
      worktree_path: string | null;
      branch_name: string | null;
    }>,
  ): AgentRecord | undefined {
    const sets: string[] = [];
    const values: Array<string | null> = [];

    for (const [key, value] of Object.entries(patch)) {
      if (value !== undefined) {
        sets.push(`${key} = ?`);
        values.push(value);
      }
    }
    sets.push('updated_at = ?');
    values.push(new Date().toISOString());
    values.push(id);

    this.db.prepare(`UPDATE agents SET ${sets.join(', ')} WHERE id = ?`).run(...values);
    return this.getAgent(id);
  }

  deleteAgent(id: string): void {
    this.db.prepare('DELETE FROM agents WHERE id = ?').run(id);
  }

  addMessage(
    agentId: string,
    role: 'user' | 'assistant' | 'system',
    content: string,
    sender?: string | null,
  ): void {
    this.db
      .prepare('INSERT INTO messages (agent_id, role, sender, content, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(agentId, role, sender ?? null, content, new Date().toISOString());
  }

  getMessages(agentId: string, limit = 50): MessageRecord[] {
    const rows = this.db
      .prepare('SELECT * FROM messages WHERE agent_id = ? ORDER BY id DESC LIMIT ?')
      .all(agentId, limit);
    return (rows as unknown as MessageRecord[]).reverse();
  }

  addActivityLog(agentId: string, text: string): void {
    const clean = text.trim();
    if (!clean) return;
    this.db
      .prepare('INSERT INTO activity_logs (agent_id, text, created_at) VALUES (?, ?, ?)')
      .run(agentId, clean, new Date().toISOString());
    // Cap stored activity logs per agent to the latest 200 entries to prevent unbounded DB growth
    this.db
      .prepare(
        `DELETE FROM activity_logs
         WHERE agent_id = ?
           AND id NOT IN (
             SELECT id FROM activity_logs WHERE agent_id = ? ORDER BY id DESC LIMIT 200
           )`,
      )
      .run(agentId, agentId);
  }

  getActivityLogs(agentId: string, limit = 120): Array<{ ts: string; text: string }> {
    const rows = this.db
      .prepare(
        'SELECT created_at AS ts, text FROM activity_logs WHERE agent_id = ? ORDER BY id DESC LIMIT ?',
      )
      .all(agentId, limit);
    return (rows as unknown as Array<{ ts: string; text: string }>).reverse();
  }
}
