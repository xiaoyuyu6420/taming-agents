#!/usr/bin/env node
// ZCode 远程派活 MCP 服务器：把本机 ZCode 的无界面模式（zcode --prompt）包成 3 个 MCP 工具，
// 配合 supergateway 网关，让局域网另一台机器把任务派给这台电脑上的 ZCode 来做。
//
// 任务状态落在 jobs/<任务ID>/ 目录里而不是放内存，原因有两个：
//   1) 网关默认无状态，每个请求都会新起一个本服务器进程，内存里的东西留不住；
//   2) 编程任务动辄几分钟，超过很多 MCP 客户端默认的 60 秒超时。
// 所以 zcode_run 先等一小会儿，没跑完就返回任务 ID，调用方再用 zcode_wait 续等。
//
// 用法：
//   node server.mjs                        作为 MCP stdio 服务运行（由网关拉起）
//   node server.mjs --run-job <任务目录>    内部使用：后台跑一个任务（脱离网关进程也能活）
//   node server.mjs --doctor               自检：配置找得到吗、服务在跑吗、防火墙开了吗
//   node server.mjs --smoke                自检 + 真跑一个最小任务（ZCode 升级后用它确认还通）
//   node server.mjs --new-key              往 api-key.txt 追加一把新密钥
// 环境变量：
//   ZCODE_REMOTE_ZCODE_CLI       zcode.cjs 的完整路径
//   ZCODE_REMOTE_DEFAULT_MODE     默认权限模式：plan（计划）/ guarded（自主）/ yolo（完全访问，需授权）。默认 guarded
//   ZCODE_REMOTE_MODEL          默认模型：供应商/模型，供应商可以写名称也可以写 id（如 octopus/deepseek-v4.1-flash）。空 = ZCode 自己的默认
//   ZCODE_REMOTE_FULL_ACCESS      是否授权"完全访问"（yolo）：设为 on 才允许调用方使用，默认不允许
//   ZCODE_REMOTE_ALLOW_ROOTS      额外允许当工作目录的根路径，多个用 ; 分隔（默认工作区之外的）
//   ZCODE_REMOTE_MAX_MINUTES      单个任务最长运行分钟数（默认 30，超时会被终止）
//   ZCODE_REMOTE_MAX_CONCURRENT   同时运行的任务数上限（默认 2）
//   ZCODE_REMOTE_MAX_OUTPUT       返回给调用方的文字上限，按字符数（默认 60000）
//   ZCODE_REMOTE_WAIT_SECONDS     zcode_run / zcode_wait 默认等待秒数（默认 45，最大 55）
import { createInterface } from 'node:readline';
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import * as fs from 'node:fs';
import * as net from 'node:net';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const SELF = fileURLToPath(import.meta.url);
const TOOL_DIR = path.dirname(SELF);
const JOBS_DIR = path.join(TOOL_DIR, 'jobs');
const DEFAULT_WORKSPACE = path.join(TOOL_DIR, 'workspace');
const LAUNCHER = path.join(TOOL_DIR, 'launcher.exe');
const GATEWAY_EXE = path.join(TOOL_DIR, 'supergateway', 'supergateway.exe');
const KEY_FILE = path.join(TOOL_DIR, 'api-key.txt');
// 本服务创建过的会话索引：续聊只认这里面的
const SESSIONS_FILE = path.join(TOOL_DIR, 'sessions.json');
const SESSION_RETENTION_MS = 60 * 24 * 3600 * 1000;

const ZCODE_CJS = process.env.ZCODE_REMOTE_ZCODE_CLI || 'C:\\Program Files\\ZCode\\resources\\glm\\zcode.cjs';
const PERSONAL_PROVIDER_CONFIG = path.join(os.homedir(), '.zcode', 'v2', 'provider_config.json');
const RUNTIME_PROVIDER_ROOT = path.join(os.homedir(), '.zcode', 'v2', 'runtime', 'provider');
const MODES = ['plan', 'guarded', 'yolo'];
// 完全访问（yolo）必须由本机所有者授权：start.cmd 里 FULL_ACCESS=on 才允许调用方使用，默认不允许
const FULL_ACCESS = process.env.ZCODE_REMOTE_FULL_ACCESS === 'on';
// 模式的叫法和桌面 App 一致：guarded = 自主模式（有风险时询问），yolo = 完全访问，plan = 计划模式。
// 没授权完全访问时，默认模式就算写成 yolo 也按自主模式
const DEFAULT_MODE_RAW = process.env.ZCODE_REMOTE_DEFAULT_MODE || 'guarded';
const DEFAULT_MODE = DEFAULT_MODE_RAW === 'yolo' && !FULL_ACCESS ? 'guarded' : DEFAULT_MODE_RAW;
// 自主模式和计划模式不带这些工具：会话管理那组碰的是这台电脑上别的会话，和任务本身无关；
// Node REPL 不受命令审批约束，留着等于绕过自主模式的风险检查。完全访问才全部带上。
// workflow 那组也要禁：实测它起的子代理不继承这份名单（能拿到 Node REPL），所以不是完全访问就整个堵死
const RESTRICTED_TOOLS = [
  'ListSessions', 'ReadSession', 'CreateSession', 'ForkSession', 'SendToSession', 'WaitSessions', 'InterruptSession', 'RenameSession',
  'mcp__node_repl__js', 'js', 'js_reset', 'js_add_node_module_dir',
  'CreateWorkflow', 'AmendWorkflow', 'SaveWorkflow', 'EvalWorkflowSnippet', 'ListSavedWorkflows',
  'ListWorkflowRuns', 'GetWorkflowRun', 'ResumeWorkflowRun', 'SetWorkflowAutoResume', 'ResolveWorkflowQuestion', 'FillWorkflowHole',
];
// 默认工作区永远可用，环境变量只是往名单里追加
const ALLOW_ROOTS = [DEFAULT_WORKSPACE, ...(process.env.ZCODE_REMOTE_ALLOW_ROOTS || '').split(';').map((s) => s.trim()).filter(Boolean)];
const MAX_MINUTES = Number(process.env.ZCODE_REMOTE_MAX_MINUTES) || 30;
const MAX_CONCURRENT = Number(process.env.ZCODE_REMOTE_MAX_CONCURRENT) || 2;
const MAX_OUTPUT = Number(process.env.ZCODE_REMOTE_MAX_OUTPUT) || 60000;
const WAIT_SECONDS = Math.min(Number(process.env.ZCODE_REMOTE_WAIT_SECONDS) || 45, 55);
const DEFAULT_MODEL = (process.env.ZCODE_REMOTE_MODEL || '').trim();
// 允许调用方使用的模型名单（"供应商/模型"，多个用 ; 分隔）。不设 = 这台电脑上启用着的个人模型都能用。
// 默认模型也得在名单里。想锁死开销，就只留一个便宜的模型
const MODEL_ALLOW = (process.env.ZCODE_REMOTE_MODEL_ALLOW || '').split(/[;,]/).map((s) => s.trim()).filter(Boolean);
// ZCode 的模型调用日志（每个会话一份）在这里，任务跑完后从里面读出实际用的模型
const ROLLOUT_DIR = path.join(os.homedir(), '.zcode', 'cli', 'rollout');
const MAX_PROMPT_CHARS = 20000; // Windows 命令行总长上限约 3 万字符，prompt 是当作参数传的
const JOB_RETENTION_MS = 3 * 24 * 3600 * 1000;

