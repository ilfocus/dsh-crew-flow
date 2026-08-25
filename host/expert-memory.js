// dsh-crew-flow per-expert memory wiki tools (HOST plane).
//
// Registers five model-facing tools on ctx.tools giving every expert a memory
// system in the project space, modeled on the crew project's per-agent memory
// (MEMORY.md index + project-notes + solved + playbooks):
//
//   expert_memory_init    scaffold one expert's memory wiki (idempotent)
//   expert_memory_read    read one document of an expert's wiki
//   expert_memory_append  append one timestamped line to a document
//   expert_memory_search  search one expert's wiki, or all wikis
//   expert_memory_status  which expert wikis exist and how many lines
//
// Memory lives under `<cwd>/.dsh-memory/experts/<expert>/`. Scaffolding is
// lazy: the first read/append from an expert's session creates the wiki, so
// "the first conversation with an expert gets the memory system for free" —
// knowledge persists in files, not in the LLM context window.
//
// Paths are derived from the session cwd; the model only chooses `expert` and
// `doc`, both whitelisted, never a path.

import { defineTool } from '@deepseek-ai/dsh-tools'

import {
  EXPERT_DOCS,
  EXPERT_DOC_FILES,
  expertMemoryStatus,
  expertDocFile,
  initExpertMemory,
  readExpertDoc,
  appendExpertDoc,
  searchExpertMemory,
} from '../lib/expert-memory-core.mjs'

import { KNOWN_EXPERTS } from '../lib/crew-core.mjs'
import { memoryDir } from '../lib/memory-core.mjs'

const EXPERT_ENUM = [...KNOWN_EXPERTS]
const DOC_ENUM = [...EXPERT_DOCS]

export const name = 'dsh-crew-flow-expert-memory'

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
    throw new Error('expert-memory tools need an agent session with a working directory (cwd)')
  }
  return memoryDir(cwd, dirName ?? '.dsh-memory')
}

/** Render a document's text for the model (and the UI). */
const textBlocks = (title, text) => [{ type: 'text', text: `# ${title}\n${text}` }]

/**
 * Register the five expert-memory tools on the tools registry.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {{dirName?: string}} [config]
 */
