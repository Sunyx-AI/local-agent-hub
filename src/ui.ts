export const DASHBOARD_HTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>local-agent-hub 本地看板</title>
  <style>
    :root {
      --bg: #0f1117;
      --panel: #171a23;
      --panel-2: #1e2230;
      --border: #2a3042;
      --text: #e6e9f2;
      --muted: #8b93a7;
      --accent: #5b8cff;
      --ok: #2ecc71;
      --warn: #f1c40f;
      --err: #e74c3c;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
    }
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 14px 22px;
      background: var(--panel);
      border-bottom: 1px solid var(--border);
      gap: 12px;
      flex-wrap: wrap;
    }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 600; font-size: 16px; }
    .pill {
      font-size: 12px;
      padding: 3px 9px;
      border-radius: 999px;
      background: var(--panel-2);
      border: 1px solid var(--border);
      color: var(--muted);
    }
    .pill.ok { color: var(--ok); border-color: rgba(46,204,113,0.4); }
    .pill.running { color: var(--accent); border-color: rgba(91,140,255,0.5); }
    .pill.error { color: var(--err); border-color: rgba(231,76,60,0.5); }
    .pill.cancelled { color: var(--warn); border-color: rgba(241,196,15,0.4); }
    .controls { display: flex; align-items: center; gap: 10px; }
    button {
      background: var(--panel-2);
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 6px 12px;
      font-size: 13px;
      cursor: pointer;
    }
    button:hover { border-color: var(--accent); }
    button.primary { background: var(--accent); border-color: var(--accent); color: #fff; }
    button.danger { border-color: rgba(231,76,60,0.5); color: #ff8073; }
    button.danger:hover { background: rgba(231,76,60,0.15); }
    main {
      max-width: 1260px;
      margin: 0 auto;
      padding: 18px 22px 40px;
      display: grid;
      gap: 18px;
    }
    .card {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 16px;
    }
    .card h2 {
      margin: 0 0 12px;
      font-size: 15px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .muted { color: var(--muted); font-size: 12px; }
    .models-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 10px;
    }
    .model-box {
      background: var(--panel-2);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 10px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .model-box label { font-size: 13px; font-weight: 600; }
    .model-row { display: flex; gap: 6px; }
    input[type="text"], textarea {
      width: 100%;
      background: var(--bg);
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 6px 8px;
      font-size: 13px;
      font-family: inherit;
    }
    .split {
      display: grid;
      grid-template-columns: 360px 1fr;
      gap: 16px;
      align-items: start;
    }
    @media (max-width: 860px) { .split { grid-template-columns: 1fr; } }
    .agent-list { display: flex; flex-direction: column; gap: 8px; max-height: 620px; overflow-y: auto; }
    .agent-item {
      background: var(--panel-2);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 10px 12px;
      cursor: pointer;
    }
    .agent-item.active { border-color: var(--accent); background: #21283b; }
    .agent-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .agent-title { font-weight: 600; font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .meta { margin-top: 6px; display: flex; flex-wrap: wrap; gap: 6px; font-size: 11px; color: var(--muted); }
    .messages {
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-height: 440px;
      overflow-y: auto;
      padding: 10px;
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 8px;
      margin: 12px 0;
    }
    .msg {
      padding: 8px 10px;
      border-radius: 6px;
      font-size: 13px;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .msg.user { background: #1d273d; border-left: 3px solid var(--accent); }
    .msg.assistant { background: #182320; border-left: 3px solid var(--ok); }
    .msg.system { background: #2b1a1c; border-left: 3px solid var(--err); }
    .msg-role { font-size: 11px; color: var(--muted); margin-bottom: 4px; }
    .actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px; }
    .toast {
      position: fixed;
      right: 18px;
      bottom: 18px;
      background: var(--panel-2);
      border: 1px solid var(--accent);
      padding: 8px 14px;
      border-radius: 8px;
      font-size: 13px;
      display: none;
    }
  </style>
</head>
<body>
  <header>
    <div class="brand">
      <span>local-agent-hub</span>
      <span id="health-pill" class="pill">连接中...</span>
      <span id="meta-pill" class="pill">127.0.0.1 仅本机</span>
    </div>
    <div class="controls">
      <label class="muted"><input type="checkbox" id="auto-refresh" checked /> 自动刷新 (2s)</label>
      <button onclick="refreshAll()">刷新</button>
      <button class="danger" onclick="shutdownDaemon()">关闭守护进程</button>
    </div>
  </header>

  <main>
    <section class="card">
      <h2>
        <span>独立持久化模型配置（与各 CLI 原生配置互不干扰）</span>
        <span id="config-path" class="muted"></span>
      </h2>
      <div id="models-grid" class="models-grid"></div>
    </section>

    <section class="split">
      <div class="card">
        <h2>
          <span>子 Agent 列表</span>
          <span id="agent-count" class="muted">0 个</span>
        </h2>
        <div id="agent-list" class="agent-list"></div>
      </div>

      <div class="card">
        <h2>
          <span id="detail-title">选择一个子 Agent 查看详情</span>
          <span id="detail-status"></span>
        </h2>
        <div id="detail-meta" class="muted"></div>
        <div id="detail-actions" class="actions"></div>
        <div id="detail-messages" class="messages">
          <div class="muted">暂无内容</div>
        </div>
        <div id="followup-box" style="display:none;">
          <textarea id="followup-input" rows="2" placeholder="给当前子 Agent 追发一条指令（延续 session 上下文）..."></textarea>
          <div class="actions">
            <button class="primary" onclick="sendFollowup()">发送追问</button>
          </div>
        </div>
      </div>
    </section>
  </main>

  <div id="toast" class="toast"></div>

  <script>
    let selectedAgentId = null;
    let timer = null;

    function showToast(msg) {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.style.display = 'block';
      clearTimeout(el._t);
      el._t = setTimeout(() => { el.style.display = 'none'; }, 2400);
    }

    function escapeHtml(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    }

    async function loadHealth() {
      const pill = document.getElementById('health-pill');
      const meta = document.getElementById('meta-pill');
      try {
        const res = await fetch('/health');
        const h = await res.json();
        pill.textContent = '运行中 · PID ' + h.pid;
        pill.className = 'pill ok';
        meta.textContent = h.host + ':' + h.port + ' · 并发 ' + h.runningCount + '/' + h.maxConcurrency;
      } catch {
        pill.textContent = '已停止';
        pill.className = 'pill error';
      }
    }

    async function loadProviders() {
      try {
        const res = await fetch('/providers');
        const data = await res.json();
        document.getElementById('config-path').textContent = data.configPath || '';
        const grid = document.getElementById('models-grid');
        // Avoid wiping focused input
        if (document.activeElement && document.activeElement.dataset && document.activeElement.dataset.providerInput) {
          return;
        }
        grid.innerHTML = (data.providers || []).map((p) => {
          const val = p.configuredDefaultModel || '';
          return '<div class="model-box">' +
            '<label>' + escapeHtml(p.id) + '</label>' +
            '<div class="muted">' + escapeHtml(p.description) + '</div>' +
            '<div class="model-row">' +
              '<input type="text" data-provider-input="' + escapeHtml(p.id) + '" id="model-' + escapeHtml(p.id) + '" value="' + escapeHtml(val) + '" placeholder="留空 = 沿用原 CLI 默认" />' +
              '<button onclick="saveModel(\\'' + escapeHtml(p.id) + '\\')">保存</button>' +
            '</div>' +
          '</div>';
        }).join('');
      } catch {}
    }

    async function saveModel(provider) {
      const input = document.getElementById('model-' + provider);
      const model = input ? input.value.trim() : '';
      const res = await fetch('/config/model', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, model: model || null }),
      });
      if (res.ok) {
        showToast('已保存 ' + provider + ' 默认模型：' + (model || '沿用原 CLI 默认'));
        loadProviders();
      } else {
        showToast('保存失败');
      }
    }

    async function loadAgents() {
      try {
        const res = await fetch('/agents');
        const data = await res.json();
        const agents = data.agents || [];
        document.getElementById('agent-count').textContent = agents.length + ' 个';
        const listEl = document.getElementById('agent-list');
        if (agents.length === 0) {
          listEl.innerHTML = '<div class="muted">当前还没有子 Agent，去 agy 里派个任务试试吧。</div>';
          return;
        }
        if (!selectedAgentId && agents.length > 0) {
          selectedAgentId = agents[0].id;
        }
        listEl.innerHTML = agents.map((a) => {
          const active = a.id === selectedAgentId ? ' active' : '';
          const statusClass = a.status === 'done' ? 'ok' : a.status;
          return '<div class="agent-item' + active + '" onclick="selectAgent(\\'' + escapeHtml(a.id) + '\\')">' +
            '<div class="agent-top">' +
              '<span class="agent-title">' + escapeHtml(a.title) + '</span>' +
              '<span class="pill ' + statusClass + '">' + escapeHtml(a.status) + '</span>' +
            '</div>' +
            '<div class="meta">' +
              '<span>' + escapeHtml(a.provider) + (a.model ? '/' + escapeHtml(a.model) : '') + '</span>' +
              '<span>· ' + escapeHtml(a.mode) + '</span>' +
              (a.branch_name ? '<span>· ' + escapeHtml(a.branch_name) + '</span>' : '') +
            '</div>' +
          '</div>';
        }).join('');

        if (selectedAgentId) {
          await loadAgentDetail(selectedAgentId);
        }
      } catch {}
    }

    async function selectAgent(id) {
      selectedAgentId = id;
      await loadAgents();
    }

    async function loadAgentDetail(id) {
      const res = await fetch('/agents/' + encodeURIComponent(id));
      if (!res.ok) {
        selectedAgentId = null;
        return;
      }
      const { agent, messages } = await res.json();
      document.getElementById('detail-title').textContent = agent.title + ' (' + agent.id + ')';
      const statusClass = agent.status === 'done' ? 'ok' : agent.status;
      document.getElementById('detail-status').innerHTML = '<span class="pill ' + statusClass + '">' + escapeHtml(agent.status) + '</span>';
      document.getElementById('detail-meta').innerHTML =
        'Provider: <b>' + escapeHtml(agent.provider) + '</b>' +
        ' · Model: <b>' + escapeHtml(agent.model || 'CLI 默认') + '</b>' +
        ' · Mode: <b>' + escapeHtml(agent.mode) + '</b><br/>' +
        '目录: ' + escapeHtml(agent.effective_cwd) +
        (agent.branch_name ? ' · 分支: <b>' + escapeHtml(agent.branch_name) + '</b>' : '') +
        (agent.cli_session_id ? '<br/>Session ID: ' + escapeHtml(agent.cli_session_id) : '');

      const actions = [];
      if (agent.status === 'running') {
        actions.push('<button class="danger" onclick="cancelAgent(\\'' + escapeHtml(agent.id) + '\\')">中止运行</button>');
      }
      actions.push('<button class="danger" onclick="deleteAgent(\\'' + escapeHtml(agent.id) + '\\', true)">删除记录并清理 Worktree</button>');
      document.getElementById('detail-actions').innerHTML = actions.join('');

      const msgEl = document.getElementById('detail-messages');
      if (!messages || messages.length === 0) {
        msgEl.innerHTML = '<div class="muted">暂无消息</div>';
      } else {
        msgEl.innerHTML = messages.map((m) =>
          '<div class="msg ' + escapeHtml(m.role) + '">' +
            '<div class="msg-role">' + escapeHtml(m.role) + ' · ' + escapeHtml(m.created_at) + '</div>' +
            escapeHtml(m.content) +
          '</div>'
        ).join('');
      }
      document.getElementById('followup-box').style.display = agent.status === 'running' ? 'none' : 'block';
    }

    async function sendFollowup() {
      if (!selectedAgentId) return;
      const input = document.getElementById('followup-input');
      const prompt = input.value.trim();
      if (!prompt) return;
      const res = await fetch('/agents/' + encodeURIComponent(selectedAgentId) + '/prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });
      if (res.ok) {
        input.value = '';
        showToast('已发送追问');
        refreshAll();
      } else {
        showToast('发送失败');
      }
    }

    async function cancelAgent(id) {
      await fetch('/agents/' + encodeURIComponent(id) + '/cancel', { method: 'POST' });
      showToast('已中止 ' + id);
      refreshAll();
    }

    async function deleteAgent(id, cleanupWorktree) {
      await fetch('/agents/' + encodeURIComponent(id) + '?cleanupWorktree=' + (cleanupWorktree ? 'true' : 'false'), {
        method: 'DELETE',
      });
      if (selectedAgentId === id) selectedAgentId = null;
      showToast('已删除 ' + id);
      refreshAll();
    }

    async function shutdownDaemon() {
      if (!confirm('确认优雅关闭本地守护进程？')) return;
      await fetch('/shutdown', { method: 'POST' }).catch(() => {});
      showToast('守护进程正在关闭...');
      setTimeout(loadHealth, 600);
    }

    async function refreshAll() {
      await Promise.all([loadHealth(), loadProviders(), loadAgents()]);
    }

    function setupPolling() {
      clearInterval(timer);
      if (document.getElementById('auto-refresh').checked) {
        timer = setInterval(refreshAll, 2000);
      }
    }

    document.getElementById('auto-refresh').addEventListener('change', setupPolling);
    refreshAll();
    setupPolling();
  </script>
</body>
</html>`;
