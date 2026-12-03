/** Static lookup tables: languages, frameworks, tool families and revision patterns. */

export const EXT_LANG: Record<string, string> = {
  ts: 'TypeScript', tsx: 'TypeScript', mts: 'TypeScript', cts: 'TypeScript',
  js: 'JavaScript', jsx: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript',
  py: 'Python', ipynb: 'Python', rb: 'Ruby', go: 'Go', rs: 'Rust', java: 'Java', kt: 'Kotlin',
  swift: 'Swift', m: 'Objective-C', c: 'C', h: 'C', cpp: 'C++', cc: 'C++', hpp: 'C++', cs: 'C#',
  php: 'PHP', scala: 'Scala', dart: 'Dart', lua: 'Lua', r: 'R', jl: 'Julia', ex: 'Elixir', exs: 'Elixir',
  html: 'HTML', htm: 'HTML', css: 'CSS', scss: 'SCSS', sass: 'SCSS', less: 'CSS',
  vue: 'Vue', svelte: 'Svelte', astro: 'Astro',
  md: 'Markdown', mdx: 'Markdown', json: 'JSON', yml: 'YAML', yaml: 'YAML', toml: 'TOML',
  sql: 'SQL', sh: 'Shell', bash: 'Shell', zsh: 'Shell', glsl: 'GLSL', frag: 'GLSL', vert: 'GLSL', wgsl: 'WGSL',
  graphql: 'GraphQL', gql: 'GraphQL', prisma: 'Prisma', sol: 'Solidity', zig: 'Zig', hs: 'Haskell',
  xml: 'XML', svg: 'SVG', tf: 'Terraform', dockerfile: 'Docker',
}

/** Languages that are "real" code for the DNA slide; config/doc formats are shown separately. */
export const CONFIG_LANGS = new Set(['JSON', 'YAML', 'TOML', 'Markdown', 'XML', 'SVG'])

export function extOf(path: string): string | undefined {
  const base = path.split(/[\\/]/).pop() ?? ''
  if (/^dockerfile/i.test(base)) return 'dockerfile'
  const i = base.lastIndexOf('.')
  if (i <= 0) return undefined
  return base.slice(i + 1).toLowerCase()
}

/** Framework signals from file names. Matched against the basename / path tail only. */
export const FILE_FRAMEWORKS: [RegExp, string][] = [
  [/next\.config\.|\/app\/.*\/page\.tsx$/, 'Next.js'],
  [/vite\.config\./, 'Vite'],
  [/tailwind\.config\./, 'Tailwind CSS'],
  [/\.svelte$/, 'Svelte'],
  [/\.vue$/, 'Vue'],
  [/\.astro$/, 'Astro'],
  [/remix\.config\.|\/routes\/.*\.tsx$/, 'Remix'],
  [/\.tsx$|\.jsx$/, 'React'],
  [/\.prisma$/, 'Prisma'],
  [/dockerfile|docker-compose/i, 'Docker'],
  [/\.swift$/, 'SwiftUI'],
  [/manage\.py$|settings\.py$/, 'Django'],
  [/\.glsl$|\.frag$|\.vert$/, 'WebGL shaders'],
]

/** Framework / tool signals from shell commands. */
export const CMD_FRAMEWORKS: [RegExp, string][] = [
  [/\bnext (dev|build|start)\b|create-next-app/, 'Next.js'],
  [/\bvite\b/, 'Vite'],
  [/\btailwind/, 'Tailwind CSS'],
  [/\bthree\b|@react-three/, 'Three.js'],
  [/\bgsap\b/, 'GSAP'],
  [/\bvitest\b/, 'Vitest'],
  [/\bjest\b/, 'Jest'],
  [/\bplaywright\b/, 'Playwright'],
  [/\bpytest\b/, 'pytest'],
  [/\bdjango|manage\.py/, 'Django'],
  [/\bflask\b/, 'Flask'],
  [/\bfastapi|uvicorn/, 'FastAPI'],
  [/\bcargo\b/, 'Cargo'],
  [/\bxcodebuild|swift build|xcrun\b/, 'Xcode'],
  [/\bdocker\b/, 'Docker'],
  [/\bprisma\b/, 'Prisma'],
  [/\bsupabase\b/, 'Supabase'],
  [/\bvercel\b/, 'Vercel'],
  [/\bnetlify\b/, 'Netlify'],
  [/\bexpo\b/, 'Expo'],
  [/\bremix\b/, 'Remix'],
  [/\bastro\b/, 'Astro'],
  [/\bstorybook\b/, 'Storybook'],
  [/\bshopify\b/, 'Shopify'],
  [/\bblender\b/, 'Blender'],
  [/\bffmpeg\b/, 'FFmpeg'],
]

