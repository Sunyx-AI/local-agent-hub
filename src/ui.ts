export const DASHBOARD_HTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>local-agent-hub · 多 Agent 协同工作台</title>
  <style>
    :root {
      --bg: #08090e;
      --bg-elev: #0f1119;
      --surface: #141722;
      --surface-hover: #1a1e2e;
      --border: rgba(255, 255, 255, 0.08);
      --border-strong: rgba(255, 255, 255, 0.14);
      --text: #eef1f8;
      --text-dim: #9aa3b8;
      --text-faint: #667085;
      --accent: #6c8cff;
      --accent-2: #8b5cf6;
      --accent-soft: rgba(108, 140, 255, 0.14);
      --ok: #22c55e;
      --ok-soft: rgba(34, 197, 94, 0.14);
      --warn: #f59e0b;
      --warn-soft: rgba(245, 158, 11, 0.14);
      --err: #ef4444;
      --err-soft: rgba(239, 68, 68, 0.14);
      --radius: 12px;
      --radius-sm: 8px;
      --mono: "Cascadia Code", "JetBrains Mono", Consolas, monospace;
    }

    * { box-sizing: border-box; }
    html, body { height: 100%; margin: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      background:
        radial-gradient(900px 420px at 15% -10%, rgba(108, 140, 255, 0.12), transparent 60%),
        radial-gradient(700px 380px at 85% -10%, rgba(139, 92, 246, 0.10), transparent 60%),
        var(--bg);
      color: var(--text);
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    /* Scrollbar */
    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.12); border-radius: 99px; }
    ::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.22); }

    /* Top Header */
    header {
      height: 60px;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 22px;
      background: rgba(15, 17, 25, 0.82);
      backdrop-filter: blur(12px);
      border-bottom: 1px solid var(--border);
      gap: 16px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .logo {
      width: 32px;
      height: 32px;
      border-radius: 9px;
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
      display: grid;
      place-items: center;
      box-shadow: 0 4px 16px rgba(108, 140, 255, 0.3);
    }
    .brand-title {
      font-weight: 650;
      font-size: 15px;
      letter-spacing: -0.01em;
    }
    .brand-sub {
      font-size: 11px;
      color: var(--text-faint);
      font-family: var(--mono);
    }

    .header-stats {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .stat-chip {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 5px 11px;
      border-radius: 999px;
      background: var(--surface);
      border: 1px solid var(--border);
      font-size: 12px;
      color: var(--text-dim);
      font-family: var(--mono);
    }
    .dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--text-faint);
    }
    .dot.ok {
      background: var(--ok);
      box-shadow: 0 0 8px rgba(34, 197, 94, 0.7);
      animation: pulse 2.2s infinite;
    }
    .dot.err { background: var(--err); box-shadow: 0 0 8px rgba(239, 68, 68, 0.7); }
    @keyframes pulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.55; transform: scale(0.88); }
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .model-select {
      flex: 1;
      background: var(--bg);
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: 7px;
      padding: 6px 10px;
      font-size: 13px;
      font-family: var(--mono);
      outline: none;
    }
    .model-select:focus { border-color: var(--accent); }

    /* Buttons */
    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      background: var(--surface);
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      padding: 7px 13px;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    button:hover { background: var(--surface-hover); border-color: var(--border-strong); }
    button.primary {
      background: linear-gradient(135deg, var(--accent), #5273f5);
      border-color: rgba(108, 140, 255, 0.5);
      color: #fff;
      box-shadow: 0 2px 12px rgba(108, 140, 255, 0.25);
    }
    button.primary:hover { filter: brightness(1.08); }
    button.ghost { background: transparent; border-color: transparent; color: var(--text-dim); }
    button.ghost:hover { background: var(--surface); color: var(--text); }
    button.danger {
      background: rgba(239, 68, 68, 0.08);
      border-color: rgba(239, 68, 68, 0.28);
      color: #fca5a5;
    }
    button.danger:hover { background: rgba(239, 68, 68, 0.18); border-color: rgba(239, 68, 68, 0.5); }
    button.sm { padding: 5px 10px; font-size: 12px; }

    /* Workspace Layout */
    .workspace {
      flex: 1;
      min-height: 0;
      display: grid;
      grid-template-columns: 340px 1fr;
    }
    @media (max-width: 860px) {
      .workspace { grid-template-columns: 1fr; }
      .header-stats { display: none; }
    }

    /* Left Sidebar */
    .sidebar {
      border-right: 1px solid var(--border);
      background: rgba(15, 17, 25, 0.55);
      display: flex;
      flex-direction: column;
      min-height: 0;
    }
    .sidebar-top {
      padding: 14px;
      border-bottom: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .search-box {
      position: relative;
    }
    .search-box input {
      width: 100%;
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      padding: 8px 10px 8px 32px;
      color: var(--text);
      font-size: 13px;
      outline: none;
      transition: border-color 0.15s;
    }
    .search-box input:focus { border-color: var(--accent); }
    .search-box svg {
      position: absolute;
      left: 10px;
      top: 50%;
      transform: translateY(-50%);
      color: var(--text-faint);
      pointer-events: none;
    }
    .filter-tabs {
      display: flex;
      gap: 6px;
    }
    .filter-tab {
      flex: 1;
      text-align: center;
      padding: 5px 6px;
      border-radius: 7px;
      font-size: 12px;
      color: var(--text-dim);
      background: transparent;
      border: 1px solid transparent;
      cursor: pointer;
    }
    .filter-tab.active {
      background: var(--surface);
      color: var(--text);
      border-color: var(--border);
    }

    .agent-list {
      flex: 1;
      overflow-y: auto;
      padding: 10px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .agent-card {
      padding: 12px;
      border-radius: 10px;
      background: transparent;
      border: 1px solid transparent;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .agent-card:hover { background: rgba(255, 255, 255, 0.03); border-color: var(--border); }
    .agent-card.active {
      background: var(--surface);
      border-color: rgba(108, 140, 255, 0.45);
      box-shadow: 0 4px 18px rgba(0, 0, 0, 0.28);
    }
    .agent-card-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }
    .agent-card-title {
      font-size: 13.5px;
      font-weight: 600;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .agent-card-meta {
      margin-top: 8px;
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
      font-size: 11px;
      color: var(--text-dim);
    }

    /* Badges */
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 7px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 500;
      font-family: var(--mono);
    }
    .badge.done { background: var(--ok-soft); color: #4ade80; }
    .badge.running { background: var(--accent-soft); color: #93b4ff; }
    .badge.error { background: var(--err-soft); color: #f87171; }
    .badge.cancelled { background: var(--warn-soft); color: #fbbf24; }
    .badge.provider { background: rgba(139, 92, 246, 0.16); color: #c4b5fd; }
    .badge.mode-write { background: rgba(245, 158, 11, 0.12); color: #fcd34d; }
    .badge.mode-readonly { background: rgba(255, 255, 255, 0.06); color: var(--text-dim); }
    .badge.branch { background: rgba(34, 197, 94, 0.10); color: #86efac; }

    /* Right Detail Panel */
    .main-pane {
      display: flex;
      flex-direction: column;
      min-height: 0;
      min-width: 0;
      overflow: hidden;
      background: transparent;
    }
    .detail-header {
      padding: 16px 24px;
      border-bottom: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      background: rgba(15, 17, 25, 0.35);
    }
    .detail-title {
      margin: 0;
      font-size: 16px;
      font-weight: 650;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .detail-sub {
      margin-top: 8px;
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      font-size: 12px;
      color: var(--text-dim);
      font-family: var(--mono);
    }
    .detail-actions { display: flex; gap: 8px; flex-shrink: 0; }

    .stream-wrap {
      flex: 1;
      min-height: 0;
      display: flex;
      position: relative;
      overflow: hidden;
    }
    .turn-minimap {
      width: 26px;
      flex-shrink: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 7px;
      padding: 12px 0;
      border-right: 1px solid rgba(255, 255, 255, 0.04);
      background: rgba(15, 17, 25, 0.25);
    }
    .minimap-tick {
      width: 10px;
      height: 3px;
      border-radius: 99px;
      background: rgba(255, 255, 255, 0.22);
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .minimap-tick:hover, .minimap-tick.active {
      width: 16px;
      background: var(--accent);
    }
    .chat-stream {
      flex: 1;
      min-width: 0;
      overflow-y: auto;
      padding: 20px 24px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      scroll-behavior: smooth;
    }
    .sender-tag {
      font-size: 11px;
      color: var(--text-faint);
      font-family: var(--mono);
      margin-bottom: -8px;
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .sender-tag.right { align-self: flex-end; }
    .sender-tag.left { align-self: flex-start; }
    .turn-footer {
      align-self: flex-start;
      font-size: 11px;
      color: var(--text-faint);
      font-family: var(--mono);
      margin-top: -6px;
      display: inline-flex;
      align-items: center;
      gap: 10px;
    }
    .bubble {
      max-width: 86%;
      padding: 12px 16px;
      border-radius: 12px;
      font-size: 13.5px;
      line-height: 1.65;
      word-break: break-word;
      border: 1px solid var(--border);
    }
    .bubble.user {
      align-self: flex-end;
      background: linear-gradient(135deg, rgba(108, 140, 255, 0.18), rgba(139, 92, 246, 0.14));
      border-color: rgba(108, 140, 255, 0.35);
    }
    .bubble.assistant {
      align-self: flex-start;
      background: var(--surface);
      border-color: var(--border);
    }
    .bubble.system {
      align-self: center;
      max-width: 92%;
      background: rgba(239, 68, 68, 0.10);
      border-color: rgba(239, 68, 68, 0.3);
      color: #fecaca;
      font-family: var(--mono);
      font-size: 12px;
      white-space: pre-wrap;
    }
    /* Markdown body typography */
    .md-body > *:first-child { margin-top: 0; }
    .md-body > *:last-child { margin-bottom: 0; }
    .md-body p { margin: 0 0 10px; }
    .md-body h1, .md-body h2, .md-body h3, .md-body h4 {
      margin: 14px 0 8px;
      font-weight: 650;
      color: #f8fafc;
      line-height: 1.35;
    }
    .md-body h1 { font-size: 16.5px; }
    .md-body h2 { font-size: 15px; }
    .md-body h3 { font-size: 14px; }
    .md-body strong { color: #ffffff; font-weight: 650; }
    .md-body em { color: #cbd5e1; }
    .md-body ul, .md-body ol { margin: 6px 0 10px; padding-left: 20px; }
    .md-body li { margin: 4px 0; }
    .md-body code {
      font-family: var(--mono);
      font-size: 12.5px;
      background: rgba(255, 255, 255, 0.08);
      color: #93c5fd;
      padding: 1.5px 5px;
      border-radius: 5px;
    }
    .md-body pre {
      margin: 10px 0;
      padding: 12px 14px;
      background: #090b10;
      border: 1px solid var(--border-strong);
      border-radius: 8px;
      overflow-x: auto;
    }
    .md-body pre code {
      background: transparent;
      color: #e2e8f0;
      padding: 0;
      font-size: 12.5px;
      line-height: 1.55;
    }
    .md-body blockquote {
      margin: 8px 0;
      padding: 6px 12px;
      border-left: 3px solid var(--accent);
      background: rgba(108, 140, 255, 0.08);
      color: var(--text-dim);
      border-radius: 0 6px 6px 0;
    }
    .md-body hr {
      border: none;
      border-top: 1px solid var(--border);
      margin: 12px 0;
    }
    .bubble-head {
      display: flex;
      justify-content: space-between;
      gap: 14px;
      margin-bottom: 6px;
      font-size: 11px;
      color: var(--text-faint);
      font-family: var(--mono);
    }
    .turn-activity {
      align-self: stretch;
      width: 100%;
      background: transparent;
      border: none;
    }
    .turn-activity-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 8px 12px;
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.06);
      font-size: 12.5px;
      font-weight: 500;
      color: var(--text-dim);
      cursor: pointer;
      user-select: none;
      transition: background 0.15s, border-color 0.15s;
    }
    .turn-activity.running .turn-activity-head {
      background: rgba(108, 140, 255, 0.08);
      border-color: rgba(108, 140, 255, 0.25);
      color: #c7d7ff;
    }
    .turn-activity-head:hover {
      background: rgba(255, 255, 255, 0.06);
      border-color: var(--border-strong);
    }
    .turn-chevron {
      display: inline-block;
      transition: transform 0.15s ease;
      font-size: 14px;
      line-height: 1;
      color: var(--text-faint);
    }
    .turn-activity:not(.collapsed) .turn-chevron {
      transform: rotate(90deg);
    }
    .turn-activity.collapsed .turn-activity-body { display: none; }
    .turn-activity-body {
      margin: 6px 0 2px 14px;
      padding: 4px 0 4px 16px;
      border-left: 1px solid rgba(255, 255, 255, 0.10);
      font-size: 12.5px;
      color: var(--text-dim);
      display: flex;
      flex-direction: column;
      gap: 7px;
    }
    .live-line {
      display: flex;
      align-items: baseline;
      gap: 10px;
      min-width: 0;
      line-height: 1.5;
    }
    .live-line span:last-child { min-width: 0; overflow-wrap: anywhere; word-break: break-word; }
    .live-ts { color: var(--text-faint); font-family: var(--mono); font-size: 11px; flex-shrink: 0; }

    .composer {
      padding: 14px 24px 18px;
      border-top: 1px solid var(--border);
      background: rgba(15, 17, 25, 0.65);
    }
    .composer-box {
      display: flex;
      gap: 10px;
      align-items: flex-end;
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 8px 10px;
      transition: border-color 0.15s;
    }
    .composer-box:focus-within { border-color: var(--accent); }
    .composer-box textarea {
      flex: 1;
      background: transparent;
      border: none;
      color: var(--text);
      font-family: inherit;
      font-size: 13.5px;
      resize: none;
      outline: none;
      max-height: 140px;
    }

    /* Empty State */
    .empty-state {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 40px 24px;
      text-align: center;
      color: var(--text-dim);
    }
    .empty-icon {
      width: 56px;
      height: 56px;
      border-radius: 16px;
      background: var(--surface);
      border: 1px solid var(--border);
      display: grid;
      place-items: center;
      margin-bottom: 16px;
      color: var(--accent);
    }
    .empty-state h3 { margin: 0 0 6px; color: var(--text); font-size: 16px; }
    .empty-state p { margin: 0 0 20px; font-size: 13px; max-width: 440px; }
    .prompt-chips {
      display: flex;
      flex-direction: column;
      gap: 8px;
      width: 100%;
      max-width: 520px;
    }
    .prompt-chip {
      text-align: left;
      padding: 10px 14px;
      border-radius: 10px;
      background: var(--surface);
      border: 1px solid var(--border);
      font-size: 12.5px;
      color: var(--text-dim);
      cursor: pointer;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
    }
    .prompt-chip:hover { border-color: var(--accent); color: var(--text); }

    /* Modal */
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.62);
      backdrop-filter: blur(6px);
      display: none;
      align-items: center;
      justify-content: center;
      z-index: 50;
      padding: 20px;
    }
    .modal-backdrop.open { display: flex; }
    .modal {
      width: 100%;
      max-width: 560px;
      background: var(--bg-elev);
      border: 1px solid var(--border-strong);
      border-radius: 14px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
      overflow: hidden;
    }
    .modal-head {
      padding: 16px 20px;
      border-bottom: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .modal-head h3 { margin: 0; font-size: 15px; }
    .modal-body { padding: 18px 20px; display: flex; flex-direction: column; gap: 14px; max-height: 75vh; overflow-y: auto; }
    .modal-foot {
      padding: 12px 20px;
      border-top: 1px solid var(--border);
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
    .field { display: flex; flex-direction: column; gap: 6px; }
    .field label { font-size: 12px; font-weight: 600; color: var(--text-dim); }
    .field input, .field select, .field textarea {
      width: 100%;
      background: var(--bg);
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 8px 10px;
      font-size: 13px;
      font-family: inherit;
      outline: none;
    }
    .field input:focus, .field select:focus, .field textarea:focus { border-color: var(--accent); }
    .field-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .model-item {
      padding: 12px;
      border-radius: 10px;
      background: var(--surface);
      border: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .model-item-top { display: flex; justify-content: space-between; align-items: center; }
    .model-item-row { display: flex; gap: 8px; }
    .model-item-row input {
      flex: 1;
      background: var(--bg);
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: 7px;
      padding: 6px 10px;
      font-size: 13px;
      font-family: var(--mono);
    }

    /* Toast */
    .toast {
      position: fixed;
      right: 22px;
      bottom: 22px;
      background: var(--surface);
      border: 1px solid var(--accent);
      color: var(--text);
      padding: 10px 16px;
      border-radius: 10px;
      font-size: 13px;
      box-shadow: 0 10px 30px rgba(0,0,0,0.45);
      opacity: 0;
      transform: translateY(8px);
      pointer-events: none;
      transition: all 0.2s ease;
      z-index: 100;
    }
    .toast.show { opacity: 1; transform: translateY(0); }
  </style>
</head>
<body>
  <header>
    <div class="brand">
      <div class="logo">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="5" r="3"/><circle cx="5" cy="19" r="3"/><circle cx="19" cy="19" r="3"/>
          <path d="M12 8v4m0 0-5 4m5-4 5 4"/>
        </svg>
      </div>
      <div>
        <div class="brand-title">local-agent-hub</div>
        <div class="brand-sub">127.0.0.1 · 零公网暴露本地协同底座</div>
      </div>
    </div>

    <div class="header-stats">
      <div class="stat-chip"><span id="health-dot" class="dot"></span><span id="health-text">连接中...</span></div>
      <div class="stat-chip" id="concurrency-chip">并发 0/6</div>
    </div>

    <div class="header-actions">
      <button class="primary" onclick="openCreateModal()">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 5v14M5 12h14"/></svg>
        新建子 Agent
      </button>
      <button onclick="openModelsModal()">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
        模型配置
      </button>
      <button class="danger" onclick="shutdownDaemon()">停止守护进程</button>
    </div>
  </header>

  <div class="workspace">
    <aside class="sidebar">
      <div class="sidebar-top">
        <div class="search-box">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          <input id="search-input" type="text" placeholder="搜索标题、Provider 或分支..." oninput="renderAgentList()" />
        </div>
        <div class="filter-tabs">
          <div class="filter-tab active" data-filter="all" onclick="setFilter('all', this)">全部</div>
          <div class="filter-tab" data-filter="running" onclick="setFilter('running', this)">运行中</div>
          <div class="filter-tab" data-filter="done" onclick="setFilter('done', this)">已完成</div>
          <div class="filter-tab" data-filter="error" onclick="setFilter('error', this)">异常</div>
        </div>
      </div>
      <div id="agent-list" class="agent-list"></div>
    </aside>

    <section class="main-pane" id="main-pane">
      <div id="empty-state" class="empty-state">
        <div class="empty-icon">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>
          </svg>
        </div>
        <h3>等待子 Agent 加入协作</h3>
        <p>你可以点右上角「新建子 Agent」直接测试，或直接在 agy 对话中下达协作指令，子 Agent 会实时出现在这里。</p>
        <div class="prompt-chips">
          <div class="prompt-chip" onclick="copyText('用 local-agent-hub 拉起一个 codex 子 Agent，用 readonly 模式帮我总结当前目录结构并汇报。')">
            <span>“用 local-agent-hub 拉起一个 codex，用 readonly 模式总结项目结构”</span>
            <span class="badge mode-readonly">复制</span>
          </div>
          <div class="prompt-chip" onclick="copyText('用 local-agent-hub 并行派活：让 trae-cli 在独立分支实现功能，让 claude 用 readonly 模式审查代码。')">
            <span>“并行派活：trae-cli 独立分支写代码 + claude 只读审查”</span>
            <span class="badge mode-readonly">复制</span>
          </div>
        </div>
      </div>

      <div id="detail-view" style="display:none; flex:1; flex-direction:column; min-height:0;">
        <div class="detail-header">
          <div>
            <h2 class="detail-title">
              <span id="detail-title"></span>
              <span id="detail-status-badge"></span>
            </h2>
            <div id="detail-meta" class="detail-sub"></div>
          </div>
          <div id="detail-actions" class="detail-actions"></div>
        </div>
        <div class="stream-wrap">
          <div id="turn-minimap" class="turn-minimap" title="点击快速跳转到对应轮次"></div>
          <div id="chat-stream" class="chat-stream"></div>
        </div>
        <div class="composer" id="composer">
          <div class="composer-box">
            <textarea id="followup-input" rows="2" placeholder="输入追问或返工意见，延续当前 Session 上下文... (Ctrl + Enter 发送)" onkeydown="handleComposerKey(event)"></textarea>
            <button class="primary sm" onclick="sendFollowup()">发送</button>
          </div>
        </div>
      </div>
    </section>
  </div>

  <!-- Models Modal -->
  <div id="models-modal" class="modal-backdrop" onclick="if(event.target===this) closeModal('models-modal')">
    <div class="modal">
      <div class="modal-head">
        <h3>独立持久化模型配置</h3>
        <div style="display:flex; gap:6px; align-items:center;">
          <button class="sm" onclick="openModelsModal(true)">重新探测模型</button>
          <button class="ghost sm" onclick="closeModal('models-modal')">✕</button>
        </div>
      </div>
      <div class="modal-body">
        <div style="font-size:12px; color:var(--text-dim);">
          配置保存在 <code id="config-path" style="color:var(--text); font-family:var(--mono);">~/.local-agent-hub/config.json</code>，热生效且绝不修改 Claude Code / Codex 原生配置。留空表示沿用原 CLI 默认模型。
        </div>
        <div id="models-list" style="display:flex; flex-direction:column; gap:10px;"></div>
      </div>
      <div class="modal-foot">
        <button onclick="closeModal('models-modal')">完成</button>
      </div>
    </div>
  </div>

  <!-- Create Agent Modal -->
  <div id="create-modal" class="modal-backdrop" onclick="if(event.target===this) closeModal('create-modal')">
    <div class="modal">
      <div class="modal-head">
        <h3>新建子 Agent 任务</h3>
        <button class="ghost sm" onclick="closeModal('create-modal')">✕</button>
      </div>
      <div class="modal-body">
        <div class="field">
          <label>任务标题</label>
          <input id="new-title" type="text" placeholder="例如：分析项目架构 / 编写单元测试" />
        </div>
        <div class="field-row">
          <div class="field">
            <label>Provider（自动检测本机安装状态）</label>
            <select id="new-provider" onchange="onCreateProviderChange()"></select>
          </div>
          <div class="field">
            <label>权限模式</label>
            <select id="new-mode">
              <option value="readonly">readonly（只读安全）</option>
              <option value="write">write（自动 git worktree 隔离）</option>
            </select>
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label>模型（自动扫描可选，或手动输入）</label>
            <input id="new-model" list="new-model-datalist" type="text" placeholder="留空 = 使用默认模型" />
            <datalist id="new-model-datalist"></datalist>
          </div>
          <div class="field">
            <label>思考程度（自动探测可选）</label>
            <select id="new-effort">
              <option value="">沿用默认</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label>工作目录（绝对路径）</label>
          <input id="new-cwd" type="text" placeholder="例如 /Users/you/project 或 D:\\my-project" />
        </div>
        <div class="field">
          <label>初始 Prompt</label>
          <textarea id="new-prompt" rows="3" placeholder="告诉子 Agent 要做什么..."></textarea>
        </div>
      </div>
      <div class="modal-foot">
        <button onclick="closeModal('create-modal')">取消</button>
        <button class="primary" onclick="createAgentFromUI()">立即启动</button>
      </div>
    </div>
  </div>

  <!-- Auth Token Modal -->
  <div id="auth-modal" class="modal-backdrop">
    <div class="modal" style="max-width:460px;">
      <div class="modal-head">
        <h3>本地访问令牌解锁</h3>
      </div>
      <div class="modal-body">
        <div style="font-size:12.5px; color:var(--text-dim); line-height:1.6;">
          为防止本机其他进程窃取权限，首页不再内嵌令牌。<br/>
          推荐在终端直接运行 <code style="color:var(--text); font-family:var(--mono);">agent-hub-daemon open</code> 一键免密打开；或将 <code style="color:var(--text); font-family:var(--mono);">~/.local-agent-hub/auth.token</code> 内容粘贴到下方：
        </div>
        <div class="field">
          <label>X-Hub-Token</label>
          <input id="auth-token-input" type="password" placeholder="粘贴 ~/.local-agent-hub/auth.token 中的令牌" onkeydown="if(event.key==='Enter') saveAuthToken()" />
        </div>
      </div>
      <div class="modal-foot">
        <button class="primary" onclick="saveAuthToken()">解锁看板</button>
      </div>
    </div>
  </div>

  <div id="toast" class="toast"></div>

  <script>
    const TOKEN_STORAGE_KEY = 'local_agent_hub_token';
    const COLLAPSED_STORAGE_KEY = 'local_agent_hub_live_collapsed';

    function initTokenFromHash() {
      const hash = window.location.hash || '';
      const m = hash.match(/token=([^&]+)/);
      if (m && m[1]) {
        const t = decodeURIComponent(m[1]).trim();
        if (t) {
          localStorage.setItem(TOKEN_STORAGE_KEY, t);
          history.replaceState(null, '', window.location.pathname + window.location.search);
          return t;
        }
      }
      return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
    }

    let HUB_TOKEN = initTokenFromHash();
    let allAgents = [];
    let cachedProviders = [];
    let selectedAgentId = null;
    let currentFilter = 'all';
    let lastStreamSignature = '';
    const liveCollapsedByAgent = (() => {
      try { return JSON.parse(localStorage.getItem(COLLAPSED_STORAGE_KEY) || '{}') || {}; }
      catch { return {}; }
    })();

    function saveAuthToken() {
      const val = document.getElementById('auth-token-input').value.trim();
      if (!val) { showToast('请输入令牌'); return; }
      HUB_TOKEN = val;
      localStorage.setItem(TOKEN_STORAGE_KEY, val);
      closeModal('auth-modal');
      refreshAll();
    }

    async function apiFetch(url, options = {}) {
      const headers = Object.assign({ 'X-Hub-Token': HUB_TOKEN }, options.headers || {});
      const res = await fetch(url, Object.assign({}, options, { headers }));
      if (res.status === 401) {
        openModal('auth-modal');
      }
      return res;
    }

    function toggleTurnActivity(turnKey) {
      const el = document.getElementById('turn-act-' + turnKey);
      if (!el) return;
      const nowCollapsed = !el.classList.contains('collapsed');
      liveCollapsedByAgent[turnKey] = nowCollapsed;
      try { localStorage.setItem(COLLAPSED_STORAGE_KEY, JSON.stringify(liveCollapsedByAgent)); } catch {}
      el.classList.toggle('collapsed', nowCollapsed);
    }

    function showToast(msg) {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.classList.add('show');
      clearTimeout(el._t);
      el._t = setTimeout(() => el.classList.remove('show'), 2400);
    }

    function escapeHtml(s) {
      return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function formatInlineMd(text) {
      let s = escapeHtml(text);
      // Inline code first so markdown inside backticks isn't parsed
      const codeSpans = [];
      s = s.replace(/\`([^\`]+)\`/g, (_, code) => {
        const idx = codeSpans.length;
        codeSpans.push('<code>' + code + '</code>');
        return '@@CODE_' + idx + '@@';
      });
      s = s.replace(/\\*\\*([^\\*]+)\\*\\*/g, '<strong>$1</strong>');
      s = s.replace(/(^|[^\\*])\\*([^\\*\\n]+)\\*(?!\\*)/g, '$1<em>$2</em>');
      s = s.replace(/@@CODE_(\\d+)@@/g, (_, i) => codeSpans[Number(i)]);
      return s;
    }

    function renderMarkdown(raw) {
      const text = String(raw ?? '').replace(/\\r\\n/g, '\\n');
      const codeBlocks = [];
      // Extract fenced code blocks first
      const stripped = text.replace(/\`\`\`([a-zA-Z0-9_-]*)\\n([\\s\\S]*?)\`\`\`/g, (_, _lang, code) => {
        const idx = codeBlocks.length;
        codeBlocks.push('<pre><code>' + escapeHtml(code.replace(/\\n$/, '')) + '</code></pre>');
        return '\\n@@BLOCK_' + idx + '@@\\n';
      });

      const lines = stripped.split('\\n');
      const out = [];
      let inUl = false;
      let inOl = false;

      const closeLists = () => {
        if (inUl) { out.push('</ul>'); inUl = false; }
        if (inOl) { out.push('</ol>'); inOl = false; }
      };

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) {
          closeLists();
          continue;
        }
        const blockMatch = trimmed.match(/^@@BLOCK_(\\d+)@@$/);
        if (blockMatch) {
          closeLists();
          out.push(codeBlocks[Number(blockMatch[1])]);
          continue;
        }
        if (/^(-{3,}|\\*{3,})$/.test(trimmed)) {
          closeLists();
          out.push('<hr/>');
          continue;
        }
        const hMatch = trimmed.match(/^(#{1,4})\\s+(.*)$/);
        if (hMatch) {
          closeLists();
          const lvl = hMatch[1].length;
          out.push('<h' + lvl + '>' + formatInlineMd(hMatch[2]) + '</h' + lvl + '>');
          continue;
        }
        const bqMatch = trimmed.match(/^>\\s?(.*)$/);
        if (bqMatch) {
          closeLists();
          out.push('<blockquote>' + formatInlineMd(bqMatch[1]) + '</blockquote>');
          continue;
        }
        const ulMatch = trimmed.match(/^[-*]\\s+(.*)$/);
        if (ulMatch) {
          if (inOl) { out.push('</ol>'); inOl = false; }
          if (!inUl) { out.push('<ul>'); inUl = true; }
          out.push('<li>' + formatInlineMd(ulMatch[1]) + '</li>');
          continue;
        }
        const olMatch = trimmed.match(/^\\d+\\.\\s+(.*)$/);
        if (olMatch) {
          if (inUl) { out.push('</ul>'); inUl = false; }
          if (!inOl) { out.push('<ol>'); inOl = true; }
          out.push('<li>' + formatInlineMd(olMatch[1]) + '</li>');
          continue;
        }
        closeLists();
        out.push('<p>' + formatInlineMd(line) + '</p>');
      }
      closeLists();
      return '<div class="md-body">' + out.join('') + '</div>';
    }

    function copyText(text) {
      navigator.clipboard?.writeText(text).then(() => showToast('已复制到剪贴板'));
    }

    function openModal(id) { document.getElementById(id).classList.add('open'); }
    function closeModal(id) { document.getElementById(id).classList.remove('open'); }

    function setFilter(filter, el) {
      currentFilter = filter;
      document.querySelectorAll('.filter-tab').forEach((t) => t.classList.remove('active'));
      el.classList.add('active');
      renderAgentList();
    }

    function formatClock(iso) {
      if (!iso) return '';
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return String(iso).slice(11, 19);
      return d.toLocaleTimeString('zh-CN', { hour12: false });
    }

    function formatTime(iso) {
      if (!iso) return '';
      const diff = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
      if (diff < 60) return diff + 's 前';
      if (diff < 3600) return Math.floor(diff / 60) + 'm 前';
      if (diff < 86400) return Math.floor(diff / 3600) + 'h 前';
      return iso.slice(5, 16).replace('T', ' ');
    }

    async function loadHealth() {
      const dot = document.getElementById('health-dot');
      const txt = document.getElementById('health-text');
      const conc = document.getElementById('concurrency-chip');
      try {
        const res = await fetch('/health');
        const h = await res.json();
        dot.className = 'dot ok';
        txt.textContent = 'PID ' + h.pid;
        conc.textContent = '并发 ' + h.runningCount + '/' + h.maxConcurrency;
      } catch {
        dot.className = 'dot err';
        txt.textContent = '守护进程已停止';
      }
    }

    async function fetchProviders(refresh = false) {
      const res = await apiFetch('/providers' + (refresh ? '?refresh=true' : ''));
      const data = await res.json();
      cachedProviders = data.providers || [];
      return data;
    }

    async function openCreateModal() {
      await fetchProviders();
      const sel = document.getElementById('new-provider');
      const sorted = [...cachedProviders].sort((a, b) => Number(b.available) - Number(a.available));
      sel.innerHTML = sorted.map((p) =>
        '<option value="' + escapeHtml(p.id) + '">' +
          escapeHtml(p.id) + (p.available ? ' (本机可用)' : ' (未安装)') +
        '</option>'
      ).join('');
      onCreateProviderChange();
      openModal('create-modal');
    }

    function onCreateProviderChange() {
      const pid = document.getElementById('new-provider').value;
      const p = cachedProviders.find((x) => x.id === pid);
      const dl = document.getElementById('new-model-datalist');
      const input = document.getElementById('new-model');
      const effortSel = document.getElementById('new-effort');
      const models = (p && p.availableModels) ? p.availableModels : [];
      const efforts = (p && p.availableEfforts) ? p.availableEfforts : [];
      dl.innerHTML = models.map((m) => '<option value="' + escapeHtml(m) + '"></option>').join('');
      input.value = (p && p.configuredDefaultModel) ? p.configuredDefaultModel : '';
      input.placeholder = models.length > 0
        ? '点击下拉选择（已发现 ' + models.length + ' 个模型），或留空用默认'
        : '留空 = 沿用原 CLI 默认，或手动输入模型名';
      const curEffort = (p && p.configuredDefaultEffort) ? p.configuredDefaultEffort : '';
      effortSel.innerHTML = ['<option value="">沿用默认</option>']
        .concat(efforts.map((e) => '<option value="' + escapeHtml(e) + '"' + (curEffort === e ? ' selected' : '') + '>' + escapeHtml(e) + '</option>'))
        .join('');
    }

    async function openModelsModal(forceRefresh = false) {
      openModal('models-modal');
      const list = document.getElementById('models-list');
      if (forceRefresh) {
        list.innerHTML = '<div style="padding:18px; text-align:center; color:var(--text-dim); font-size:13px;">正在实时探测本机 CLI 与 ACP 可用模型...</div>';
      }
      const data = await fetchProviders(forceRefresh);
      document.getElementById('config-path').textContent = data.configPath || '';
      list.innerHTML = (data.providers || []).map((p) => {
        const val = p.configuredDefaultModel || '';
        const effVal = p.configuredDefaultEffort || '';
        const models = p.availableModels || [];
        const efforts = p.availableEfforts || [];
        const statusBadge = p.available
          ? '<span class="badge done">本机可用</span>'
          : '<span class="badge mode-readonly">未安装</span>';
        const hasDropdown = models.length > 0;
        const isCustom = val && !models.includes(val);
        const options = ['<option value="">沿用原 CLI 默认</option>']
          .concat(models.map((m) => '<option value="' + escapeHtml(m) + '"' + (val === m ? ' selected' : '') + '>' + escapeHtml(m) + '</option>'))
          .concat(isCustom ? ['<option value="' + escapeHtml(val) + '" selected>' + escapeHtml(val) + ' (自定义)</option>'] : [])
          .concat(['<option value="__custom__">手动输入其他模型...</option>'])
          .join('');
        const effortSelect = efforts.length > 0
          ? '<select id="eff-' + escapeHtml(p.id) + '" class="model-select" style="flex:0 0 120px;" title="思考程度">' +
              ['<option value="">思考: 默认</option>']
                .concat(efforts.map((e) => '<option value="' + escapeHtml(e) + '"' + (effVal === e ? ' selected' : '') + '>思考: ' + escapeHtml(e) + '</option>'))
                .join('') +
            '</select>'
          : '';
        const summary = val || effVal
          ? '独立覆盖：' + (val || '默认模型') + (effVal ? ' · 思考 ' + effVal : '')
          : '跟随原 CLI 默认';

        return '<div class="model-item">' +
          '<div class="model-item-top">' +
            '<div style="display:flex; align-items:center; gap:8px;">' +
              '<span class="badge provider">' + escapeHtml(p.id) + '</span>' +
              statusBadge +
            '</div>' +
            '<span style="font-size:11px; color:var(--text-faint);">' + escapeHtml(summary) + '</span>' +
          '</div>' +
          '<div style="font-size:12px; color:var(--text-dim);">' + escapeHtml(p.description) + '</div>' +
          (p.binaryPath ? '<div style="font-size:11px; color:var(--text-faint); font-family:var(--mono); overflow:hidden; text-overflow:ellipsis;">' + escapeHtml(p.binaryPath) + '</div>' : '') +
          '<div class="model-item-row">' +
            (hasDropdown
              ? '<select id="sel-' + escapeHtml(p.id) + '" class="model-select" onchange="onModelSelectChange(\\'' + escapeHtml(p.id) + '\\')">' + options + '</select>'
              : '') +
            '<input id="cfg-' + escapeHtml(p.id) + '" type="text" value="' + escapeHtml(val) + '" placeholder="留空 = 沿用原 CLI 默认" style="' + (hasDropdown ? 'display:none;' : '') + '" />' +
            effortSelect +
            '<button class="primary sm" onclick="saveModel(\\'' + escapeHtml(p.id) + '\\')">保存</button>' +
          '</div>' +
        '</div>';
      }).join('');
    }

    function onModelSelectChange(provider) {
      const sel = document.getElementById('sel-' + provider);
      const inp = document.getElementById('cfg-' + provider);
      if (sel.value === '__custom__') {
        sel.style.display = 'none';
        inp.style.display = 'block';
        inp.focus();
      } else {
        inp.value = sel.value;
      }
    }

    async function saveModel(provider) {
      const sel = document.getElementById('sel-' + provider);
      const inp = document.getElementById('cfg-' + provider);
      const eff = document.getElementById('eff-' + provider);
      let val = inp ? inp.value.trim() : '';
      if (sel && sel.style.display !== 'none' && sel.value !== '__custom__') {
        val = sel.value.trim();
      }
      const effortVal = eff ? eff.value.trim() : undefined;
      const body = { provider, model: val || null };
      if (effortVal !== undefined) body.effort = effortVal || null;
      const res = await apiFetch('/config/model', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        showToast('已保存 ' + provider + '：' + (val || '默认模型') + (effortVal ? ' / 思考 ' + effortVal : ''));
        openModelsModal(false);
      } else {
        showToast('保存失败');
      }
    }

    async function createAgentFromUI() {
      const title = document.getElementById('new-title').value.trim() || '看板任务';
      const provider = document.getElementById('new-provider').value;
      const mode = document.getElementById('new-mode').value;
      const cwd = document.getElementById('new-cwd').value.trim();
      const model = document.getElementById('new-model').value.trim();
      const effort = document.getElementById('new-effort').value.trim();
      const prompt = document.getElementById('new-prompt').value.trim();
      if (!cwd || !prompt) {
        showToast('请填写工作目录和 Prompt');
        return;
      }
      const body = { title, provider, mode, cwd, prompt, sender: '看板用户' };
      if (model) body.model = model;
      if (effort) body.effort = effort;
      const res = await apiFetch('/agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('启动失败：' + (data.error || res.status));
        return;
      }
      closeModal('create-modal');
      document.getElementById('new-prompt').value = '';
      selectedAgentId = data.agent.id;
      showToast('已拉起 ' + provider + ' 子 Agent');
      await refreshAll();
    }

    async function loadAgents() {
      try {
        const res = await apiFetch('/agents');
        const data = await res.json();
        allAgents = data.agents || [];
        renderAgentList();
        if (selectedAgentId) {
          const exists = allAgents.some((a) => a.id === selectedAgentId);
          if (exists) await loadAgentDetail(selectedAgentId);
          else { selectedAgentId = null; showEmpty(); }
        } else if (allAgents.length > 0) {
          selectedAgentId = allAgents[0].id;
          renderAgentList();
          await loadAgentDetail(selectedAgentId);
        } else {
          showEmpty();
        }
      } catch {}
    }

    function showEmpty() {
      document.getElementById('empty-state').style.display = 'flex';
      document.getElementById('detail-view').style.display = 'none';
    }

    function renderAgentList() {
      const q = document.getElementById('search-input').value.trim().toLowerCase();
      const filtered = allAgents.filter((a) => {
        if (currentFilter !== 'all' && a.status !== currentFilter) return false;
        if (!q) return true;
        return (a.title + ' ' + a.provider + ' ' + (a.branch_name || '') + ' ' + (a.model || '')).toLowerCase().includes(q);
      });
      const listEl = document.getElementById('agent-list');
      if (filtered.length === 0) {
        listEl.innerHTML = '<div style="padding:24px 12px; text-align:center; color:var(--text-faint); font-size:12.5px;">暂无匹配的子 Agent</div>';
        return;
      }
      listEl.innerHTML = filtered.map((a) => {
        const active = a.id === selectedAgentId ? ' active' : '';
        return '<div class="agent-card' + active + '" onclick="selectAgent(\\'' + escapeHtml(a.id) + '\\')">' +
          '<div class="agent-card-top">' +
            '<span class="agent-card-title">' + escapeHtml(a.title) + '</span>' +
            '<span class="badge ' + escapeHtml(a.status) + '">' + escapeHtml(a.status) + '</span>' +
          '</div>' +
          '<div class="agent-card-meta">' +
            '<span class="badge provider">' + escapeHtml(a.provider) + '</span>' +
            '<span class="badge mode-' + escapeHtml(a.mode) + '">' + escapeHtml(a.mode) + '</span>' +
            (a.branch_name ? '<span class="badge branch">' + escapeHtml(a.branch_name) + '</span>' : '') +
            '<span style="margin-left:auto; color:var(--text-faint);">' + formatTime(a.updated_at) + '</span>' +
          '</div>' +
        '</div>';
      }).join('');
    }

    async function selectAgent(id) {
      selectedAgentId = id;
      lastStreamSignature = '';
      renderAgentList();
      await loadAgentDetail(id);
    }

    function summarizeTurnActions(turnLogs) {
      let reads = 0, searches = 0, cmds = 0, edits = 0, tools = 0;
      for (const l of turnLogs) {
        const t = l.text || '';
        if (t.startsWith('📖')) reads++;
        else if (t.startsWith('🔍')) searches++;
        else if (t.startsWith('▶') || t.startsWith('🌿')) cmds++;
        else if (t.startsWith('✎')) edits++;
        else if (t.startsWith('🔧')) tools++;
      }
      const parts = [];
      if (reads) parts.push('读取了 ' + reads + ' 次文件');
      if (searches) parts.push('搜索了 ' + searches + ' 次');
      if (edits) parts.push('修改了 ' + edits + ' 次文件');
      if (cmds) parts.push('运行了 ' + cmds + ' 个命令');
      if (tools) parts.push('调用了 ' + tools + ' 个工具');
      return parts.length > 0 ? parts.join(' · ') : '执行了 ' + turnLogs.length + ' 步';
    }

    function formatDuration(startIso, endIso) {
      const s = new Date(startIso || 0).getTime();
      const e = new Date(endIso || 0).getTime();
      if (!s || !e || e < s) return '';
      const sec = Math.max(1, Math.round((e - s) / 1000));
      if (sec < 60) return sec + 's';
      return Math.floor(sec / 60) + 'm ' + (sec % 60) + 's';
    }

    function jumpToTurn(msgId) {
      const el = document.getElementById('msg-' + msgId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    async function loadAgentDetail(id) {
      const res = await apiFetch('/agents/' + encodeURIComponent(id));
      if (!res.ok) return;
      const { agent, messages, liveLogs } = await res.json();
      document.getElementById('empty-state').style.display = 'none';
      document.getElementById('detail-view').style.display = 'flex';

      document.getElementById('detail-title').textContent = agent.title;
      document.getElementById('detail-status-badge').innerHTML =
        '<span class="badge ' + escapeHtml(agent.status) + '">' + escapeHtml(agent.status) + '</span>';

      document.getElementById('detail-meta').innerHTML =
        '<span class="badge provider">' + escapeHtml(agent.provider) + (agent.model ? ' / ' + escapeHtml(agent.model) : '') + '</span>' +
        '<span class="badge mode-' + escapeHtml(agent.mode) + '">' + escapeHtml(agent.mode) + '</span>' +
        (agent.branch_name ? '<span class="badge branch" style="cursor:pointer;" onclick="copyText(\\'' + escapeHtml(agent.branch_name) + '\\')" title="点击复制分支名">' + escapeHtml(agent.branch_name) + '</span>' : '') +
        '<span>' + escapeHtml(agent.effective_cwd) + '</span>';

      const btns = [];
      if (agent.status === 'running') {
        btns.push('<button class="danger sm" onclick="cancelAgent(\\'' + escapeHtml(agent.id) + '\\')">中止</button>');
      }
      btns.push('<button class="danger sm" onclick="deleteAgent(\\'' + escapeHtml(agent.id) + '\\', true)">删除并清理</button>');
      document.getElementById('detail-actions').innerHTML = btns.join('');

      const stream = document.getElementById('chat-stream');
      const msgs = messages || [];
      const logs = liveLogs || [];
      const lastMsgId = msgs.length > 0 ? msgs[msgs.length - 1].id : 0;
      const lastLogTs = logs.length > 0 ? logs[logs.length - 1].ts : '';
      const sig = agent.id + '|' + agent.status + '|' + msgs.length + '|' + lastMsgId + '|' + logs.length + '|' + lastLogTs;

      document.getElementById('composer').style.display = agent.status === 'running' ? 'none' : 'block';
      if (sig === lastStreamSignature && agent.status !== 'running') {
        return;
      }

      const prevScrollTop = stream.scrollTop;
      const nearBottom = stream.scrollHeight - stream.scrollTop - stream.clientHeight < 60;
      lastStreamSignature = sig;

      // Map each activity log to the user turn it belongs to based on timestamp
      const userIndices = [];
      for (let i = 0; i < msgs.length; i++) {
        if (msgs[i].role === 'user') userIndices.push(i);
      }
      const logsByUserIdx = {};
      for (const log of logs) {
        const t = new Date(log.ts || 0).getTime();
        let owner = userIndices.length > 0 ? userIndices[0] : -1;
        for (const ui of userIndices) {
          const ut = new Date(msgs[ui].created_at || 0).getTime();
          if (t >= ut - 2000) owner = ui;
        }
        if (owner >= 0) {
          (logsByUserIdx[owner] = logsByUserIdx[owner] || []).push(log);
        }
      }

      const lastUserIdx = userIndices.length > 0 ? userIndices[userIndices.length - 1] : -1;
      const htmlParts = [];
      const minimapParts = [];
      let turnNo = 0;

      for (let i = 0; i < msgs.length; i++) {
        const m = msgs[i];
        if (m.role === 'user') {
          turnNo++;
          const senderName = m.sender || '主 Agent';
          const shortPrompt = String(m.content || '').replace(/\s+/g, ' ').slice(0, 40);
          minimapParts.push(
            '<div class="minimap-tick' + (i === lastUserIdx ? ' active' : '') + '" onclick="jumpToTurn(' + m.id + ')" title="第 ' + turnNo + ' 轮 · ' + escapeHtml(senderName) + ': ' + escapeHtml(shortPrompt) + '"></div>'
          );
          htmlParts.push(
            '<div id="msg-' + m.id + '" class="sender-tag right">↗ 由 ' + escapeHtml(senderName) + ' 发送 · ' + formatTime(m.created_at) + '</div>'
          );
        } else if (m.role === 'assistant') {
          const responder = m.sender || (agent.provider + (agent.model ? '/' + agent.model : ''));
          htmlParts.push(
            '<div class="sender-tag left">✦ ' + escapeHtml(responder) + ' 回复 · ' + formatTime(m.created_at) + '</div>'
          );
        }

        htmlParts.push(
          '<div class="bubble ' + escapeHtml(m.role) + '">' +
            (m.role === 'system' ? escapeHtml(m.content) : renderMarkdown(m.content)) +
          '</div>'
        );

        if (m.role === 'assistant' && i > 0) {
          // Find preceding user message for elapsed duration
          let prevUser = null;
          for (let j = i - 1; j >= 0; j--) {
            if (msgs[j].role === 'user') { prevUser = msgs[j]; break; }
          }
          if (prevUser) {
            const dur = formatDuration(prevUser.created_at, m.created_at);
            if (dur) {
              htmlParts.push('<div class="turn-footer"><span>⏱ 工作了 ' + escapeHtml(dur) + '</span></div>');
            }
          }
        }

        if (m.role === 'user') {
          const turnLogs = logsByUserIdx[i] || [];
          if (turnLogs.length > 0) {
            const isActiveTurn = agent.status === 'running' && i === lastUserIdx;
            const turnKey = agent.id + '_' + m.id;
            const userPref = liveCollapsedByAgent[turnKey];
            const collapsed = userPref !== undefined ? userPref : true;
            const summary = summarizeTurnActions(turnLogs);
            const dur = isActiveTurn
              ? formatDuration(turnLogs[0].ts, new Date().toISOString())
              : formatDuration(turnLogs[0].ts, turnLogs[turnLogs.length - 1].ts);
            htmlParts.push(
              '<div id="turn-act-' + escapeHtml(turnKey) + '" class="turn-activity' + (isActiveTurn ? ' running' : '') + (collapsed ? ' collapsed' : '') + '">' +
                '<div class="turn-activity-head" onclick="toggleTurnActivity(\\'' + escapeHtml(turnKey) + '\\')">' +
                  '<span style="display:flex; align-items:center; gap:8px; min-width:0;">' +
                    '<span class="dot' + (isActiveTurn ? ' ok' : '') + '"></span>' +
                    '<span>' + (isActiveTurn ? '正在执行 · ' : '') + escapeHtml(summary) + '</span>' +
                    (dur ? '<span style="color:var(--text-faint); font-family:var(--mono); font-size:11.5px;">' + escapeHtml(dur) + '</span>' : '') +
                  '</span>' +
                  '<span style="display:flex; align-items:center; gap:8px; flex-shrink:0;">' +
                    '<span style="color:var(--text-faint); font-family:var(--mono); font-size:11px;">' + turnLogs.length + ' 步</span>' +
                    '<span class="turn-chevron">›</span>' +
                  '</span>' +
                '</div>' +
                '<div class="turn-activity-body">' +
                  turnLogs.map((l) =>
                    '<div class="live-line"><span class="live-ts">' + escapeHtml(formatClock(l.ts)) + '</span><span>' + escapeHtml(l.text) + '</span></div>'
                  ).join('') +
                '</div>' +
              '</div>'
            );
          }
        }
      }

      const minimapEl = document.getElementById('turn-minimap');
      minimapEl.innerHTML = minimapParts.join('');
      minimapEl.style.display = minimapParts.length > 1 ? 'flex' : 'none';

      stream.innerHTML = htmlParts.join('') || '<div style="color:var(--text-faint); font-size:13px;">等待输出...</div>';
      if (nearBottom) {
        stream.scrollTop = stream.scrollHeight;
      } else {
        stream.scrollTop = prevScrollTop;
      }
    }

    function handleComposerKey(e) {
      if (e.ctrlKey && e.key === 'Enter') {
        e.preventDefault();
        sendFollowup();
      }
    }

    async function sendFollowup() {
      if (!selectedAgentId) return;
      const input = document.getElementById('followup-input');
      const prompt = input.value.trim();
      if (!prompt) return;
      const res = await apiFetch('/agents/' + encodeURIComponent(selectedAgentId) + '/prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, sender: '看板用户' }),
      });
      if (res.ok) {
        input.value = '';
        showToast('追问已发送');
        await refreshAll();
      } else {
        showToast('发送失败');
      }
    }

    async function cancelAgent(id) {
      await apiFetch('/agents/' + encodeURIComponent(id) + '/cancel', { method: 'POST' });
      showToast('已中止运行');
      await refreshAll();
    }

    async function deleteAgent(id, cleanupWorktree) {
      await apiFetch('/agents/' + encodeURIComponent(id) + '?cleanupWorktree=' + (cleanupWorktree ? 'true' : 'false'), { method: 'DELETE' });
      if (selectedAgentId === id) selectedAgentId = null;
      showToast('已删除并清理');
      await refreshAll();
    }

    async function shutdownDaemon() {
      if (!confirm('确认优雅关闭本地守护进程？')) return;
      await apiFetch('/shutdown', { method: 'POST' }).catch(() => {});
      showToast('守护进程正在关闭...');
      setTimeout(loadHealth, 600);
    }

    async function refreshAll() {
      await Promise.all([loadHealth(), loadAgents()]);
    }

    refreshAll();
    setInterval(refreshAll, 2000);
  </script>
</body>
</html>`;