export function apply(ctx, config) {
  const dirName = config?.dirName

  ctx.tools.register(defineTool({
    name: 'expert_memory_init',
    description:
      'Create (scaffold) the project memory wiki for one expert: '
      + '<project-root>/.dsh-memory/experts/<expert>/ with a MEMORY.md index page plus '
      + 'project-notes / conversations / solved / playbooks / progress documents. '
      + `Expert must be one of: ${EXPERT_ENUM.join(', ')}. `
      + 'Idempotent: when the wiki already exists nothing is changed and nothing is overwritten. '
      + 'Usually called automatically by crew_add or by the first memory read/append from the expert\'s '
      + 'own session — call this explicitly only to create the wiki ahead of time.',
    parameters: {
      expert: {
        type: 'string',
        required: true,
        enum: EXPERT_ENUM,
        description: `The expert whose memory wiki to create, one of: ${EXPERT_ENUM.join(', ')}.`,
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          created: { type: 'boolean', required: true },
        },
      },
      render: (_args, value) => [{
        type: 'text',
        text: value.created
          ? 'Memory wiki created.'
          : 'Memory wiki already exists. Nothing changed.',
      }],
    },
    async execute(args, exec) {
      const root = memoryRootOf(exec, dirName)
      const created = initExpertMemory(root, args.expert)
      return Promise.resolve({ created })
    },
    presentCall: (args) => ({ card: 'generic', title: `Init expert memory: ${args.expert}`, kind: 'other', rawInput: args }),
  }))

  ctx.tools.register(defineTool({
    name: 'expert_memory_read',
    description:
      'Read one document of an expert\'s project memory wiki under '
      + '<project-root>/.dsh-memory/experts/<expert>/. Scaffolds the wiki on first use. '
      + `Documents: ${DOC_ENUM.join(', ')} — index is the wiki home (MEMORY.md) holding the recall `
      + 'rules and links to the other documents; read it first, then open the documents it links to. '
      + 'project-notes = project architecture/function knowledge, conversations = distilled session '
      + 'conclusions, solved = fixed problems, playbooks = reusable procedures, progress = current state.',
    parameters: {
      expert: {
        type: 'string',
        required: true,
        enum: EXPERT_ENUM,
        description: `The expert whose memory to read, one of: ${EXPERT_ENUM.join(', ')}.`,
      },
      doc: {
        type: 'string',
        required: true,
        enum: DOC_ENUM,
        description: `Which document to read: ${DOC_ENUM.join(' | ')}.`,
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
      render: (args, value) => textBlocks(`${args.expert}/${EXPERT_DOC_FILES[args.doc]}`, value.content),
    },
    async execute(args, exec) {
      const root = memoryRootOf(exec, dirName)
      const content = readExpertDoc(root, args.expert, args.doc)
      return Promise.resolve({ content })
    },
    presentCall: (args) => ({ card: 'generic', title: `Read expert memory: ${args.expert}/${args.doc}`, kind: 'other', rawInput: args }),
  }))

  ctx.tools.register(defineTool({
    name: 'expert_memory_append',
    description:
      'Append one timestamped line to a document of an expert\'s project memory wiki '
      + '(<project-root>/.dsh-memory/experts/<expert>/). Scaffolds the wiki on first use. '
      + `Documents: ${DOC_ENUM.join(', ')}. The entry must be a single line; follow each document's `
      + 'template in its header (solved needs symptoms/root cause/fix/keywords, playbooks needs '
      + 'when-to-use/steps/origin, progress needs stage/status/next). Returns the document after the append.',
    parameters: {
      expert: {
        type: 'string',
        required: true,
        enum: EXPERT_ENUM,
        description: `The expert whose memory to write, one of: ${EXPERT_ENUM.join(', ')}.`,
      },
      doc: {
        type: 'string',
        required: true,
        enum: DOC_ENUM,
        description: `Which document to append to: ${DOC_ENUM.join(' | ')}.`,
      },
      entry: {
        type: 'string',
        required: true,
        description: 'One line following the document\'s template, e.g. "| 症状: iOS17 登录 401 | 根因: 证书过期 | 解法: 重签 | 关键词: 401".',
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
      render: (args, value) => textBlocks(`${args.expert}/${EXPERT_DOC_FILES[args.doc]}`, value.content),
    },
    async execute(args, exec) {
      const root = memoryRootOf(exec, dirName)
      const content = appendExpertDoc(root, args.expert, args.doc, args.entry)
      return Promise.resolve({ content })
    },
    presentCall: (args) => ({ card: 'generic', title: `Append expert memory: ${args.expert}/${args.doc}`, kind: 'other', rawInput: args }),
  }))

  ctx.tools.register(defineTool({
    name: 'expert_memory_search',
    description:
      'Case-insensitive substring search across expert memory wikis '
      + '(<project-root>/.dsh-memory/experts/). Searches one expert\'s wiki when `expert` is given, '
      + 'otherwise every wiki that already exists. Returns each matching line with its expert, '
      + 'document, file and line number. Searching never creates a wiki.',
    parameters: {
      query: {
        type: 'string',
        required: true,
        description: 'The text to search for, e.g. "401" or "migration".',
      },
      expert: {
        type: 'string',
        enum: EXPERT_ENUM,
        description: `Optional: limit the search to one expert, e.g. "ios-engineer".`,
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
                expert: { type: 'string', required: true },
                doc: { type: 'string', required: true },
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
          : value.matches.map((m) => `${m.expert}/${m.file}:${m.line}  ${m.text}`).join('\n'),
      }],
    },
    async execute(args, exec) {
      const root = memoryRootOf(exec, dirName)
      const matches = searchExpertMemory(root, args.query, args.expert)
      return Promise.resolve({ matches, count: matches.length })
    },
    presentCall: (args) => ({ card: 'generic', title: `Search expert memory${args.expert ? `: ${args.expert}` : ''}`, kind: 'other', rawInput: args }),
  }))

  ctx.tools.register(defineTool({
    name: 'expert_memory_status',
    description:
      'List every expert that has a project memory wiki under <project-root>/.dsh-memory/experts/, '
      + 'and for each: which documents exist and how many non-empty lines they have. '
      + 'Does not create anything. Call this first to decide what to read or search.',
    parameters: {},
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          experts: {
            type: 'array',
            required: true,
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                expert: { type: 'string', required: true },
                docs: {
                  type: 'array',
                  required: true,
                  items: {
                    type: 'object',
                    additionalProperties: false,
                    properties: {
                      doc: { type: 'string', required: true },
                      file: { type: 'string', required: true },
                      exists: { type: 'boolean', required: true },
                      lines: { type: 'integer', required: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
      render: (_args, value) => [{
        type: 'text',
        text: value.experts.length === 0
          ? 'No expert memory wikis yet. Add an expert with crew_add or call expert_memory_init.'
          : value.experts.map((e) => [
            `# ${e.expert}`,
            ...e.docs.map((d) => `  ${d.file}  ${d.exists ? `${d.lines} line${d.lines === 1 ? '' : 's'}` : 'missing'}`),
          ].join('\n')).join('\n\n'),
      }],
    },
    async execute(_args, exec) {
      const root = memoryRootOf(exec, dirName)
      return Promise.resolve({ experts: expertMemoryStatus(root) })
    },
    presentCall: () => ({ card: 'generic', title: 'Expert memory status', kind: 'other', rawInput: {} }),
  }))
}
