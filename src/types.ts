import type { ChildProcess } from 'node:child_process';

export type ProviderId = 'claude' | 'trae-cli' | 'agy' | 'codex';
export type AgentMode = 'readonly' | 'write';
export type AgentStatus = 'idle' | 'running' | 'done' | 'error' | 'cancelled';

export interface AgentRecord {
  id: string;
  title: string;
  provider: ProviderId;
  model: string | null;
  mode: AgentMode;
  original_cwd: string;
  effective_cwd: string;
  worktree_path: string | null;
  branch_name: string | null;
  cli_session_id: string | null;
  status: AgentStatus;
  last_output: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

export interface MessageRecord {
  id: number;
  agent_id: string;
  role: 'user' | 'assistant' | 'system';
  sender: string | null;
  content: string;
  created_at: string;
}

export interface AdapterRunParams {
  agentId: string;
  cwd: string;
  mode: AgentMode;
  prompt: string;
  model?: string | null;
  effort?: string | null;
  sessionId?: string | null;
  onSessionId?: (sessionId: string) => void;
  onProgress?: (chunk: string) => void;
  onSpawn?: (child: ChildProcess) => void;
}

export interface AdapterRunResult {
  output: string;
  sessionId?: string | null;
}

export interface ProviderAdapter {
  id: ProviderId;
  description: string;
  run(params: AdapterRunParams): Promise<AdapterRunResult>;
}
