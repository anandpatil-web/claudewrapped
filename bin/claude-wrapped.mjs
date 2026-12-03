#!/usr/bin/env node

// cli/claude-wrapped.ts
import { createReadStream, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";
import { homedir } from "node:os";
import { join, relative, resolve } from "node:path";
import { createInterface } from "node:readline";

// src/core/taxonomy.ts
var EXT_LANG = {
  ts: "TypeScript",
  tsx: "TypeScript",
  mts: "TypeScript",
  cts: "TypeScript",
  js: "JavaScript",
  jsx: "JavaScript",
  mjs: "JavaScript",
  cjs: "JavaScript",
  py: "Python",
  ipynb: "Python",
  rb: "Ruby",
  go: "Go",
  rs: "Rust",
  java: "Java",
  kt: "Kotlin",
  swift: "Swift",
  m: "Objective-C",
  c: "C",
  h: "C",
  cpp: "C++",
  cc: "C++",
  hpp: "C++",
  cs: "C#",
  php: "PHP",
  scala: "Scala",
  dart: "Dart",
  lua: "Lua",
  r: "R",
  jl: "Julia",
  ex: "Elixir",
  exs: "Elixir",
  html: "HTML",
  htm: "HTML",
  css: "CSS",
  scss: "SCSS",
  sass: "SCSS",
  less: "CSS",
  vue: "Vue",
  svelte: "Svelte",
  astro: "Astro",
  md: "Markdown",
  mdx: "Markdown",
  json: "JSON",
  yml: "YAML",
  yaml: "YAML",
  toml: "TOML",
  sql: "SQL",
  sh: "Shell",
  bash: "Shell",
  zsh: "Shell",
  glsl: "GLSL",
  frag: "GLSL",
  vert: "GLSL",
  wgsl: "WGSL",
  graphql: "GraphQL",
  gql: "GraphQL",
  prisma: "Prisma",
  sol: "Solidity",
  zig: "Zig",
  hs: "Haskell",
  xml: "XML",
  svg: "SVG",
  tf: "Terraform",
  dockerfile: "Docker"
};
var CONFIG_LANGS = /* @__PURE__ */ new Set(["JSON", "YAML", "TOML", "Markdown", "XML", "SVG"]);
function extOf(path) {
  const base = path.split(/[\\/]/).pop() ?? "";
  if (/^dockerfile/i.test(base)) return "dockerfile";
  const i = base.lastIndexOf(".");
  if (i <= 0) return void 0;
  return base.slice(i + 1).toLowerCase();
}
var FILE_FRAMEWORKS = [
  [/next\.config\.|\/app\/.*\/page\.tsx$/, "Next.js"],
  [/vite\.config\./, "Vite"],
  [/tailwind\.config\./, "Tailwind CSS"],
  [/\.svelte$/, "Svelte"],
  [/\.vue$/, "Vue"],
  [/\.astro$/, "Astro"],
  [/remix\.config\.|\/routes\/.*\.tsx$/, "Remix"],
  [/\.tsx$|\.jsx$/, "React"],
  [/\.prisma$/, "Prisma"],
  [/dockerfile|docker-compose/i, "Docker"],
  [/\.swift$/, "SwiftUI"],
  [/manage\.py$|settings\.py$/, "Django"],
  [/\.glsl$|\.frag$|\.vert$/, "WebGL shaders"]
];
var CMD_FRAMEWORKS = [
  [/\bnext (dev|build|start)\b|create-next-app/, "Next.js"],
  [/\bvite\b/, "Vite"],
  [/\btailwind/, "Tailwind CSS"],
  [/\bthree\b|@react-three/, "Three.js"],
  [/\bgsap\b/, "GSAP"],
  [/\bvitest\b/, "Vitest"],
  [/\bjest\b/, "Jest"],
  [/\bplaywright\b/, "Playwright"],
  [/\bpytest\b/, "pytest"],
  [/\bdjango|manage\.py/, "Django"],
  [/\bflask\b/, "Flask"],
  [/\bfastapi|uvicorn/, "FastAPI"],
  [/\bcargo\b/, "Cargo"],
  [/\bxcodebuild|swift build|xcrun\b/, "Xcode"],
  [/\bdocker\b/, "Docker"],
  [/\bprisma\b/, "Prisma"],
  [/\bsupabase\b/, "Supabase"],
  [/\bvercel\b/, "Vercel"],
  [/\bnetlify\b/, "Netlify"],
  [/\bexpo\b/, "Expo"],
  [/\bremix\b/, "Remix"],
  [/\bastro\b/, "Astro"],
  [/\bstorybook\b/, "Storybook"],
  [/\bshopify\b/, "Shopify"],
  [/\bblender\b/, "Blender"],
  [/\bffmpeg\b/, "FFmpeg"]
];
var TOOL_KIND = {
  Write: "write",
  Edit: "edit",
  MultiEdit: "edit",
  NotebookEdit: "edit",
  str_replace_based_edit_tool: "edit",
  Read: "read",
  NotebookRead: "read",
  Bash: "bash",
  BashOutput: "bash",
  KillShell: "bash",
  Grep: "search",
  Glob: "search",
  LS: "search",
  ToolSearch: "search",
  WebSearch: "web",
  WebFetch: "web",
  Task: "agent",
  Agent: "agent",
  Workflow: "agent",
  TodoWrite: "plan",
  ExitPlanMode: "plan",
  EnterPlanMode: "plan"
};
function toolFamily(name) {
  if (!name.startsWith("mcp__")) return name;
  const server = name.split("__")[1] ?? "mcp";
  if (/^[0-9a-f]{8}-/.test(server)) return "Connectors";
  const pretty = {
    Claude_Browser: "Browser",
    Claude_Preview: "Browser",
    "claude-in-chrome": "Chrome",
    ccd_turn: "Task list",
    ccd_session: "Sessions",
    Control_Chrome: "Chrome",
    Figma: "Figma",
    Blender: "Blender",
    blender: "Blender"
  };
  return pretty[server] ?? server.replace(/[_-]+/g, " ");
}
var REVISIONS = [
  { id: "fix", label: "Fix this bug", re: /\b(fix|bug|broken|not working|doesn'?t work|isn'?t working|error|crash(es|ing)?)\b/ },
  { id: "better", label: "Make it better", re: /\b(make it|much|even|way) better\b|\bimprove\b|\benhance\b|\brefine\b|\bpolish\b/ },
  { id: "minimal", label: "Make it more minimal", re: /\bminimal|\bsimplif|\bcleaner\b|\bless clutter|\bdeclutter|\bstrip (it )?back/ },
  { id: "another", label: "Try another approach", re: /\banother (approach|way|option|version|idea)|\btry (again|something else|a different)|\balternative/ },
  { id: "prod", label: "Make it production-ready", re: /\bproduction[- ]?ready|\bproduction\b|\bship it\b|\bdeploy/ },
  { id: "animate", label: "Improve the animations", re: /\banimat|\bmotion\b|\btransition|\bsmooth(er)?\b|\beasing/ },
  { id: "faster", label: "Make it faster", re: /\bfaster\b|\bperformance\b|\boptimi[sz]|\blag(gy)?\b|\bslow\b/ },
  { id: "responsive", label: "Make it work on mobile", re: /\bresponsive|\bmobile\b/ },
  { id: "undo", label: "Undo that", re: /\brevert\b|\bundo\b|\bgo back\b|\broll ?back\b|\bput it back\b/ },
  { id: "explain", label: "Explain this to me", re: /\bexplain\b|\bwhy (is|does|did|are)\b|\bwhat does\b|\bhow does\b/ },
  { id: "test", label: "Write the tests", re: /\btests?\b|\bunit test|\bcoverage\b/ },
  { id: "nudge", label: "Nudge the pixels", re: /\b(bigger|smaller|spacing|padding|margin|font|align|colou?r|darker|lighter)\b/ }
];

// src/core/ingest.ts
var NON_HUMAN_PREFIX = /^\s*<(local-command-stdout|local-command-stderr|local-command-caveat|system-reminder|task-notification|bash-stdout|bash-stderr|user-memory-input|command-stdout)/i;
var COMMAND_PREFIX = /^\s*<command-(name|message|args)>/i;
var INTERRUPT = /^\s*\[Request interrupted/i;
function projectKeyFromPath(path) {
  const segs = path.split(/[\\/]/).filter(Boolean);
  for (let i = segs.length - 2; i >= 0; i--) if (segs[i].startsWith("-")) return segs[i];
  const pi = segs.lastIndexOf("projects");
  if (pi >= 0 && segs.length > pi + 2) return segs[pi + 1];
  return null;
}
function baseName(p2) {
  const parts = p2.replace(/[\\/]+$/, "").split(/[\\/]/);
  return (parts.pop() || "").trim() || "home";
}
var CHAT_PROJECT = "__claude_ai__";
function promptEvent(text, t, session, project, command) {
  const lower = text.toLowerCase();
  let cats = 0;
  if (!command) REVISIONS.forEach((r, i) => {
    if (r.re.test(lower)) cats |= 1 << i;
  });
  return {
    t,
    session,
    project,
    cats,
    len: text.length,
    question: !command && /\?\s*$|^(how|what|why|can|could|is|are|does|do|should|which|where|when)\b/i.test(text.trim()),
    command
  };
}
function chatText(m) {
  if (Array.isArray(m?.content)) {
    const t = m.content.filter((b) => b?.type === "text" && typeof b.text === "string").map((b) => b.text).join("\n");
    if (t.trim()) return t;
  }
  return typeof m?.text === "string" ? m.text : "";
}
var SCRATCH = /scratch-workspaces|\/private\/tmp|\/var\/folders|^\/tmp/;
function isFiniteNum(n) {
  return typeof n === "number" && Number.isFinite(n);
}
var Ingestor = class {
  seen = /* @__PURE__ */ new Set();
  asst = /* @__PURE__ */ new Map();
  toolIds = /* @__PURE__ */ new Set();
  toolErrIds = /* @__PURE__ */ new Set();
  projectRoots = /* @__PURE__ */ new Map();
  // key -> shortest cwd seen
  sessionFirstCwd = /* @__PURE__ */ new Map();
  files = /* @__PURE__ */ new Set();
  fileKeys = /* @__PURE__ */ new Set();
  versions = /* @__PURE__ */ new Set();
  entrypoints = /* @__PURE__ */ new Set();
  ds = {
    prompts: [],
    assistants: [],
    tools: [],
    activity: /* @__PURE__ */ new Map(),
    sessionProject: /* @__PURE__ */ new Map(),
    projects: /* @__PURE__ */ new Map(),
    errors: { apiErrors: 0, toolErrors: 0, retries: 0, interrupts: 0 },
    frameworks: /* @__PURE__ */ new Map(),
    coverage: {
      files: 0,
      bytes: 0,
      lines: 0,
      parsedRecords: 0,
      corruptLines: 0,
      duplicateRecords: 0,
      duplicateAssistantBlocks: 0,
      skippedRecords: 0,
      recordsWithoutTimestamp: 0,
      assistantWithoutUsage: 0,
      versions: [],
      entrypoints: [],
      firstTimestamp: null,
      lastTimestamp: null
    }
  };
  ctxKey = null;
  beginFile(ctx, bytes = 0) {
    this.files.add(ctx.path);
    this.ds.coverage.files = this.files.size;
    this.ds.coverage.bytes += bytes;
    this.ctxKey = projectKeyFromPath(ctx.path);
  }
  /** Feed one raw JSONL line. */
  addLine(line) {
    if (!line) return;
    const trimmed = line.trim();
    if (!trimmed) return;
    this.ds.coverage.lines++;
    if (!/"type"\s*:\s*"(user|assistant|system)"/.test(trimmed)) {
      if (trimmed[0] !== "{" || trimmed[trimmed.length - 1] !== "}") this.ds.coverage.corruptLines++;
      else this.ds.coverage.skippedRecords++;
      return;
    }
    let o;
    try {
      o = JSON.parse(trimmed);
    } catch {
      this.ds.coverage.corruptLines++;
      return;
    }
    if (!o || typeof o !== "object") {
      this.ds.coverage.corruptLines++;
      return;
    }
    this.addRecord(o);
  }
  addRecord(o) {
    const type = o.type;
    if (type !== "user" && type !== "assistant" && type !== "system") {
      this.ds.coverage.skippedRecords++;
      return;
    }
    this.ds.coverage.parsedRecords++;
    const uuid = typeof o.uuid === "string" ? o.uuid : void 0;
    if (uuid) {
      if (this.seen.has(uuid)) {
        this.ds.coverage.duplicateRecords++;
        return;
      }
      this.seen.add(uuid);
    }
    if (typeof o.version === "string") this.versions.add(o.version);
    if (typeof o.entrypoint === "string") this.entrypoints.add(o.entrypoint);
    const t = typeof o.timestamp === "string" || typeof o.timestamp === "number" ? new Date(o.timestamp).getTime() : NaN;
    if (!Number.isFinite(t)) this.ds.coverage.recordsWithoutTimestamp++;
    else {
      const c = this.ds.coverage;
      if (c.firstTimestamp === null || t < c.firstTimestamp) c.firstTimestamp = t;
      if (c.lastTimestamp === null || t > c.lastTimestamp) c.lastTimestamp = t;
    }
    const session = typeof o.sessionId === "string" ? o.sessionId : typeof o.session_id === "string" ? o.session_id : "unknown-session";
    const project = this.resolveProject(session, typeof o.cwd === "string" ? o.cwd : void 0);
    const sidechain = o.isSidechain === true || typeof o.agentId === "string";
    if (type === "system") {
      if (o.subtype === "api_error" || o.level === "error") {
        this.ds.errors.apiErrors++;
        if (isFiniteNum(o.retryAttempt) && o.retryAttempt > 0) this.ds.errors.retries++;
      }
      return;
    }
    if (Number.isFinite(t)) this.touch(session, t);
    if (type === "user") this.handleUser(o, t, session, project, sidechain);
    else this.handleAssistant(o, t, session, project, sidechain);
  }
  touch(session, t) {
    let arr = this.ds.activity.get(session);
    if (!arr) this.ds.activity.set(session, arr = []);
    arr.push(t);
  }
  resolveProject(session, cwd) {
    let key = this.ctxKey;
    if (cwd && !this.sessionFirstCwd.has(session)) this.sessionFirstCwd.set(session, cwd);
    if (!key) {
      const root = this.sessionFirstCwd.get(session) ?? cwd;
      key = root ? root.replace(/[\\/]/g, "-") : "unknown-project";
    }
    if (cwd && key) {
      const prev = this.projectRoots.get(key);
      if (!prev || cwd.length < prev.length) this.projectRoots.set(key, cwd);
    }
    if (!this.ds.sessionProject.has(session)) this.ds.sessionProject.set(session, key);
    return this.ds.sessionProject.get(session);
  }
  handleUser(o, t, session, project, sidechain) {
    const content = o.message?.content;
    if (Array.isArray(content)) {
      for (const b of content) {
        if (b && b.type === "tool_result" && b.is_error === true) {
          const id = b.tool_use_id ?? `${o.uuid}`;
          if (!this.toolErrIds.has(id)) {
            this.toolErrIds.add(id);
            this.ds.errors.toolErrors++;
          }
        }
      }
    }
    const text = humanPromptText(o);
    if (text === null) {
      if (typeof content === "string" && INTERRUPT.test(content)) this.ds.errors.interrupts++;
      else if (Array.isArray(content) && content.some((b) => b?.type === "text" && INTERRUPT.test(b.text ?? "")))
        this.ds.errors.interrupts++;
      return;
    }
    if (sidechain) return;
    this.ds.prompts.push(promptEvent(text, t, session, project, COMMAND_PREFIX.test(text)));
  }
  /**
   * Add a claude.ai data export (the parsed `conversations.json`: an array of conversations, each
   * with `chat_messages`). Human messages become prompts (text is classified, then dropped);
   * every message timestamp feeds active time. There is no token or model data in these exports.
   */
  addChatExport(json) {
    const list = Array.isArray(json) ? json : Array.isArray(json?.conversations) ? json.conversations : [];
    const cov = this.ds.coverage.chat ??= { files: 0, conversations: 0, messages: 0, duplicateMessages: 0, firstTimestamp: null, lastTimestamp: null };
    cov.files++;
    const replies = this.ds.chatReplies ??= [];
    for (const c of list) {
      const msgs = c?.chat_messages;
      if (!c || typeof c !== "object" || !Array.isArray(msgs)) continue;
      const session = `chat:${typeof c.uuid === "string" ? c.uuid : cov.conversations}`;
      if (!this.ds.sessionProject.has(session)) {
        this.ds.sessionProject.set(session, CHAT_PROJECT);
        cov.conversations++;
      }
      for (const m of msgs) {
        if (!m || typeof m !== "object") continue;
        const id = typeof m.uuid === "string" ? `chat:${m.uuid}` : null;
        if (id) {
          if (this.seen.has(id)) {
            cov.duplicateMessages++;
            continue;
          }
          this.seen.add(id);
        }
        const t = new Date(m.created_at ?? m.updated_at ?? NaN).getTime();
        if (!Number.isFinite(t)) continue;
        cov.messages++;
        if (cov.firstTimestamp === null || t < cov.firstTimestamp) cov.firstTimestamp = t;
        if (cov.lastTimestamp === null || t > cov.lastTimestamp) cov.lastTimestamp = t;
        this.touch(session, t);
        if (m.sender === "human") {
          let text = chatText(m);
          if (!text.trim() && (Array.isArray(m.attachments) && m.attachments.length || Array.isArray(m.files) && m.files.length)) text = "[file]";
          if (!text.trim()) continue;
          const ev = promptEvent(text, t, session, CHAT_PROJECT, false);
          ev.chat = true;
          this.ds.prompts.push(ev);
        } else if (m.sender === "assistant") replies.push(t);
      }
    }
    return { conversations: list.length };
  }
  handleAssistant(o, t, session, project, sidechain) {
    const m = o.message ?? {};
    const id = typeof m.id === "string" ? m.id : typeof o.requestId === "string" ? o.requestId : o.uuid ?? `${session}:${t}`;
    const model = typeof m.model === "string" ? m.model : "unknown";
    if (o.isApiErrorMessage === true || model === "<synthetic>") {
      if (o.isApiErrorMessage === true) this.ds.errors.apiErrors++;
      return;
    }
    const u = m.usage;
    const hasUsage = !!u && typeof u === "object";
    const n = (v) => isFiniteNum(v) && v > 0 ? v : 0;
    const cc = hasUsage ? u.cache_creation : void 0;
    const split = !!cc && (isFiniteNum(cc.ephemeral_5m_input_tokens) || isFiniteNum(cc.ephemeral_1h_input_tokens));
    const w1h = split ? n(cc.ephemeral_1h_input_tokens) : 0;
    const wTotal = hasUsage ? n(u.cache_creation_input_tokens) : 0;
    const rec = {
      id,
      t,
      session,
      project,
      model,
      input: hasUsage ? n(u.input_tokens) : 0,
      output: hasUsage ? n(u.output_tokens) : 0,
      cacheRead: hasUsage ? n(u.cache_read_input_tokens) : 0,
      cacheWrite5m: split ? Math.max(0, wTotal - w1h) : wTotal,
      cacheWrite1h: w1h,
      cacheSplitKnown: split,
      sidechain,
      hasUsage
    };
    const prev = this.asst.get(id);
    if (prev) {
      this.ds.coverage.duplicateAssistantBlocks++;
      prev.input = Math.max(prev.input, rec.input);
      prev.output = Math.max(prev.output, rec.output);
      prev.cacheRead = Math.max(prev.cacheRead, rec.cacheRead);
      prev.cacheWrite5m = Math.max(prev.cacheWrite5m, rec.cacheWrite5m);
      prev.cacheWrite1h = Math.max(prev.cacheWrite1h, rec.cacheWrite1h);
      prev.cacheSplitKnown ||= rec.cacheSplitKnown;
      prev.hasUsage ||= rec.hasUsage;
      if (!Number.isFinite(prev.t) && Number.isFinite(t)) prev.t = t;
    } else {
      this.asst.set(id, rec);
    }
    if (Array.isArray(m.content)) {
      for (const b of m.content) if (b && b.type === "tool_use") this.handleTool(b, t, project);
    }
  }
  handleTool(b, t, project) {
    const tid = typeof b.id === "string" ? b.id : void 0;
    if (tid) {
      if (this.toolIds.has(tid)) return;
      this.toolIds.add(tid);
    }
    const name = typeof b.name === "string" ? b.name : "unknown";
    const input = b.input && typeof b.input === "object" ? b.input : {};
    const kind = name.startsWith("mcp__") ? "mcp" : TOOL_KIND[name] ?? "other";
    const ev = { t, name, project, kind };
    const fp = input.file_path ?? input.notebook_path ?? input.path;
    if (typeof fp === "string" && (kind === "write" || kind === "edit" || kind === "read")) {
      ev.ext = extOf(fp);
      if (kind !== "read") {
        ev.fileKey = fp;
        this.fileKeys.add(fp);
        for (const [re, fw] of FILE_FRAMEWORKS) if (re.test(fp.toLowerCase())) this.bumpFw(fw);
      }
    }
    if (kind === "bash" && typeof input.command === "string") {
      const cmd = input.command;
      ev.cmd = commandWord(cmd);
      const lower = cmd.toLowerCase();
      for (const [re, fw] of CMD_FRAMEWORKS) if (re.test(lower)) this.bumpFw(fw);
    }
    this.ds.tools.push(ev);
  }
  bumpFw(fw) {
    if (!fw) return;
    this.ds.frameworks.set(fw, (this.ds.frameworks.get(fw) ?? 0) + 1);
  }
  /** Finalise and return the dataset. Safe to call more than once. */
  finish() {
    this.ds.assistants = [...this.asst.values()];
    this.ds.coverage.assistantWithoutUsage = this.ds.assistants.filter((a) => !a.hasUsage).length;
    this.ds.coverage.versions = [...this.versions].sort(compareVersions);
    this.ds.coverage.entrypoints = [...this.entrypoints].sort();
    const projects = /* @__PURE__ */ new Map();
    const keys = new Set(this.ds.sessionProject.values());
    let scratch = 0;
    for (const key of keys) {
      const root = this.projectRoots.get(key);
      if (key === CHAT_PROJECT) {
        projects.set(key, { key, name: "claude.ai chats" });
        continue;
      }
      let name = root ? baseName(root) : decodeKey(key);
      if (root && SCRATCH.test(root) || /scratch/.test(key)) {
        name = "Scratch sessions";
        scratch++;
      }
      projects.set(key, { key, name });
    }
    if (scratch > 1) {
      const scratchKeys = [...projects.values()].filter((p2) => p2.name === "Scratch sessions").map((p2) => p2.key);
      const target = "__scratch__";
      projects.set(target, { key: target, name: "Scratch sessions" });
      for (const k of scratchKeys) projects.delete(k);
      const remap = (k) => scratchKeys.includes(k) ? target : k;
      for (const [s, k] of this.ds.sessionProject) this.ds.sessionProject.set(s, remap(k));
      for (const p2 of this.ds.prompts) p2.project = remap(p2.project);
      for (const a of this.ds.assistants) a.project = remap(a.project);
      for (const x of this.ds.tools) x.project = remap(x.project);
    }
    this.ds.projects = projects;
    return this.ds;
  }
};
function decodeKey(key) {
  const parts = key.split("-").filter(Boolean);
  return parts[parts.length - 1] || "project";
}
function compareVersions(a, b) {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  return a.localeCompare(b);
}
function commandWord(cmd) {
  const parts = cmd.split(/&&|\|\||;|\|/).map((s) => s.trim()).filter(Boolean);
  for (const p2 of parts) {
    const words = p2.split(/\s+/).filter((w2) => !/^[A-Z_]+=/.test(w2));
    const w = (words[0] || "").replace(/^.*\//, "");
    if (!w || ["cd", "echo", "export", "sleep", "true", "set", "source", "."].includes(w)) continue;
    if (w === "sudo" && words[1]) return words[1];
    return w.slice(0, 24);
  }
  return "shell";
}
function humanPromptText(o) {
  if (!o || o.type !== "user") return null;
  if (o.isMeta === true || o.isCompactSummary === true || o.isVisibleInTranscriptOnly === true) return null;
  if (o.toolUseResult !== void 0 || typeof o.sourceToolUseID === "string") return null;
  const kind = o.origin?.kind;
  if (typeof kind === "string" && kind !== "human") return null;
  const c = o.message?.content;
  let text = "";
  if (typeof c === "string") text = c;
  else if (Array.isArray(c)) {
    if (c.some((b) => b?.type === "tool_result")) return null;
    const texts = c.filter((b) => b?.type === "text" && typeof b.text === "string").map((b) => b.text);
    text = texts.join("\n");
    if (!text.trim() && c.some((b) => b?.type === "image")) text = "[image]";
  } else return null;
  if (!text.trim()) return null;
  if (INTERRUPT.test(text)) return null;
  if (NON_HUMAN_PREFIX.test(text)) return null;
  if (/^\s*Caveat: The messages below/i.test(text)) return null;
  return text;
}

// src/core/pricing.ts
var p = (input, output, cacheRead = input * 0.1) => ({ input, output, cacheRead });
var MODELS = [
  { match: /fable-5-2/, label: "Fable 5.2", family: "Fable", price: p(8, 40, 0.2) },
  { match: /fable-5-1/, label: "Fable 5.1", family: "Fable", price: p(10, 50, 0.25) },
  { match: /fable-5(?!-\d)/, label: "Fable 5", family: "Fable", price: p(10, 50, 1) },
  { match: /mythos-5-2/, label: "Mythos 5.2", family: "Mythos", price: p(8, 40, 0.2) },
  { match: /mythos-5-1/, label: "Mythos 5.1", family: "Mythos", price: p(10, 50, 0.25) },
  { match: /mythos-5(?!-\d)/, label: "Mythos 5", family: "Mythos", price: p(10, 50, 1) },
  { match: /opus-5-5/, label: "Opus 5.5", family: "Opus", price: p(4, 20, 0.2) },
  { match: /opus-5(?!-\d)/, label: "Opus 5", family: "Opus", price: p(5, 25) },
  { match: /opus-4-8/, label: "Opus 4.8", family: "Opus", price: p(5, 25) },
  { match: /opus-4-7/, label: "Opus 4.7", family: "Opus", price: p(5, 25) },
  { match: /opus-4-6/, label: "Opus 4.6", family: "Opus", price: p(5, 25) },
  { match: /opus-4-5/, label: "Opus 4.5", family: "Opus", price: p(5, 25) },
  { match: /opus-4-1/, label: "Opus 4.1", family: "Opus", price: p(15, 75) },
  { match: /opus-4(?!-\d)/, label: "Opus 4", family: "Opus", price: p(15, 75) },
  { match: /sonnet-5-5/, label: "Sonnet 5.5", family: "Sonnet", price: p(2, 10, 0.1) },
  { match: /sonnet-5(?!-\d)/, label: "Sonnet 5", family: "Sonnet", price: p(2, 10) },
  { match: /sonnet-4-6/, label: "Sonnet 4.6", family: "Sonnet", price: p(3, 15) },
  { match: /sonnet-4-5/, label: "Sonnet 4.5", family: "Sonnet", price: p(3, 15) },
  { match: /sonnet-4(?!-\d)/, label: "Sonnet 4", family: "Sonnet", price: p(3, 15) },
  { match: /haiku-5-5/, label: "Haiku 5.5", family: "Haiku", price: p(0.1, 0.5, 0.01) },
  { match: /haiku-4-5/, label: "Haiku 4.5", family: "Haiku", price: p(1, 5) },
  { match: /3-7-sonnet/, label: "Sonnet 3.7", family: "Sonnet", price: p(3, 15) },
  { match: /3-5-haiku/, label: "Haiku 3.5", family: "Haiku", price: p(0.8, 4) },
  // Families without reliable pricing still get a readable label
  { match: /opus/, label: "Opus", family: "Opus" },
  { match: /sonnet/, label: "Sonnet", family: "Sonnet" },
  { match: /haiku/, label: "Haiku", family: "Haiku" },
  { match: /fable/, label: "Fable", family: "Fable" }
];
function modelInfo(model) {
  const id = model.toLowerCase();
  for (const m of MODELS) if (m.match.test(id)) return { label: m.label, family: m.family, price: m.price };
  return { label: model, family: "Other" };
}

// src/core/report.ts
var DAY = 864e5;
var isChat = (session) => session.startsWith("chat:");
function makeLocal(timeZone) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    weekday: "short",
    hourCycle: "h23"
  });
  const wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const cache = /* @__PURE__ */ new Map();
  return (t) => {
    const k = Math.floor(t / 36e5);
    let v = cache.get(k);
    if (!v) {
      const parts = {};
      for (const p2 of fmt.formatToParts(new Date(t))) parts[p2.type] = p2.value;
      const year = +parts.year, month = +parts.month - 1, day = +parts.day;
      v = { year, month, day, hour: +parts.hour % 24, weekday: wd[parts.weekday] ?? 0, date: `${parts.year}-${parts.month}-${parts.day}` };
      cache.set(k, v);
    }
    return v;
  };
}
function activeIntervals(timestamps, thresholdMs) {
  const ts = timestamps.filter(Number.isFinite).sort((a, b) => a - b);
  const out = [];
  let cur = null;
  for (const t of ts) {
    if (cur && t - cur.end <= thresholdMs) cur.end = t;
    else {
      if (cur) out.push(cur);
      cur = { start: t, end: t };
    }
  }
  if (cur) out.push(cur);
  return out;
}
function totalMs(iv) {
  return iv.reduce((s, i) => s + (i.end - i.start), 0);
}
function longestStreak(dates) {
  const sorted = [...new Set(dates)].sort();
  let best = { length: 0, start: null, end: null };
  let runStart = 0;
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && dayDiff(sorted[i - 1], sorted[i]) !== 1) runStart = i;
    const len = i - runStart + 1;
    if (len > best.length) best = { length: len, start: sorted[runStart], end: sorted[i] };
  }
  return best;
}
function dayDiff(a, b) {
  return Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / DAY);
}
function rank(map, limit = 12) {
  return [...map.entries()].filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([name, count]) => ({ name, count }));
}
function bump(map, k, n = 1) {
  map.set(k, (map.get(k) ?? 0) + n);
}
function yearsIn(ds, timeZone) {
  const local = makeLocal(timeZone);
  const m = /* @__PURE__ */ new Map();
  for (const p2 of ds.prompts) if (Number.isFinite(p2.t)) {
    const y = local(p2.t).year;
    const v = m.get(y) ?? { prompts: 0, events: 0 };
    v.prompts++;
    m.set(y, v);
  }
  for (const arr of ds.activity.values()) for (const t of arr) {
    const y = local(t).year;
    const v = m.get(y) ?? { prompts: 0, events: 0 };
    v.events++;
    m.set(y, v);
  }
  return [...m.entries()].map(([year, v]) => ({ year, ...v })).sort((a, b) => b.year - a.year);
}
function computeReport(ds, opts = {}) {
  const timeZone = opts.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const local = makeLocal(timeZone);
  const years = yearsIn(ds, timeZone);
  const year = opts.year ?? (years.find((y) => y.year === (opts.now ?? /* @__PURE__ */ new Date()).getFullYear())?.year ?? years[0]?.year ?? (opts.now ?? /* @__PURE__ */ new Date()).getFullYear());
  const inYear = (t) => Number.isFinite(t) && local(t).year === year;
  const threshold = (opts.inactivityMinutes ?? 15) * 6e4;
  const allTs = [];
  const projectTs = /* @__PURE__ */ new Map();
  const sessionIv = /* @__PURE__ */ new Map();
  for (const [session, arr] of ds.activity) {
    const ts = arr.filter(inYear);
    if (!ts.length) continue;
    for (const t of ts) allTs.push(t);
    const pk = ds.sessionProject.get(session) ?? "unknown-project";
    let pa = projectTs.get(pk);
    if (!pa) projectTs.set(pk, pa = []);
    for (const t of ts) pa.push(t);
    sessionIv.set(session, activeIntervals(ts, threshold));
  }
  const globalIv = activeIntervals(allTs, threshold);
  const activeMs = totalMs(globalIv);
  const dayMinutes = /* @__PURE__ */ new Map();
  const monthMinutes = new Array(12).fill(0);
  for (const iv of globalIv) {
    const l = local(iv.start);
    const mins = (iv.end - iv.start) / 6e4;
    dayMinutes.set(l.date, (dayMinutes.get(l.date) ?? 0) + mins);
    monthMinutes[l.month] += mins;
  }
  for (const t of allTs) {
    const d = local(t).date;
    if (!dayMinutes.has(d)) dayMinutes.set(d, 0);
  }
  const prompts = ds.prompts.filter((p2) => inYear(p2.t));
  const hours = new Array(24).fill(0);
  const weekdays = new Array(7).fill(0);
  const heat = Array.from({ length: 7 }, () => new Array(24).fill(0));
  const monthPrompts = new Array(12).fill(0);
  const dayPrompts = /* @__PURE__ */ new Map();
  let late = 0, questions = 0, slash = 0, chars = 0;
  const revCounts = new Array(REVISIONS.length).fill(0);
  for (const p2 of prompts) {
    const l = local(p2.t);
    hours[l.hour]++;
    weekdays[l.weekday]++;
    heat[l.weekday][l.hour]++;
    monthPrompts[l.month]++;
    bump(dayPrompts, l.date);
    if (l.hour >= 22 || l.hour < 5) late++;
    if (p2.question) questions++;
    if (p2.command) slash++;
    chars += p2.len;
    for (let i = 0; i < REVISIONS.length; i++) if (p2.cats & 1 << i) revCounts[i]++;
    if (!dayMinutes.has(l.date)) dayMinutes.set(l.date, 0);
  }
  const chatPrompts = prompts.filter((p2) => p2.chat).length;
  const chatResponses = (ds.chatReplies ?? []).filter(inYear).length;
  let chatConversations = 0, codeSessions = 0;
  for (const s of sessionIv.keys()) isChat(s) ? chatConversations++ : codeSessions++;
  const firstPrompt = prompts.reduce((m, p2) => m === null || p2.t < m ? p2.t : m, null);
  const asst = ds.assistants.filter((a) => inYear(a.t));
  const tokens = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 };
  const models = /* @__PURE__ */ new Map();
  let responses = 0, subResponses = 0;
  for (const a of asst) {
    if (a.sidechain) subResponses++;
    else responses++;
    tokens.input += a.input;
    tokens.output += a.output;
    tokens.cacheRead += a.cacheRead;
    tokens.cacheWrite += a.cacheWrite5m + a.cacheWrite1h;
    const info = modelInfo(a.model);
    let mu = models.get(a.model);
    if (!mu) models.set(a.model, mu = { model: a.model, label: info.label, family: info.family, messages: 0, input: 0, output: 0, cacheRead: 0, cacheWrite5m: 0, cacheWrite1h: 0 });
    mu.messages++;
    mu.input += a.input;
    mu.output += a.output;
    mu.cacheRead += a.cacheRead;
    mu.cacheWrite5m += a.cacheWrite5m;
    mu.cacheWrite1h += a.cacheWrite1h;
  }
  tokens.total = tokens.input + tokens.output + tokens.cacheRead + tokens.cacheWrite;
  const tools = ds.tools.filter((t) => inYear(t.t));
  const toolMap = /* @__PURE__ */ new Map();
  const cmdMap = /* @__PURE__ */ new Map();
  const langEdit = /* @__PURE__ */ new Map();
  const langRead = /* @__PURE__ */ new Map();
  const files = /* @__PURE__ */ new Set();
  const written = /* @__PURE__ */ new Set();
  let edits = 0;
  for (const t of tools) {
    bump(toolMap, toolFamily(t.name));
    if (t.cmd) bump(cmdMap, t.cmd);
    const lang = t.ext ? EXT_LANG[t.ext] : void 0;
    if (t.kind === "write" || t.kind === "edit") {
      if (t.kind === "edit") edits++;
      if (t.fileKey) {
        files.add(t.fileKey);
        if (t.kind === "write") written.add(t.fileKey);
      }
      if (lang) bump(langEdit, lang);
    } else if (t.kind === "read" && lang) bump(langRead, lang);
  }
  const langSource = langEdit.size ? langEdit : langRead;
  const codeLangs = new Map([...langSource].filter(([l]) => !CONFIG_LANGS.has(l)));
  const languages = rank(codeLangs.size ? codeLangs : langSource, 10);
  const projAgg = /* @__PURE__ */ new Map();
  const getP = (k) => {
    let v = projAgg.get(k);
    if (!v) projAgg.set(k, v = { prompts: 0, days: /* @__PURE__ */ new Set(), sessions: /* @__PURE__ */ new Set(), months: new Array(12).fill(0) });
    return v;
  };
  for (const p2 of prompts) if (!p2.chat) getP(p2.project).prompts++;
  for (const [session, ivs] of sessionIv) {
    if (isChat(session)) continue;
    const pk = ds.sessionProject.get(session) ?? "unknown-project";
    const agg = getP(pk);
    agg.sessions.add(session);
    for (const iv of ivs) agg.days.add(local(iv.start).date);
  }
  const keyed = [];
  for (const [key, ts] of projectTs) {
    if (key === CHAT_PROJECT) continue;
    const iv = activeIntervals(ts, threshold);
    const agg = getP(key);
    for (const i of iv) agg.months[local(i.start).month] += (i.end - i.start) / 6e4;
    const info = ds.projects.get(key);
    let first = Infinity, last = -Infinity;
    for (const t of ts) {
      if (t < first) first = t;
      if (t > last) last = t;
    }
    keyed.push({ key, p: {
      id: "",
      name: info?.name ?? "Unknown project",
      alias: "",
      activeMinutes: Math.round(totalMs(iv) / 6e4),
      prompts: agg.prompts,
      days: agg.days.size,
      sessions: agg.sessions.size,
      firstTs: first,
      lastTs: last,
      months: agg.months.map(Math.round)
    } });
  }
  keyed.sort((a, b) => b.p.activeMinutes - a.p.activeMinutes || b.p.prompts - a.p.prompts || a.p.name.localeCompare(b.p.name));
  const keyToId = /* @__PURE__ */ new Map();
  keyed.forEach(({ key, p: p2 }, i) => {
    p2.id = `p${i + 1}`;
    p2.alias = `Project ${String.fromCharCode(65 + i % 26)}${i >= 26 ? Math.floor(i / 26) : ""}`;
    keyToId.set(key, p2.id);
  });
  const projects = keyed.map((k) => k.p);
  const monthlyProjects = new Array(12).fill(0);
  for (const p2 of projects) p2.months.forEach((m, i) => {
    if (m > 0) monthlyProjects[i]++;
  });
  let longestSession = null;
  for (const [session, ivs] of sessionIv) {
    if (isChat(session)) continue;
    const ms = totalMs(ivs);
    if (ms <= 0) continue;
    if (!longestSession || ms / 6e4 > longestSession.minutes) {
      longestSession = {
        minutes: Math.round(ms / 6e4),
        date: local(ivs[0].start).date,
        projectId: keyToId.get(ds.sessionProject.get(session) ?? "") ?? ""
      };
    }
  }
  const daily = [...dayMinutes.keys()].sort().map((date) => ({
    date,
    minutes: Math.round(dayMinutes.get(date) ?? 0),
    prompts: dayPrompts.get(date) ?? 0
  }));
  const activeDays = daily.filter((d) => d.minutes > 0 || d.prompts > 0);
  const streak = longestStreak(activeDays.map((d) => d.date));
  const busiestDay = activeDays.reduce((b, d) => !b || d.minutes > b.minutes || d.minutes === b.minutes && d.prompts > b.prompts ? d : b, null);
  const monthScore = monthMinutes.map((m, i) => m + monthPrompts[i] * 1e-3);
  const mostActiveMonth = monthScore.some((m) => m > 0) ? monthScore.indexOf(Math.max(...monthScore)) : null;
  const yearTs = allTs.length ? allTs : prompts.map((p2) => p2.t);
  let yMin = null, yMax = null;
  for (const t of yearTs) {
    if (yMin === null || t < yMin) yMin = t;
    if (yMax === null || t > yMax) yMax = t;
  }
  const notes = [];
  if (ds.coverage.corruptLines) notes.push(`${ds.coverage.corruptLines.toLocaleString()} unreadable lines were skipped.`);
  if (ds.coverage.duplicateRecords) notes.push(`${ds.coverage.duplicateRecords.toLocaleString()} duplicated records (repeated transcripts) were removed.`);
  if (ds.coverage.assistantWithoutUsage) notes.push(`${ds.coverage.assistantWithoutUsage.toLocaleString()} responses had no token usage recorded.`);
  const unknownModels = [...models.values()].filter((m) => modelInfo(m.model).family === "Other");
  if (unknownModels.length) notes.push(`Unrecognised model ids: ${unknownModels.map((m) => m.model).join(", ")}.`);
  if (ds.coverage.chat) notes.push("claude.ai chats add prompts, active time and rhythm. They carry no token, model or tool data, so those slides cover Claude Code only.");
  if (ds.coverage.chat?.duplicateMessages) notes.push(`${ds.coverage.chat.duplicateMessages.toLocaleString()} repeated chat messages were removed.`);
  if (!prompts.length) notes.push("No human-authored prompts were found for this year.");
  return {
    schema: "claude-wrapped/report@1",
    generatedAt: (opts.now ?? /* @__PURE__ */ new Date()).toISOString(),
    source: opts.source ?? "browser",
    timezone: timeZone,
    year,
    availableYears: years.map((y) => y.year),
    inactivityMinutes: threshold / 6e4,
    coverage: {
      ...ds.coverage,
      yearFirst: yMin,
      yearLast: yMax,
      notes
    },
    firstPrompt,
    time: { activeMinutes: Math.round(activeMs / 6e4), activeDays: activeDays.length, sessions: codeSessions },
    counts: {
      prompts: prompts.length,
      responses,
      subagentResponses: subResponses,
      toolCalls: tools.length,
      filesTouched: files.size,
      filesWritten: written.size,
      edits,
      slashCommands: slash,
      questions,
      avgPromptChars: prompts.length ? Math.round(chars / prompts.length) : 0,
      ...ds.coverage.chat ? { chatPrompts, chatResponses, chatConversations } : {}
    },
    errors: { ...ds.errors },
    tokens,
    models: [...models.values()].sort((a, b) => b.messages - a.messages),
    hours,
    weekdays,
    heat,
    lateNightShare: prompts.length ? late / prompts.length : 0,
    longestSession,
    projects,
    monthly: { prompts: monthPrompts, minutes: monthMinutes.map(Math.round), projects: monthlyProjects },
    daily,
    streak,
    busiestDay,
    mostActiveMonth,
    languages,
    frameworks: rank(ds.frameworks, 10),
    tools: rank(toolMap, 12),
    commands: rank(cmdMap, 10),
    revisions: REVISIONS.map((r, i) => ({ id: r.id, label: r.label, count: revCounts[i] })).filter((r) => r.count > 0).sort((a, b) => b.count - a.count)
  };
}
function anonymize(r) {
  return { ...r, projects: r.projects.map((p2) => ({ ...p2, name: p2.alias })) };
}