// 失败时给调用方的提示：它照着提示才知道该重试还是该改参数
const HINTS = [
  [/Built-in Provider Config|Model creation failed|Select a model before sending/, '这台电脑的 ZCode 没有可用的模型配置。请在它的桌面 App 里确认已登录并选好模型。'],
  [/HTTP 5\d\d|Bad Gateway|Service Unavailable|Gateway Time|statusCode: 5\d\d/, '模型服务端出了问题（5xx），多半是中转或上游暂时不可用：等一会儿再派，或用 model 参数换个模型。'],
  [/HTTP 429|Too Many Requests|请求过于频繁|rate.?limit/i, '触发了套餐限流，等一会儿再派。'],
  [/--cwd path is not accessible/, '工作目录不存在，请传这台电脑上真实存在的绝对路径。'],
];

function log(...args) { console.error('[zcode-mcp]', ...args); }
function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}
function writeJson(file, obj) { fs.writeFileSync(file, JSON.stringify(obj, null, 2)); }
function readText(file) {
  try { return fs.readFileSync(file, 'utf8'); } catch { return ''; }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tail = (s) => (s.length > 1500 ? '…' + s.slice(-1500) : s).trimEnd();
function clip(text, max, full) {
  return text.length <= max ? text : `${text.slice(0, max)}\n…（内容太长已截断，完整内容在这台电脑的 ${full}）`;
}

// ---- 定位 ZCode 的模型配置 ----
// 桌面 App 启动的进程里有 ZCODE_BUILTIN_PROVIDER_CONFIG_FILE 指路；独立启动时没有这个变量，
// 无界面模式会直接报"无法定位 CLI ZCode Built-in Provider Config"。
// 这时去 ~/.zcode/v2/runtime/provider 下找版本号最高的那份（App 每升一级就多一个目录）。
function findBuiltinProviderConfig() {
  const fromEnv = process.env.ZCODE_BUILTIN_PROVIDER_CONFIG_FILE;
  if (fromEnv && fs.existsSync(fromEnv)) return fromEnv;
  const cmpVer = (a, b) => { for (let i = 0; i < 3; i++) { const d = (b[i] || 0) - (a[i] || 0); if (d) return d; } return 0; };
  const found = [];
  const walk = (dir, ver) => {
    if (!fs.existsSync(dir)) return;
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      if (fs.statSync(full).isDirectory()) walk(full, /^\d+\.\d+\.\d+$/.test(name) ? name.split('.').map(Number) : ver);
      else if (name === 'zcode-builtin.json') found.push({ full, ver: ver || [0, 0, 0], mtime: fs.statSync(full).mtimeMs });
    }
  };
  walk(RUNTIME_PROVIDER_ROOT, null);
  found.sort((x, y) => cmpVer(x.ver, y.ver) || y.mtime - x.mtime);
  return found[0]?.full || null;
}

