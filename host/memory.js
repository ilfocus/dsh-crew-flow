// dsh-crew-flow project-memory tools (HOST plane).
//
// Registers four model-facing tools on ctx.tools so every session can read and
// write one shared, project-level memory under `<cwd>/.dsh-memory/`:
//
//   memory_read    read one kind (progress / changes / bugs / decisions)
//   memory_append  append one timestamped line
//   memory_search  substring search across all four files
//   memory_status  which files exist and how many lines
//
// Every path is pinned inside the memory root derived from the calling
// agent's session cwd; the model only ever chooses a `kind` (whitelisted) or
// text. A memory call can never target a path outside the project directory.

import { defineTool } from '@deepseek-ai/dsh-tools'

import {
  KINDS,
  memoryDir,
  readMemory,
  appendMemory,
  searchMemory,
  memoryStatus,
} from '../lib/memory-core.mjs'

import { KNOWN_EXPERTS } from '../lib/crew-core.mjs'

const EXPERT_ENUM = [...KNOWN_EXPERTS]

export const name = 'dsh-crew-flow-memory'

// Cordis injection: the tools registry this plugin registers into. Without
// this declaration `ctx.tools` is unavailable and the plugin fails to load.
export const inject = ['tools']

/**
 * The memory root for the calling agent, or a clear error when there is none.
 * @param {import('@deepseek-ai/dsh-tools').ToolRunContext} exec
 * @param {string} [dirName] - memory folder name from config.
 */
function memoryRootOf(exec, dirName) {
  const cwd = exec?.agent?.session?.header?.cwd
  if (typeof cwd !== 'string' || cwd.length === 0) {
    throw new Error('memory tools need an agent session with a working directory (cwd)')
  }
  return memoryDir(cwd, dirName ?? '.dsh-memory')
}

/** Render a memory file's text for the model (and the UI). */
const textBlocks = (title, text) => [{ type: 'text', text: `# ${title}\n${text}` }]

/**
 * Register the four memory tools on the tools registry.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {{dirName?: string}} [config]
 */
export function apply(ctx, config) {
  const dirName = config?.dirName

  ctx.tools.register(defineTool({
    name: 'memory_read',
    description:
      'Read one kind of project memory from <project-root>/.dsh-memory/: progress | changes | bugs | decisions. '
      + 'Returns the full file content, or an empty string when the file does not exist yet. '
      + 'Use with a `topic` to get only the lines mentioning that topic.',
    parameters: {
      kind: {
        type: 'string',
        required: true,
        enum: [...KINDS],
        description: 'Which memory file to read: progress | changes | bugs | decisions.',
      },
      topic: {
        type: 'string',
        description: 'Optional: when given, only lines containing this text are returned.',
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          content: { type: 'string', required: true },
        },
      },
      render: (_args, value) => textBlocks('memory', value.content),
    },
    async execute(args, exec) {
      const root = memoryRootOf(exec, dirName)
      let content = readMemory(root, args.kind)
      if (args.topic !== undefined && args.topic !== '') {
        const needle = String(args.topic).toLowerCase()
        content = content.split('\n').filter((line) => line.toLowerCase().includes(needle)).join('\n')
      }
      return Promise.resolve({ content })
    },
    presentCall: (args) => ({ card: 'generic', title: `Read memory: ${args.kind}`, kind: 'other', rawInput: args }),
  }))

  ctx.tools.register(defineTool({
    name: 'memory_append',
    description:
      'Append one timestamped line to a project memory file (progress | changes | bugs | decisions) '
      + 'under <project-root>/.dsh-memory/. Creates the folder and file as needed. '
      + 'The entry must be a single line. Optionally attribute it to a crew expert with `expert` '
      + `(one of: ${EXPERT_ENUM.join(' | ')}), written as "[id]" after the timestamp. `
      + 'Returns the file content after the append. '
      + 'Use this to record progress, code changes, bugs and decisions so every expert session on this project sees them.',
    parameters: {
      kind: {
        type: 'string',
        required: true,
        enum: [...KINDS],
        description: 'Which memory file to append to: progress | changes | bugs | decisions.',
      },
      entry: {
        type: 'string',
        required: true,
        description: 'One line of text to record, e.g. "login fails on iOS 17 with a 401".',
      },
      expert: {
        type: 'string',
        enum: EXPERT_ENUM,
        description: `Optional: the crew expert this entry is attributed to, one of: ${EXPERT_ENUM.join(', ')}.`,
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          content: { type: 'string', required: true },
        },
      },
      render: (_args, value) => textBlocks('memory', value.content),
    },
    async execute(args, exec) {
      const root = memoryRootOf(exec, dirName)
      const content = appendMemory(root, args.kind, args.entry, undefined, args.expert)
      return Promise.resolve({ content })
    },
    presentCall: (args) => ({ card: 'generic', title: `Append memory: ${args.kind}`, kind: 'other', rawInput: args }),
  }))

  ctx.tools.register(defineTool({
    name: 'memory_search',
    description:
      'Case-insensitive substring search across all four project memory files '
      + '(<project-root>/.dsh-memory/). Returns every matching line with its file and line number. '
      + 'Use memory_status first when you are unsure whether anything has been recorded yet.',
    parameters: {
      query: {
        type: 'string',
        required: true,
        description: 'The text to search for, e.g. "401" or "migration".',
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          matches: {
            type: 'array',
            required: true,
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                file: { type: 'string', required: true },
                line: { type: 'integer', required: true },
                text: { type: 'string', required: true },
              },
            },
          },
          count: { type: 'integer', required: true },
        },
      },
      render: (_args, value) => [{
        type: 'text',
        text: value.count === 0
          ? 'No matches.'
          : value.matches.map((m) => `${m.file}:${m.line}  ${m.text}`).join('\n'),
      }],
    },
    async execute(args, exec) {
      const root = memoryRootOf(exec, dirName)
      const matches = searchMemory(root, args.query)
      return Promise.resolve({ matches, count: matches.length })
    },
    presentCall: (args) => ({ card: 'generic', title: 'Search memory', kind: 'other', rawInput: args }),
  }))

  ctx.tools.register(defineTool({
    name: 'memory_status',
    description:
      'List the project memory files (progress | changes | bugs | decisions) under '
      + '<project-root>/.dsh-memory/: whether each exists and how many non-empty lines it has. '
      + 'Call this first to decide whether to read or search memory.',
    parameters: {},
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          memories: {
            type: 'array',
            required: true,
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                kind: { type: 'string', required: true },
                file: { type: 'string', required: true },
                exists: { type: 'boolean', required: true },
                lines: { type: 'integer', required: true },
              },
            },
          },
        },
      },
      render: (_args, value) => [{
        type: 'text',
        text: value.memories
          .map((m) => `${m.file}  ${m.exists ? `${m.lines} line${m.lines === 1 ? '' : 's'}` : 'missing'}`)
          .join('\n'),
      }],
    },
    async execute(_args, exec) {
      const root = memoryRootOf(exec, dirName)
      return Promise.resolve({ memories: memoryStatus(root) })
    },
    presentCall: () => ({ card: 'generic', title: 'Memory status', kind: 'other', rawInput: {} }),
  }))
}