// src/core/zip.ts
function isZip(buf) {
  return buf.length >= 4 && buf[0] === 80 && buf[1] === 75 && (buf[2] === 3 || buf[2] === 5) && (buf[3] === 4 || buf[3] === 6);
}
function listZip(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (dv.getUint32(i, true) === 101010256) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("This zip file looks damaged (no central directory).");
  let count = dv.getUint16(eocd + 10, true);
  let cdOffset = dv.getUint32(eocd + 16, true);
  if (cdOffset === 4294967295 || count === 65535) {
    const loc = eocd - 20;
    if (loc >= 0 && dv.getUint32(loc, true) === 117853008) {
      const z64 = Number(dv.getBigUint64(loc + 8, true));
      if (dv.getUint32(z64, true) === 101075792) {
        count = Number(dv.getBigUint64(z64 + 32, true));
        cdOffset = Number(dv.getBigUint64(z64 + 48, true));
      }
    }
  }
  const out = [];
  const dec = new TextDecoder();
  let p2 = cdOffset;
  for (let n = 0; n < count && p2 + 46 <= buf.length; n++) {
    if (dv.getUint32(p2, true) !== 33639248) break;
    const method = dv.getUint16(p2 + 10, true);
    let compressedSize = dv.getUint32(p2 + 20, true);
    let size = dv.getUint32(p2 + 24, true);
    const nameLen = dv.getUint16(p2 + 28, true), extraLen = dv.getUint16(p2 + 30, true), commentLen = dv.getUint16(p2 + 32, true);
    let offset = dv.getUint32(p2 + 42, true);
    const name = dec.decode(buf.subarray(p2 + 46, p2 + 46 + nameLen));
    let e = p2 + 46 + nameLen;
    const end = e + extraLen;
    while (e + 4 <= end) {
      const id = dv.getUint16(e, true), len = dv.getUint16(e + 2, true);
      if (id === 1) {
        let q = e + 4;
        if (size === 4294967295) {
          size = Number(dv.getBigUint64(q, true));
          q += 8;
        }
        if (compressedSize === 4294967295) {
          compressedSize = Number(dv.getBigUint64(q, true));
          q += 8;
        }
        if (offset === 4294967295) {
          offset = Number(dv.getBigUint64(q, true));
        }
      }
      e += 4 + len;
    }
    out.push({ name, method, compressedSize, size, offset });
    p2 = end + commentLen;
  }
  return out;
}
async function readZipEntry(buf, entry, inflate) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const h = entry.offset;
  if (dv.getUint32(h, true) !== 67324752) throw new Error(`Damaged zip entry: ${entry.name}`);
  const start = h + 30 + dv.getUint16(h + 26, true) + dv.getUint16(h + 28, true);
  const raw = buf.subarray(start, start + entry.compressedSize);
  if (entry.method === 0) return raw;
  if (entry.method === 8) return inflate(raw);
  throw new Error(`Unsupported zip compression (method ${entry.method}) for ${entry.name}`);
}