// ---- 指定模型 ----
// 无界面模式没有"选模型"的参数，也不认个人模型配置里的 defaultModelSelection（0.18.4 实测会忽略）。
// 它实际是按注册表顺序拿第一个可用模型，所以指定模型的办法是：给这个任务单独写一份个人模型配置副本，
// 把目标供应商排到 providerOrder 最前、目标模型排到这个供应商 modelOrder 最前。
// 只对个人供应商有效：内置的账号供应商（如套餐自带的那些）这样排不上去，所以直接拒绝，免得悄悄用错模型。
function personalModelRules(cfg) {
  const rules = cfg?.config?.providerConfigRules?.providerRules;
  return Array.isArray(rules) ? rules.filter((r) => r?.config?.api && r?.config?.access) : [];
}
// 启用中的个人供应商和它们的模型
function listPersonalModels() {
  return personalModelRules(readJson(PERSONAL_PROVIDER_CONFIG))
    .filter((r) => r.enabled !== false)
    .map((r) => ({ providerId: r.providerId, name: r.providerName || r.providerId, models: [...new Set([...(r.config.modelOrder ?? []), ...(r.config.personalModelIds ?? [])])] }));
}
// 把"供应商/模型"解析成具体选择；供应商可以写 id 也可以写名称。找不到返回 null，原因用 modelError 查
function resolveModel(spec) {
  const i = spec.lastIndexOf('/');
  if (i <= 0 || i === spec.length - 1) return null;
  const key = spec.slice(0, i).trim(), modelId = spec.slice(i + 1).trim();
  const p = listPersonalModels().find((x) => x.providerId === key || x.name.toLowerCase() === key.toLowerCase());
  return p?.models.includes(modelId) ? { ...p, modelId, label: `${p.name}/${modelId}` } : null;
}
function modelError(spec, asDefault = false) {
  const i = spec.lastIndexOf('/');
  if (i <= 0 || i === spec.length - 1) return `${spec} 要写成"供应商/模型"，例如 octopus/deepseek-v4.1-flash`;
  const key = spec.slice(0, i), modelId = spec.slice(i + 1);
  const rules = personalModelRules(readJson(PERSONAL_PROVIDER_CONFIG));
  const r = rules.find((x) => x.providerId === key || (x.providerName || '').toLowerCase() === key.toLowerCase());
  const why = !r
    ? `找不到个人供应商"${key}"。只能指定这台电脑上自己配置的个人供应商（内置的账号供应商不行）`
    : r.enabled === false
      ? `供应商"${r.providerName || key}"在这台电脑上是停用的`
      : `供应商"${r.providerName || key}"下没有模型"${modelId}"`;
  const usable = listPersonalModels().map((p) => `${p.name}：${p.models.join(', ')}`).join('；');
  return `${asDefault ? '服务端默认模型（ZCODE_REMOTE_MODEL）配置有误：' : ''}${why}。可用：${usable || '（没有）'}`;
}
// 写出这个任务专用的个人模型配置副本（里面有密钥，任务结束后由执行器删掉），返回文件路径
function writeModelConfig(dir, sel) {
  const cfg = readJson(PERSONAL_PROVIDER_CONFIG);
  if (!cfg) throw new Error(`读不到 ${PERSONAL_PROVIDER_CONFIG}`);
  cfg.config = cfg.config || {};
  cfg.config.providerOrder = [sel.providerId, ...(cfg.config.providerOrder ?? []).filter((p) => p !== sel.providerId)];
  const rule = cfg.config.providerConfigRules.providerRules.find((r) => r.providerId === sel.providerId);
  const first = (list) => (Array.isArray(list) && list.length ? [sel.modelId, ...list.filter((m) => m !== sel.modelId)] : list);
  rule.config.modelOrder = first(rule.config.modelOrder);
  rule.config.personalModelIds = first(rule.config.personalModelIds);
  const file = path.join(dir, 'provider_config.json');
  writeJson(file, cfg);
  return file;
}
// 任务跑完后从 ZCode 的模型调用日志里读出实际用的模型。尽力而为：读不到返回空串，不影响任务结果
function usedModelOf(sessionId) {
  // 会话 ID 会被拼进路径，只认合法格式
  if (!/^sess_[A-Za-z0-9._-]+$/.test(sessionId || '')) return '';
  try {
    const lines = readText(path.join(ROLLOUT_DIR, `model-io-${sessionId}.jsonl`)).split('\n').filter(Boolean);
    for (let i = lines.length - 1; i >= 0; i--) {
      const j = JSON.parse(lines[i]);
      if (typeof j.model === 'string' && typeof j.providerId === 'string') return `${j.providerId}/${j.model}`;
    }
  } catch { /* 读不到就当不知道 */ }
  return '';
}
// "供应商id/模型" 显示成 "供应商名/模型"
function modelDisplayName(used) {
  const i = used.indexOf('/');
  const rule = personalModelRules(readJson(PERSONAL_PROVIDER_CONFIG)).find((r) => r.providerId === used.slice(0, i));
  return `${rule?.providerName || used.slice(0, i)}/${used.slice(i + 1)}`;
}

// 无界面任务不该连到正在运行的桌面 App，所以把 App 注入的变量全部清掉，只留显式设置的两个
function buildChildEnv() {
  const env = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (/^(ZCODE_|ZAI_|ANTHROPIC_|GLM_)/i.test(k)) continue;
    env[k] = v;
  }
  const builtin = findBuiltinProviderConfig();
  if (builtin) env.ZCODE_BUILTIN_PROVIDER_CONFIG_FILE = builtin;
  if (fs.existsSync(PERSONAL_PROVIDER_CONFIG)) env.ZCODE_PERSONAL_PROVIDER_CONFIG_FILE = PERSONAL_PROVIDER_CONFIG;
  return env;
}

function killTree(pid) {
  if (!pid) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true });
  else { try { process.kill(pid, 'SIGKILL'); } catch { /* 已经退出 */ } }
}

// ---- 后台执行器：node server.mjs --run-job <任务目录> ----
// 真正去跑 zcode 的进程。由 MCP 服务以"脱离父进程"的方式拉起，所以网关进程来了又走都不影响它。
function runJob(jobDir) {
  const meta = readJson(path.join(jobDir, 'meta.json'));
  if (!meta) process.exit(2);
  const out = fs.openSync(path.join(jobDir, 'stdout.json'), 'w');
  const err = fs.openSync(path.join(jobDir, 'stderr.txt'), 'w');
  const finish = (extra) => {
    fs.closeSync(out);
    fs.closeSync(err);
    // stdout.json 是 zcode --json 的原始输出；会话 ID 抄一份到 done.json，续聊校验时不用重新解析
    const parsed = readJson(path.join(jobDir, 'stdout.json'));
    const sessionId = parsed?.sessionId || null;
    // 这个任务专用的模型配置副本里带着密钥，任务一结束就删，不在 jobs\ 里留过夜
    if (meta.modelConfig) fs.rmSync(meta.modelConfig, { force: true });
    writeJson(path.join(jobDir, 'done.json'), { finishedAt: Date.now(), ...extra, sessionId, usedModel: usedModelOf(sessionId) });
    if (sessionId) rememberSession(sessionId, meta.id);
    process.exit(0);
  };
  // zcode.cjs 的路径由服务写进 meta.json 带过来：执行器是 WMI 建的，拿不到服务进程的环境变量
  const zcodeCli = meta.zcodeCli || ZCODE_CJS;
  if (!fs.existsSync(zcodeCli)) return finish({ exitCode: null, error: `找不到 ZCode CLI：${zcodeCli}` });

  // 动态 workflow 的工具要模型先加载 dynamic-workflows 技能才会出现，不说一声它找不到
  const workflowNote = meta.workflow
    ? '【服务端补充】这次任务开了动态 workflow：需要编排子代理时，先用 Skill 工具加载 dynamic-workflows 技能，再用 CreateWorkflow 提交 workflow。'
    : '';
  const promptText = !meta.workflow ? meta.prompt : meta.goal ? `${meta.prompt}\n\n${workflowNote}` : `${workflowNote}\n\n${meta.prompt}`;
  const args = [zcodeCli];
  if (meta.goal) args.push('--target', promptText, '--target-replace');
  else args.push('--prompt', promptText);
  args.push('--cwd', meta.cwd, '--json', '--mode', meta.mode);
  if (meta.workflow) args.push('--workflow-mode', meta.workflow);
  if (meta.mode !== 'yolo') args.push('--disallowed-tools', ...RESTRICTED_TOOLS);
  if (meta.resume) args.push('--resume', meta.resume);
  // 工作目录显式设成任务目录，不靠继承
  const childEnv = buildChildEnv();
  if (meta.modelConfig) childEnv.ZCODE_PERSONAL_PROVIDER_CONFIG_FILE = meta.modelConfig;
  const child = spawn(process.execPath, args, { cwd: meta.cwd, env: childEnv, stdio: ['ignore', out, err], windowsHide: true });
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; killTree(child.pid); }, meta.maxMs);
  child.on('error', (e) => { clearTimeout(timer); finish({ exitCode: null, error: `无法启动 ZCode：${e.message}` }); });
  child.on('exit', (code, signal) => { clearTimeout(timer); finish({ exitCode: code, signal, timedOut }); });
}