export const TOOL_KIND: Record<string, 'write' | 'edit' | 'read' | 'bash' | 'search' | 'web' | 'agent' | 'plan'> = {
  Write: 'write', Edit: 'edit', MultiEdit: 'edit', NotebookEdit: 'edit', str_replace_based_edit_tool: 'edit',
  Read: 'read', NotebookRead: 'read', Bash: 'bash', BashOutput: 'bash', KillShell: 'bash',
  Grep: 'search', Glob: 'search', LS: 'search', ToolSearch: 'search',
  WebSearch: 'web', WebFetch: 'web', Task: 'agent', Agent: 'agent', Workflow: 'agent',
  TodoWrite: 'plan', ExitPlanMode: 'plan', EnterPlanMode: 'plan',
}

export function toolFamily(name: string): string {
  if (!name.startsWith('mcp__')) return name
  const server = name.split('__')[1] ?? 'mcp'
  if (/^[0-9a-f]{8}-/.test(server)) return 'Connectors'
  const pretty: Record<string, string> = {
    Claude_Browser: 'Browser', Claude_Preview: 'Browser', 'claude-in-chrome': 'Chrome', ccd_turn: 'Task list',
    ccd_session: 'Sessions', Control_Chrome: 'Chrome', Figma: 'Figma', Blender: 'Blender', blender: 'Blender',
  }
  return pretty[server] ?? server.replace(/[_-]+/g, ' ')
}

export interface RevisionPattern {
  id: string
  label: string
  re: RegExp
}

/** Recurring-instruction patterns. Matched locally against lower-cased prompts; only counts leave this module. */
export const REVISIONS: RevisionPattern[] = [
  { id: 'fix', label: 'Fix this bug', re: /\b(fix|bug|broken|not working|doesn'?t work|isn'?t working|error|crash(es|ing)?)\b/ },
  { id: 'better', label: 'Make it better', re: /\b(make it|much|even|way) better\b|\bimprove\b|\benhance\b|\brefine\b|\bpolish\b/ },
  { id: 'minimal', label: 'Make it more minimal', re: /\bminimal|\bsimplif|\bcleaner\b|\bless clutter|\bdeclutter|\bstrip (it )?back/ },
  { id: 'another', label: 'Try another approach', re: /\banother (approach|way|option|version|idea)|\btry (again|something else|a different)|\balternative/ },
  { id: 'prod', label: 'Make it production-ready', re: /\bproduction[- ]?ready|\bproduction\b|\bship it\b|\bdeploy/ },
  { id: 'animate', label: 'Improve the animations', re: /\banimat|\bmotion\b|\btransition|\bsmooth(er)?\b|\beasing/ },
  { id: 'faster', label: 'Make it faster', re: /\bfaster\b|\bperformance\b|\boptimi[sz]|\blag(gy)?\b|\bslow\b/ },
  { id: 'responsive', label: 'Make it work on mobile', re: /\bresponsive|\bmobile\b/ },
  { id: 'undo', label: 'Undo that', re: /\brevert\b|\bundo\b|\bgo back\b|\broll ?back\b|\bput it back\b/ },
  { id: 'explain', label: 'Explain this to me', re: /\bexplain\b|\bwhy (is|does|did|are)\b|\bwhat does\b|\bhow does\b/ },
  { id: 'test', label: 'Write the tests', re: /\btests?\b|\bunit test|\bcoverage\b/ },
  { id: 'nudge', label: 'Nudge the pixels', re: /\b(bigger|smaller|spacing|padding|margin|font|align|colou?r|darker|lighter)\b/ },
]