// src/core/chats.ts
var CONVERSATIONS = /(^|\/)conversations[^/]*\.json$/i;
async function readChatExport(bytes, inflate) {
  const dec = new TextDecoder();
  const parse = (u8) => {
    const json = JSON.parse(dec.decode(u8));
    if (!Array.isArray(json) || json.length && !json.some((c) => Array.isArray(c?.chat_messages)))
      throw new Error("That file does not look like a claude.ai export (expected a list of conversations).");
    return json;
  };
  if (!isZip(bytes)) return [parse(bytes)];
  const entries = listZip(bytes).filter((e) => CONVERSATIONS.test(e.name) && !e.name.startsWith("__MACOSX"));
  if (!entries.length) throw new Error("No conversations.json inside that zip. Is it the claude.ai data export?");
  const out = [];
  for (const e of entries) out.push(parse(await readZipEntry(bytes, e, inflate)));
  return out;
}

// src/core/derive.ts
var ARCHETYPES = {
  prototyper: {
    id: "prototyper",
    name: "The Serial Prototyper",
    tagline: "Ten ideas before lunch.",
    description: "You spread your energy across many projects, starting things fast and letting the strongest ones pull you back.",
    palette: ["#FF5B2E", "#1A0B05", "#FFE14D", "#FFFFFF"]
  },
  midnight: {
    id: "midnight",
    name: "The Midnight Builder",
    tagline: "Your best commits have no witnesses.",
    description: "A big share of your prompts landed after 10pm. When the notifications stopped, you started.",
    palette: ["#0B0B2B", "#EDE7FF", "#7C5CFF", "#FFD66B"]
  },
  perfectionist: {
    id: "perfectionist",
    name: "The Perfectionist",
    tagline: "Good is a first draft.",
    description: "You came back to refine, simplify and polish more than most. \u201CMake it better\u201D is your love language.",
    palette: ["#F4EFE6", "#14110D", "#E2412E", "#1F4BFF"]
  },
  architect: {
    id: "architect",
    name: "The Architect",
    tagline: "Measure twice, prompt once.",
    description: "Long, structured prompts, plans before code and a steady pattern of writing new files from scratch.",
    palette: ["#D9E4DD", "#0F1A14", "#1E6B4F", "#F25C3B"]
  },
  detective: {
    id: "detective",
    name: "The Debugging Detective",
    tagline: "Every stack trace is a clue.",
    description: "Bugs, errors and \u201Cwhy is this broken\u201D showed up again and again \u2014 and you chased every one of them.",
    palette: ["#101010", "#F2F2F2", "#C6FF3D", "#FF3D7F"]
  },
  explorer: {
    id: "explorer",
    name: "The Curious Explorer",
    tagline: "Asking is a superpower.",
    description: "You asked a lot of questions, read a lot of code and used Claude as a guide as much as a builder.",
    palette: ["#0E3B43", "#F7F1E3", "#FFB347", "#6FE3C1"]
  },
  automation: {
    id: "automation",
    name: "The Automation Addict",
    tagline: "Why do it once when a tool can do it forever?",
    description: "Your sessions were dense with tool calls \u2014 shells, browsers and connectors working in long chains.",
    palette: ["#1B1F3B", "#E8ECFF", "#00E0FF", "#FF6AD5"]
  },
  deepfocus: {
    id: "deepfocus",
    name: "The Deep Focus Builder",
    tagline: "One problem. All the way down.",
    description: "Long uninterrupted sessions concentrated on a few projects. You go deep, not wide.",
    palette: ["#2B0F1A", "#FCE9E2", "#FF7A59", "#9EE6FF"]
  }
};
var clamp = (x) => Math.max(0, Math.min(1, x));
function revisionShare(r, ids) {
  if (!r.counts.prompts) return 0;
  const total = r.revisions.filter((x) => ids.includes(x.id)).reduce((s, x) => s + x.count, 0);
  return total / r.counts.prompts;
}
function toolCount(r, names) {
  return r.tools.filter((t) => names.includes(t.name)).reduce((s, t) => s + t.count, 0);
}
function classify(r) {
  const P = Math.max(1, r.counts.prompts);
  const hours = r.time.activeMinutes / 60;
  const topShare = r.projects.length ? r.projects[0].activeMinutes / Math.max(1, r.time.activeMinutes) : 0;
  const projectsPerMonth = r.projects.length / Math.max(1, r.monthly.minutes.filter((m) => m > 0).length);
  const fixShare = revisionShare(r, ["fix"]);
  const polishShare = revisionShare(r, ["better", "minimal", "nudge", "animate"]);
  const qShare = r.counts.questions / P;
  const toolsPerPrompt = r.counts.toolCalls / P;
  const readSearch = toolCount(r, ["Read", "Grep", "Glob", "WebSearch", "WebFetch"]);
  const writes = toolCount(r, ["Write"]);
  const planning = toolCount(r, ["TodoWrite", "ExitPlanMode", "EnterPlanMode", "Task list"]);
  const longest = (r.longestSession?.minutes ?? 0) / 60;
  const scores = [
    { id: "midnight", score: clamp(r.lateNightShare / 0.3), reason: `${pct(r.lateNightShare)} of prompts between 22:00 and 05:00 (full marks at 30%)` },
    { id: "prototyper", score: clamp(projectsPerMonth / 6) * clamp(1.2 - topShare), reason: `${projectsPerMonth.toFixed(1)} projects per active month, top project ${pct(topShare)} of time` },
    { id: "perfectionist", score: clamp(polishShare / 0.25), reason: `${pct(polishShare)} of prompts ask to refine, simplify or polish (full marks at 25%)` },
    { id: "detective", score: clamp(fixShare / 0.2), reason: `${pct(fixShare)} of prompts mention bugs, errors or fixes (full marks at 20%)` },
    { id: "explorer", score: clamp(qShare / 0.35) * 0.7 + clamp(readSearch / Math.max(1, r.counts.toolCalls) / 0.4) * 0.3, reason: `${pct(qShare)} of prompts are questions; ${pct(readSearch / Math.max(1, r.counts.toolCalls))} of tool calls read or search` },
    { id: "automation", score: clamp(toolsPerPrompt / 25), reason: `${toolsPerPrompt.toFixed(1)} tool calls per prompt (full marks at 25)` },
    { id: "architect", score: clamp(r.counts.avgPromptChars / 1200) * 0.6 + clamp((writes + planning) / Math.max(1, r.counts.toolCalls) / 0.15) * 0.4, reason: `${r.counts.avgPromptChars} characters per prompt on average; ${writes + planning} new-file and planning steps` },
    { id: "deepfocus", score: clamp(longest / 5) * 0.5 + clamp(topShare / 0.6) * 0.5, reason: `longest session ${longest.toFixed(1)} h; top project holds ${pct(topShare)} of active time` }
  ];
  const order = ["midnight", "prototyper", "perfectionist", "detective", "explorer", "automation", "architect", "deepfocus"];
  const best = [...scores].sort((a, b) => b.score - a.score || order.indexOf(a.id) - order.indexOf(b.id))[0];
  const id = r.counts.prompts === 0 && hours === 0 ? "explorer" : best.id;
  return { archetype: ARCHETYPES[id], scores: scores.sort((a, b) => b.score - a.score), stats: statsFor(id, r) };
}
function statsFor(id, r) {
  const P = Math.max(1, r.counts.prompts);
  const top = r.projects[0];
  const peakHour = r.hours.indexOf(Math.max(...r.hours));
  const fix = r.revisions.find((x) => x.id === "fix")?.count ?? 0;
  const map = {
    midnight: [
      { label: "prompts after 10pm", value: pct(r.lateNightShare) },
      { label: "peak hour", value: hourLabel(peakHour) },
      { label: "late-night prompts", value: fmtInt(Math.round(r.lateNightShare * r.counts.prompts)) }
    ],
    prototyper: [
      { label: "projects explored", value: fmtInt(r.projects.length) },
      { label: "busiest month, projects", value: fmtInt(Math.max(0, ...r.monthly.projects)) },
      { label: "sessions started", value: fmtInt(r.time.sessions) }
    ],
    perfectionist: [
      { label: "refinement requests", value: fmtInt(r.revisions.filter((x) => ["better", "minimal", "nudge", "animate"].includes(x.id)).reduce((s, x) => s + x.count, 0)) },
      { label: "file edits", value: fmtInt(r.counts.edits) },
      { label: "edits per file", value: r.counts.filesTouched ? (r.counts.edits / r.counts.filesTouched).toFixed(1) : "\u2014" }
    ],
    architect: [
      { label: "avg prompt length", value: `${fmtInt(r.counts.avgPromptChars)} chars` },
      { label: "files written", value: fmtInt(r.counts.filesWritten) },
      { label: "files touched", value: fmtInt(r.counts.filesTouched) }
    ],
    detective: [
      { label: "bug-hunting prompts", value: fmtInt(fix) },
      { label: "share of prompts", value: pct(fix / P) },
      { label: "tool errors survived", value: fmtInt(r.errors.toolErrors) }
    ],
    explorer: [
      { label: "questions asked", value: fmtInt(r.counts.questions) },
      { label: "share of prompts", value: pct(r.counts.questions / P) },
      { label: "projects visited", value: fmtInt(r.projects.length) }
    ],
    automation: [
      { label: "tool calls", value: fmtInt(r.counts.toolCalls) },
      { label: "per prompt", value: (r.counts.toolCalls / P).toFixed(1) },
      { label: "favourite tool", value: r.tools[0]?.name ?? "\u2014" }
    ],
    deepfocus: [
      { label: "longest session", value: durationLabel(r.longestSession?.minutes ?? 0) },
      { label: "top project share", value: top ? pct(top.activeMinutes / Math.max(1, r.time.activeMinutes)) : "\u2014" },
      { label: "longest streak", value: `${r.streak.length} days` }
    ]
  };
  return map[id];
}
function fmtInt(n) {
  return Math.round(n).toLocaleString("en-US");
}
function fmtCompact(n) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(n >= 1e10 ? 0 : 1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`;
  if (n >= 1e4) return `${(n / 1e3).toFixed(0)}K`;
  return fmtInt(n);
}
function pct(x) {
  if (!Number.isFinite(x)) return "0%";
  return `${Math.round(x * 100)}%`;
}
function hourLabel(h) {
  if (h < 0) return "\u2014";
  const am = h < 12;
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}${am ? "am" : "pm"}`;
}
function durationLabel(min) {
  if (min < 60) return `${Math.round(min)} min`;
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return m ? `${h}h ${m}m` : `${h}h`;
}