// ---- 任务状态 ----
function isAlive(pid) {
  if (!pid) return false;
  try { process.kill(pid, 0); return true; } catch { return false; }
}
function readState(jobId) {
  if (!/^job_[a-z0-9_]+$/i.test(jobId || '')) return null;
  const dir = path.join(JOBS_DIR, jobId);
  const meta = readJson(path.join(dir, 'meta.json'));
  if (!meta) return null;
  const done = readJson(path.join(dir, 'done.json'));
  if (done) {
    const status = done.error ? 'failed' : done.cancelled ? 'cancelled' : done.timedOut ? 'timeout' : done.exitCode === 0 ? 'done' : 'failed';
    return { dir, meta, done, status };
  }
  const runner = readJson(path.join(dir, 'runner.json'));
  // 执行进程没了却没留下 done.json：多半是电脑重启或被人手动杀掉。超过时限也按这个处理，防 PID 被别的进程复用
  if (runner && isAlive(runner.pid) && Date.now() - runner.startedAt < meta.maxMs + 60000) return { dir, meta, status: 'running' };
  return { dir, meta, status: 'lost' };
}
function listJobIds() {
  if (!fs.existsSync(JOBS_DIR)) return [];
  return fs.readdirSync(JOBS_DIR).filter((n) => n.startsWith('job_'));
}
function runningJobs() {
  return listJobIds().map((id) => readState(id)).filter((s) => s?.status === 'running');
}
// 只允许续聊本服务自己创建的会话，调用方不能拿别的会话 ID 来接这台电脑上的私人对话。
// 任务记录几天后会被清理而会话本身还在 ZCode 里，所以单独记一份索引，续聊才不会跟着过期。
function ownsSession(sessionId) {
  return Object.hasOwn(readJson(SESSIONS_FILE) || {}, sessionId);
}
function rememberSession(sessionId, jobId) {
  if (!/^sess_[A-Za-z0-9._-]+$/.test(sessionId || '')) return;
  const all = readJson(SESSIONS_FILE) || {};
  const now = Date.now();
  for (const [k, v] of Object.entries(all)) if (now - v.createdAt > SESSION_RETENTION_MS) delete all[k];
  all[sessionId] = { jobId, createdAt: now };
  writeJson(SESSIONS_FILE, all);
}
function cleanupJobs() {
  for (const id of listJobIds()) {
    const dir = path.join(JOBS_DIR, id);
    const done = readJson(path.join(dir, 'done.json'));
    // 正常结束的按结束时间算；没留下 done.json 的（执行器被杀）按创建时间算，不然永远留着
    const at = done ? done.finishedAt : readJson(path.join(dir, 'meta.json'))?.createdAt + MAX_MINUTES * 60000;
    if (at && Date.now() - at > JOB_RETENTION_MS) fs.rmSync(dir, { recursive: true, force: true });
    // 执行器被杀（取消、电脑重启）时来不及删模型配置副本，这里补删
    else if (done || readState(id)?.status === 'lost') {
      const mc = readJson(path.join(dir, 'meta.json'))?.modelConfig;
      if (mc) fs.rmSync(mc, { force: true });
    }
  }
}
function ensureDirs() {
  fs.mkdirSync(JOBS_DIR, { recursive: true });
  fs.mkdirSync(DEFAULT_WORKSPACE, { recursive: true });
}

function isUnder(child, root) {
  const norm = (s) => (process.platform === 'win32' ? s.toLowerCase() : s);
  const r = norm(root.endsWith(path.sep) ? root : root + path.sep);
  return norm(child + path.sep).startsWith(r);
}
function resolveCwd(input) {
  const p = String(input || '').trim() || DEFAULT_WORKSPACE;
  if (!path.isAbsolute(p)) throw new Error('cwd 必须是这台电脑上的绝对路径');
  const real = path.resolve(p);
  if (!ALLOW_ROOTS.some((root) => isUnder(real, path.resolve(root)))) {
    throw new Error(`目录不在允许范围内。只允许这些路径之下：\n${ALLOW_ROOTS.join('\n')}`);
  }
  if (!fs.existsSync(real) || !fs.statSync(real).isDirectory()) throw new Error(`目录不存在：${real}`);
  return real;
}

// ---- 结果格式化 ----
function formatResult(state, jobId) {
  const { dir, meta, status } = state;
  const endedAt = state.done ? state.done.finishedAt : Date.now();
  // 模型这行写实际用的那个；指定了却没被用上（ZCode 升级后选模型的办法可能变）要明说，不能照抄请求值
  const used = state.done?.usedModel || '';
  const wanted = meta.model ? `${meta.providerId}/${meta.modelId}` : '';
  const modelLine = used
    ? `模型: ${modelDisplayName(used)}${wanted && used !== wanted ? `（⚠ 指定的是 ${meta.model}，ZCode 实际用的却是它）` : wanted ? '' : '（这台电脑的默认）'}`
    : wanted ? `模型: ${meta.model}` : '';
  const head = [
    `任务ID: ${jobId}`,
    `权限模式: ${meta.mode}`,
    ...(meta.goal ? ['Goal 模式: 是（每轮自动验证）'] : []),
    ...(modelLine ? [modelLine] : []),
    ...(meta.workflow ? [`Workflow 模式: ${meta.workflow}`] : []),
    `工作目录: ${meta.cwd}`,
    `耗时: ${Math.max(0, Math.round((endedAt - meta.createdAt) / 1000))} 秒`,
  ].join('\n');

  if (status === 'running') {
    return `状态: 运行中 ⏳\n${head}\n\n还没跑完，任务在这台电脑上继续运行。请调用 zcode_wait（jobId=${jobId}）继续等待。`;
  }
  if (status === 'cancelled') return `状态: 已取消 ⛔\n${head}`;
  if (status === 'lost') return `状态: 失败 ❌\n${head}\n\n执行进程意外退出了（可能是电脑重启或进程被杀），没有拿到结果。`;

  const parsed = readJson(path.join(dir, 'stdout.json'));
  if (status === 'done' && parsed) {
    const lines = ['状态: 完成 ✅', head];
    if (parsed.sessionId) lines.push(`会话ID: ${parsed.sessionId}（要接着聊，下次 zcode_run 把它传给 resume）`);
    const u = parsed.usage || {};
    if (u.inputTokens != null) lines.push(`token: 输入 ${u.inputTokens} / 输出 ${u.outputTokens || 0}（累计 ${u.modelRequestCount || 0} 次模型请求）`);
    const text = typeof parsed.response === 'string' ? parsed.response : '';
    const body = `${lines.join('\n')}\n\n--- ZCode 的回复 ---\n${text || '（ZCode 没有返回文字）'}`;
    return clip(body, MAX_OUTPUT, path.join(dir, 'stdout.json'));
  }

  const err = state.done?.error || tail(readText(path.join(dir, 'stderr.txt'))) || tail(readText(path.join(dir, 'stdout.json')));
  const lines = [`状态: ${status === 'timeout' ? '超时，已被终止 ⏱' : '失败 ❌'}`, head, `退出码: ${state.done?.exitCode ?? '无'}`];
  const hint = HINTS.find(([re]) => re.test(err))?.[1];
  if (hint) lines.push(`提示: ${hint}`);
  if (err) lines.push('', '--- 错误输出（末尾）---', err);
  return lines.join('\n');
}

async function waitJob(jobId, seconds) {
  const until = Date.now() + seconds * 1000;
  for (;;) {
    const state = readState(jobId);
    if (state.status !== 'running' || Date.now() >= until) return formatResult(state, jobId);
    await sleep(1000);
  }
}

// ---- 后台执行器的启动 ----
// 执行器必须经由 WMI 创建：网关（supergateway）在请求结束后会清理自己拉起的整棵进程树，
// 普通的分离进程会被连带杀掉；WMI 创建的进程挂在系统服务名下，不受影响。
// WMI 有两个坑（都实测过）：
//   1) 它创建控制台程序会带一个可见的黑色窗口，而本机不接受 WMI 的"隐藏窗口"参数（返回 21）。
//      所以创建的是 launcher.exe（无窗口的小启动器，源码见 launcher.cs），由它拉起 node。
//   2) 它不继承当前进程的环境变量，配置得写进 meta.json 带过去，不能靠环境变量。
// 返回新进程的 PID；失败返回 null 并记录原因。
function launchViaWmi(cmdline, cwd) {
  // PowerShell 单引号字符串里，单引号本身要写成两个
  const q = (s) => String(s).replace(/'/g, "''");
  const psCmd = "$r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create "
    + `-Arguments @{ CommandLine = '${q(cmdline)}'; CurrentDirectory = '${q(cwd)}' }; `
    + "if ($r.ReturnValue -eq 0) { 'pid ' + $r.ProcessId } else { 'error ' + $r.ReturnValue }";
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psCmd], { windowsHide: true, timeout: 30000, encoding: 'utf8' });
  const out = (r.stdout || '').trim().split(/\r?\n/).pop() || '';
  const m = out.match(/^pid (\d+)$/);
  if (!m) {
    log('WMI 启动失败:', out || (r.stderr || r.error?.message || '').slice(0, 300));
    return null;
  }
  return Number(m[1]);
}

async function callRun(args) {
  ensureDirs();
  const prompt = String(args?.prompt ?? '').trim();
  if (!prompt) throw new Error('参数错误: 需要 prompt');
  if (prompt.length > MAX_PROMPT_CHARS) throw new Error(`prompt 太长（${prompt.length} 字符），上限 ${MAX_PROMPT_CHARS} 字符`);
  const mode = args?.mode || DEFAULT_MODE;
  if (!MODES.includes(mode)) throw new Error(`mode 只能是 ${MODES.join(' / ')}`);
  const goal = args?.goal === true;
  let workflow = String(args?.workflow ?? '').trim();
  if (workflow && !['disabled', 'onDemand', 'alwaysOn'].includes(workflow)) throw new Error('workflow 只能是 disabled / alwaysOn');
  if (workflow === 'onDemand') throw new Error('workflow 的 onDemand 要有人在键盘前确认才起得来，无人值守时用不了；要自动运行请传 alwaysOn');
  // 实测 workflow 起的子代理不继承自主模式的工具限制（能拿到被禁的 Node REPL），所以只有授权了完全访问才给开
  if (workflow === 'alwaysOn' && mode !== 'yolo') {
    throw new Error('workflow 只有在这台电脑授权"完全访问"后才能用（它起的子代理不受自主模式的工具限制）。请把 mode 设为 yolo；'
      + '如果 yolo 被拒绝，说明这台电脑没有授权，也就不能用 workflow');
  }
  workflow = workflow === 'alwaysOn' ? workflow : '';
  if (goal && mode === 'plan') throw new Error('goal 模式不能和 plan 模式一起用：plan 模式下不会自动续跑，请用 guarded 或更高');
  if (args?.effort != null) throw new Error('暂不支持 effort：无界面模式没有指定推理强度的入口，用的是该模型自己的默认档');
  const useDefault = args?.model == null || String(args.model).trim() === '';
  const model = useDefault ? DEFAULT_MODEL : String(args.model).trim();
  const selection = model ? resolveModel(model) : null;
  // 默认模型配错了也要报错，不能悄悄退回别的模型：那等于在这台电脑上按没批准过的模型花钱
  if (model && !selection) throw new Error(modelError(model, useDefault));
  if (selection && MODEL_ALLOW.length && !MODEL_ALLOW.some((a) => { const r = resolveModel(a); return r?.providerId === selection.providerId && r?.modelId === selection.modelId; })) {
    throw new Error(`模型 ${selection.label} 不在这台电脑允许的名单里（ZCODE_REMOTE_MODEL_ALLOW）。允许的：${MODEL_ALLOW.join(' ; ')}`);
  }
  if (mode === 'yolo' && !FULL_ACCESS) {
    throw new Error('这台电脑没有授权"完全访问"。默认只能用自主模式（guarded）或计划模式（plan）；'
      + '要用完全访问，需由这台电脑的所有者在 start.cmd 里把 FULL_ACCESS 设为 on 后重启服务');
  }
  const cwd = resolveCwd(args?.cwd);
  const resume = String(args?.resume ?? '').trim();
  if (resume && !ownsSession(resume)) throw new Error(`会话 ${resume} 不是本服务创建的，不能续聊`);
  const running = runningJobs();
  if (running.length >= MAX_CONCURRENT) throw new Error(`这台电脑上已有 ${running.length} 个任务在跑（上限 ${MAX_CONCURRENT}），等它们结束再派`);
  if (!fs.existsSync(LAUNCHER)) throw new Error(`这台电脑缺少无窗口启动器 ${LAUNCHER}，请运行 build-launcher.ps1 重新生成`);

  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const jobId = `job_${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}_${Math.random().toString(36).slice(2, 6)}`;
  const dir = path.join(JOBS_DIR, jobId);
  fs.mkdirSync(dir, { recursive: true });
  const modelConfig = selection ? writeModelConfig(dir, selection) : '';
  writeJson(path.join(dir, 'meta.json'), {
    id: jobId, createdAt: Date.now(), prompt, cwd, mode, resume, goal, workflow, maxMs: MAX_MINUTES * 60000, zcodeCli: ZCODE_CJS,
    model: selection?.label ?? '', providerId: selection?.providerId ?? '', modelId: selection?.modelId ?? '', modelConfig,
  });

  const cmdline = `"${LAUNCHER}" "${process.execPath}" "${SELF}" --run-job "${dir}"`;
  const pid = launchViaWmi(cmdline, cwd);
  if (!pid) throw new Error('任务执行器启动失败（WMI），请看这台电脑上服务的 stderr 日志');
  writeJson(path.join(dir, 'runner.json'), { pid, startedAt: Date.now() });
  log(`任务 ${jobId} 已启动 pid=${pid} mode=${mode}${selection ? ` model=${selection.label}` : ''} cwd=${cwd}`);

  const wait = clampWait(args?.waitSeconds);
  return wait > 0 ? waitJob(jobId, wait) : formatResult(readState(jobId), jobId);
}