// cli/claude-wrapped.ts
var SITE = "https://claudewrapped-beige.vercel.app";
function args() {
  const a = process.argv.slice(2);
  const get = (k) => {
    const i = a.indexOf(k);
    return i >= 0 ? a[i + 1] : void 0;
  };
  if (a.includes("--help") || a.includes("-h")) {
    console.log(`claude-wrapped \u2014 build a private Claude Wrapped report from local Claude Code transcripts

Options
  --dir <path>        Claude projects folder (default: ~/.claude/projects)
  --chats <file>      Also include a claude.ai data export (.zip or conversations.json)
  --year <yyyy>       Year to wrap (default: current year, or latest year with data)
  --out <file>        Output file (default: ~/Downloads/claude-wrapped-report-<year>.json,
                      or the current folder if there is no Downloads folder)
  --threshold <min>   Inactivity threshold for active-time estimates (default: 15)
  --anonymize         Replace project names with aliases (Project A, Project B\u2026)
`);
    process.exit(0);
  }
  const dir = get("--dir")?.replace(/^~(?=$|\/)/, homedir()) ?? join(homedir(), ".claude", "projects");
  const chats = get("--chats")?.replace(/^~(?=$|\/)/, homedir());
  return {
    dir: resolve(dir),
    chats: chats ? resolve(chats) : void 0,
    year: get("--year") ? Number(get("--year")) : void 0,
    out: get("--out")?.replace(/^~(?=$|\/)/, homedir()),
    threshold: get("--threshold") ? Number(get("--threshold")) : 15,
    anonymize: a.includes("--anonymize")
  };
}
function walk(dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const p2 = join(dir, e.name);
    if (e.isDirectory()) walk(p2, out);
    else if (e.isFile() && e.name.endsWith(".jsonl")) out.push(p2);
  }
  return out;
}
async function main() {
  const opt = args();
  const files = walk(opt.dir);
  if (!files.length && !opt.chats) {
    console.error(`No .jsonl transcripts found in ${opt.dir}`);
    process.exit(1);
  }
  if (opt.chats && !existsSync(opt.chats)) {
    console.error(`Can't find the claude.ai export at ${opt.chats}`);
    process.exit(1);
  }
  const ing = new Ingestor();
  const t0 = Date.now();
  let done = 0;
  for (const f of files) {
    ing.beginFile({ path: "projects/" + relative(opt.dir, f) }, statSync(f).size);
    const rl = createInterface({ input: createReadStream(f, { encoding: "utf8", flags: "r" }), crlfDelay: Infinity });
    for await (const line of rl) ing.addLine(line);
    done++;
    if (process.stderr.isTTY) process.stderr.write(`\r  reading ${done}/${files.length} transcripts\u2026`);
  }
  if (process.stderr.isTTY && files.length) process.stderr.write("\n");
  if (opt.chats) {
    const lists = await readChatExport(new Uint8Array(readFileSync(opt.chats)), async (raw) => new Uint8Array(inflateRawSync(raw)));
    for (const l of lists) ing.addChatExport(l);
  }
  const ds = ing.finish();
  let report = computeReport(ds, { year: opt.year, inactivityMinutes: opt.threshold, source: "cli" });
  if (opt.anonymize) report = anonymize(report);
  const downloads = join(homedir(), "Downloads");
  const fallback = `claude-wrapped-report-${report.year}.json`;
  const out = resolve(opt.out ?? (existsSync(downloads) ? join(downloads, fallback) : fallback));
  writeFileSync(out, JSON.stringify(report, null, 2));
  const a = classify(report);
  console.log(`
  Claude Wrapped ${report.year}  \xB7  ${((Date.now() - t0) / 1e3).toFixed(1)}s
  \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  transcripts      ${fmtInt(ds.coverage.files)} files, ${(ds.coverage.bytes / 1e6).toFixed(0)} MB
  active time      ~${durationLabel(report.time.activeMinutes)} over ${report.time.activeDays} days (estimated)
  prompts          ${fmtInt(report.counts.prompts)}${report.counts.chatPrompts !== void 0 ? `  (${fmtInt(report.counts.chatPrompts)} in claude.ai chats)` : ""}
  tokens           ${fmtCompact(report.tokens.total)}
  projects         ${report.projects.length}
  archetype        ${a.archetype.name}

  Report written to ${out}
  Open ${SITE} \u2192 Reveal my 2026 \u2192 \u201CImport a report\u201D and choose this file.
`);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