async function callWait(args) {
  const jobId = String(args?.jobId ?? '').trim();
  const state = readState(jobId);
  if (!state) throw new Error(`找不到任务：${jobId || '(空)'}`);
  const wait = clampWait(args?.waitSeconds);
  return state.status === 'running' && wait > 0 ? waitJob(jobId, wait) : formatResult(state, jobId);
}

function callCancel(args) {
  const jobId = String(args?.jobId ?? '').trim();
  let state = readState(jobId);
  if (!state) throw new Error(`找不到任务：${jobId || '(空)'}`);
  if (state.status === 'running') {
    killTree(readJson(path.join(state.dir, 'runner.json'))?.pid);
    // 执行器被强杀时来不及写 done.json，这里替它记一笔；若它其实刚好正常跑完，就以它的记录为准
    if (!readJson(path.join(state.dir, 'done.json'))) writeJson(path.join(state.dir, 'done.json'), { finishedAt: Date.now(), cancelled: true });
    // 执行器是被强杀的，来不及删自己那份含密钥的模型配置副本
    if (state.meta.modelConfig) fs.rmSync(state.meta.modelConfig, { force: true });
    state = readState(jobId);
  }
  return formatResult(state, jobId);
}

// 等待秒数压在 55 以内：留出余量，别撞上 MCP 客户端常见的 60 秒默认超时
function clampWait(v) {
  const n = v == null ? WAIT_SECONDS : Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(55, Math.round(n))) : WAIT_SECONDS;
}

const MODE_DOC = 'guarded = 自主模式（默认）：自动干活，ZCode 觉得有风险的操作会要求授权，无人值守时没人能批准，所以这类操作会被拒绝；不带会话管理工具、Node REPL 和 workflow 工具。'
  + 'plan = 计划模式：尽量只读分析，但不是强制，它仍能读这台电脑上任何文件、也可能执行命令。'
  + 'yolo = 完全访问：读写文件、运行命令、访问网络都不再询问；需要这台电脑的所有者事先授权，未授权时会被拒绝';
const TOOLS = [{
  name: 'zcode_run',
  description: '把一项任务派给"服务端电脑"上的 ZCode 编程 Agent 去做（写代码、改文件、执行命令、分析问题都可以）。任务在服务端电脑上运行，所有路径都是服务端电脑上的路径。它不保证一次等到结果：返回"运行中"时，拿任务 ID 调用 zcode_wait 续等。',
  inputSchema: {
    type: 'object',
    properties: {
      prompt: { type: 'string', minLength: 1, description: '要交给 ZCode 的任务说明' },
      cwd: { type: 'string', description: '服务端电脑上的绝对路径，任务在这个目录里干活。不填用默认工作区' },
      mode: { type: 'string', enum: MODES, description: `权限模式，默认自主模式（guarded）。${MODE_DOC}` },
      resume: { type: 'string', description: '上一轮结果里的会话ID。带上它就接着同一个会话继续，ZCode 记得之前聊过什么' },
      waitSeconds: { type: 'integer', minimum: 0, maximum: 55, description: `这次最多等多少秒，默认 ${WAIT_SECONDS}。填 0 就是派完立刻返回任务 ID` },
      goal: { type: 'boolean', description: '把这次任务按 ZCode 的 Goal 模式跑（等价 zcode --target）：prompt 会被当成“可校验的目标”，每轮结束自动验证，没达成会自己继续迭代，直到达成才结束。适合一句话说得清、要多轮才能做完的活。不能和 plan 模式一起用。' },
      workflow: { type: 'string', enum: ['disabled', 'alwaysOn'], description: '让 ZCode 用动态 workflow 编排子代理（等价 --workflow-mode alwaysOn）。只有服务端授权了完全访问才可用（mode 必须同时是 yolo）：workflow 起的子代理不受自主模式的工具限制，所以自主模式和计划模式下传了会被拒绝。不传就是不开。' },
      model: { type: 'string', description: '这次任务用哪个模型，写成"供应商/模型"，供应商可以写名称也可以写 id（例：octopus/deepseek-v4.1-flash）。只能用服务端电脑上自己配置的个人供应商的模型；填错会直接报错，不会悄悄换模型。不填用服务端默认（start.cmd 的 ZCODE_REMOTE_MODEL，再没有就用 ZCode 自己的默认）' },
    },
    required: ['prompt'],
    additionalProperties: false,
  },
}, {
  name: 'zcode_wait',
  description: '等待一个还在运行的 ZCode 任务（用 zcode_run 返回的任务 ID），拿到最终结果；或者只查一下进度。',
  inputSchema: {
    type: 'object',
    properties: {
      jobId: { type: 'string', minLength: 1, description: 'zcode_run 返回的任务 ID' },
      waitSeconds: { type: 'integer', minimum: 0, maximum: 55, description: `这次最多等多少秒，默认 ${WAIT_SECONDS}。填 0 只查进度不等` },
    },
    required: ['jobId'],
    additionalProperties: false,
  },
}, {
  name: 'zcode_cancel',
  description: '终止一个还在运行的 ZCode 任务（用任务 ID）。',
  inputSchema: {
    type: 'object',
    properties: {
      jobId: { type: 'string', minLength: 1, description: 'zcode_run 返回的任务 ID' },
    },
    required: ['jobId'],
    additionalProperties: false,
  },
}];

// ---- stdio JSON-RPC 循环（MCP 传输：换行分隔的 JSON）----
// 必须带 jsonrpc:"2.0"：严格按官方 SDK 校验的客户端（如 supergateway 网关）会丢弃缺字段的消息
function send(obj) { process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...obj }) + '\n'); }

function serve() {
  ensureDirs();
  cleanupJobs();
  const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on('line', async (line) => {
    if (!line.trim()) return;
    let msg;
    try { msg = JSON.parse(line); } catch { return; }
    if (Array.isArray(msg)) return send({ id: msg[0]?.id ?? null, error: { code: -32600, message: '不支持 batch 请求' } });
    if (msg.id == null) return; // 通知（如 notifications/initialized）不响应
    if (msg.method === 'initialize') {
      send({ id: msg.id, result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'zcode-remote', version: '1.1.0' },
        instructions: '这些工具把任务派给另一台电脑（服务端）上的 ZCode 编程 Agent，用的是那台电脑的模型套餐。长任务用 zcode_run → zcode_wait 的方式等结果。'
          + '\n常用打法：'
          + '\n1) 强模型定计划，ZCode 实现：自己把计划写清楚，把计划原文放进 prompt（mode 用 guarded）让 ZCode 照着做。'
          + '\n2) 想让 ZCode 先调研/出方案：mode 用 plan（尽量只读）。'
          + '\n3) 一句话说得清、要多轮迭代的活：goal: true，prompt 写成可校验的目标（如“修复所有 TS 编译错误并让测试全过”）。ZCode 每轮自动验证，没达成会自己继续。'
          + '\n4) 想让它动态编排子代理：workflow: "alwaysOn"，并且只有服务端授权了完全访问才可用（mode 同时设为 yolo）；否则别传。'
          + '\n5) 想指定模型：model: "供应商/模型"（如 octopus/deepseek-v4.1-flash），只能用服务端电脑上自己配置的个人供应商的模型；不传用服务端默认模型。',
      }});
    } else if (msg.method === 'ping') {
      send({ id: msg.id, result: {} });
    } else if (msg.method === 'tools/list') {
      send({ id: msg.id, result: { tools: TOOLS } });
    } else if (msg.method === 'tools/call') {
      const name = msg.params?.name;
      const handlers = { zcode_run: callRun, zcode_wait: callWait, zcode_cancel: callCancel };
      try {
        const text = await handlers[name]?.(msg.params?.arguments);
        if (text == null) throw new Error(`未知工具: ${name}`);
        send({ id: msg.id, result: { content: [{ type: 'text', text }] } });
      } catch (e) {
        log(`tools/call ${name} 失败:`, e.message);
        send({ id: msg.id, result: { content: [{ type: 'text', text: `调用失败: ${e.message}` }], isError: true } });
      }
    } else {
      // 回"方法不存在"而不是空结果：新协议的客户端靠这个信号回落到旧协议
      send({ id: msg.id, error: { code: -32601, message: `不支持的方法: ${msg.method}` } });
    }
  });

  if (!fs.existsSync(ZCODE_CJS)) log(`警告: 找不到 ZCode CLI ${ZCODE_CJS}，可用 ZCODE_REMOTE_ZCODE_CLI 指定`);
  if (DEFAULT_MODE_RAW !== DEFAULT_MODE) log(`警告: 默认模式写的是 ${DEFAULT_MODE_RAW}，但没有授权完全访问，已按 ${DEFAULT_MODE} 处理`);
  if (DEFAULT_MODEL && !resolveModel(DEFAULT_MODEL)) log(`警告: 默认模型 ${DEFAULT_MODEL} 用不了（${modelError(DEFAULT_MODEL)}），派任务时会报错`);
  log(`ready: mode=${DEFAULT_MODE} fullAccess=${FULL_ACCESS ? 'on' : 'off'} roots=${ALLOW_ROOTS.join(';')}`);
}

// ---- 自检 ----
// 端口上有没有人在监听
function portInUse(port) {
  return new Promise((resolve) => {
    const s = net.connect(port, '127.0.0.1');
    const done = (ok) => { s.destroy(); resolve(ok); };
    s.setTimeout(1500, () => done(false));
    s.on('connect', () => done(true));
    s.on('error', () => done(false));
  });
}
// 读防火墙里针对网关程序的入站放行规则（只读查询）。查询失败返回 null，一条都没有返回空数组。
// 注意：没有规则时 Get-NetFirewallApplicationFilter 会抛"找不到"并让 PowerShell 以失败退出，
// 所以不能看退出码，要在脚本里按错误类型区分"没有"和"真失败"
function firewallRules() {
  const q = (s) => String(s).replace(/'/g, "''");
  const ps = "[Console]::OutputEncoding = [Text.Encoding]::UTF8; "
    + `$r = $null; try { `
    + `$r = Get-NetFirewallApplicationFilter -Program '${q(GATEWAY_EXE)}' -ErrorAction Stop | Get-NetFirewallRule -ErrorAction Stop `
    + "| Where-Object { $_.Direction -eq 'Inbound' -and $_.Action -eq 'Allow' -and $_.Enabled -eq 'True' } | ForEach-Object { "
    + "'{0}｜来源={1}｜网络={2}' -f $_.DisplayName, (($_ | Get-NetFirewallAddressFilter).RemoteAddress -join ','), $_.Profile }; "
    + "if ($r) { $r } else { 'NONE' } "
    + "} catch { if ($_.FullyQualifiedErrorId -like 'CmdletizationQuery_NotFound*') { 'NONE' } else { 'ERROR ' + $_.Exception.Message } }; exit 0";
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { windowsHide: true, timeout: 60000, encoding: 'utf8' });
  const lines = (r.stdout || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  if (r.error || r.status !== 0 || lines.some((l) => l.startsWith('ERROR'))) return null;
  return lines[0] === 'NONE' ? [] : lines;
}
function countKeys() {
  return readText(KEY_FILE).split(/\r?\n/).filter((s) => s.trim()).length;
}

async function doctor() {
  const mark = (ok) => (ok ? 'OK  ' : '缺失');
  const builtin = findBuiltinProviderConfig();
  console.log(`ZCode CLI      ${mark(fs.existsSync(ZCODE_CJS))} ${ZCODE_CJS}`);
  console.log(`内置模型配置   ${mark(builtin)} ${builtin || '（没找到）'}`);
  console.log(`个人模型配置   ${mark(fs.existsSync(PERSONAL_PROVIDER_CONFIG))} ${PERSONAL_PROVIDER_CONFIG}`);
  console.log(`无窗口启动器   ${mark(fs.existsSync(LAUNCHER))} ${LAUNCHER}`);
  console.log(`网关程序       ${mark(fs.existsSync(GATEWAY_EXE))} ${GATEWAY_EXE}`);
  console.log(`接入密钥       ${countKeys()} 把（${KEY_FILE}，一行一把）`);
  console.log(`默认权限模式   ${MODES.includes(DEFAULT_MODE) ? DEFAULT_MODE : `${DEFAULT_MODE}（不合法，应为 ${MODES.join(' / ')}）`}`);
  const models = listPersonalModels();
  // 白名单里的每一项也按"供应商/模型"解析一遍，解析不了的直接显示出来
  const allowedIds = new Set(), badAllow = [];
  for (const a of MODEL_ALLOW) { const r = resolveModel(a); if (r) allowedIds.add(`${r.providerId}/${r.modelId}`); else badAllow.push(a); }
  const inAllow = (sel) => !MODEL_ALLOW.length || allowedIds.has(`${sel.providerId}/${sel.modelId}`);
  const defSel = DEFAULT_MODEL ? resolveModel(DEFAULT_MODEL) : null;
  const defNote = !DEFAULT_MODEL ? '（未设：用 ZCode 自己的默认）'
    : !defSel ? `${DEFAULT_MODEL}（用不了：${modelError(DEFAULT_MODEL)}）`
      : !inAllow(defSel) ? `${defSel.label}（不在白名单里，派任务会报错）` : defSel.label;
  console.log(`默认模型       ${defNote}`);
  console.log(`模型白名单     ${MODEL_ALLOW.length ? MODEL_ALLOW.join(' ; ') : '（不设：下面列出的都可以用）'}${badAllow.length ? `  ⚠ 解析不了：${badAllow.join(' ; ')}` : ''}`);
  console.log(`可指定的模型   ${models.length ? '（zcode_run 的 model 参数填"供应商/模型"）' : '（个人模型配置里没有启用中的个人供应商）'}`);
  for (const p of models) console.log(`               ${p.name}  ${p.models.map((m) => (inAllow({ providerId: p.providerId, modelId: m }) ? m : `${m}（名单外）`)).join(', ')}`);
  console.log(`完全访问       ${FULL_ACCESS ? '已授权，调用方可以用 yolo' : '未授权，调用方用 yolo 会被拒绝'}`);
  console.log(`允许的工作目录 ${ALLOW_ROOTS.join(' ; ')}`);
  console.log(`限制           单任务最长 ${MAX_MINUTES} 分钟 / 最多同时 ${MAX_CONCURRENT} 个 / 默认等 ${WAIT_SECONDS} 秒`);
  const states = listJobIds().map((id) => readState(id)).filter(Boolean);
  const stuck = states.filter((s) => s.status === 'running');
  console.log(`任务记录       共 ${states.length} 个，运行中 ${stuck.length} 个${stuck.length ? `：${stuck.map((s) => s.meta.id).join(', ')}（查进度用 zcode_wait，不要了用 zcode_cancel）` : ''}`);

  const port = Number(process.env.PORT) || 8000;
  console.log(`服务           ${(await portInUse(port)) ? `在跑，端口 ${port}` : `没在跑（端口 ${port} 没有监听）`}`);
  const rules = firewallRules();
  if (rules === null) {
    console.log('防火墙         查询失败。手动放行：powershell -ExecutionPolicy Bypass -File open-firewall.ps1 -RemoteAddress <对方IP>');
  } else if (!rules.length) {
    console.log('防火墙         没有针对网关的入站放行规则：局域网连不进来（只在本机用就没问题）');
  } else {
    console.log('防火墙         网关的入站放行规则：');
    for (const line of rules) console.log(`               ${line}`);
    if (rules.some((l) => /来源=(Any)?｜/.test(l))) {
      console.log('  ⚠ 有规则对所有来源放行，"只放行指定 IP"被架空了。多半是首次启动时在 Windows 弹窗里点了"允许访问"，');
      console.log('    建议到"高级安全 Windows Defender 防火墙 → 入站规则"里把它删掉。');
    }
  }
}

// 真跑一个最小任务：会消耗一点套餐额度，但能在 ZCode 升级后确认整条链路还通
async function smoke() {
  await doctor();
  ensureDirs();
  cleanupJobs();
  console.log('\n实跑一个最小任务（会消耗一点套餐额度）…');
  const t0 = Date.now();
  try {
    console.log(`\n${await callRun({ prompt: '只回复两个字：收到', mode: 'plan', waitSeconds: 55 })}`);
  } catch (e) {
    console.log(`\n失败: ${e.message}`);
  }
  console.log(`\n（耗时 ${Math.round((Date.now() - t0) / 1000)} 秒）`);
}

// 往密钥文件追加一把。一行一把：给每台设备发不同的密钥，撤销时只删那一行
function newKey() {
  const old = readText(KEY_FILE).split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const key = randomBytes(24).toString('base64url');
  fs.writeFileSync(KEY_FILE, `${[...old, key].join('\n')}\n`);
  console.log(`已追加一把新密钥，现在共 ${old.length + 1} 把。重启服务后生效。\n\n${key}\n\n撤销某一把：删掉 ${KEY_FILE} 里对应那一行，再重启服务。`);
}

if (process.argv[2] === '--run-job') runJob(process.argv[3]);
else if (process.argv[2] === '--new-key') newKey();
else if (process.argv[2] === '--doctor') await doctor();
else if (process.argv[2] === '--smoke') await smoke();
else serve();
