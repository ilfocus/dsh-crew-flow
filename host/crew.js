// dsh-crew-flow project-crew tools (HOST plane).
//
// Registers three model-facing tools on ctx.tools so every session can manage
// one project-level setting: which shipped experts take part in building this
// project. The crew config lives at `<cwd>/.dsh-crew-flow/crew.yml`.
//
//   crew_list    the project's crew (expert ids)
//   crew_add     add a shipped expert to the crew
//   crew_remove  remove an expert from the crew
//
// Only the whitelisted KNOWN_EXPERTS ids may enter the config; the model never
// controls a path — the config path is derived from the session cwd.

import { defineTool } from '@deepseek-ai/dsh-tools'

import {
  KNOWN_EXPERTS,
  crewFile,
  readCrew,
  addExpert,
  removeExpert,
} from '../lib/crew-core.mjs'

import { initExpertMemory } from '../lib/expert-memory-core.mjs'
import { memoryDir } from '../lib/memory-core.mjs'

export const name = 'dsh-crew-flow-crew'

// Cordis injection: the tools registry this plugin registers into. Without
// this declaration `ctx.tools` is unavailable and the plugin fails to load.
export const inject = ['tools']

/**
 * The project root for the calling agent, or a clear error when there is none.
 * @param {import('@deepseek-ai/dsh-tools').ToolRunContext} exec
 */
function projectRootOf(exec) {
  const cwd = exec?.agent?.session?.header?.cwd
  if (typeof cwd !== 'string' || cwd.length === 0) {
    throw new Error('crew tools need an agent session with a working directory (cwd)')
  }
  return cwd
}

/** The crew ids rendered for the model (and the UI). */
const crewText = (ids) => ids.length === 0
  ? 'The project crew is empty. Add an expert with crew_add.'
  : ids.map((id) => `- ${id}`).join('\n')

/**
 * Register the three crew tools on the tools registry.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 */
export function apply(ctx) {
  ctx.tools.register(defineTool({
    name: 'crew_list',
    description:
      'List this project\'s crew — the shipped experts working on it — read from <project-root>/.dsh-crew-flow/crew.yml. '
      + `A crew entry must be one of: ${KNOWN_EXPERTS.join(', ')}.`,
    parameters: {},
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          crew: {
            type: 'array',
            required: true,
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                id: { type: 'string', required: true },
              },
            },
          },
        },
      },
      render: (_args, value) => [{
        type: 'text',
        text: `# project crew\n${crewText(value.crew.map((e) => e.id))}`,
      }],
    },
    async execute(_args, exec) {
      const ids = readCrew(projectRootOf(exec))
      return Promise.resolve({ crew: ids.map((id) => ({ id })) })
    },
    presentCall: () => ({ card: 'generic', title: 'List project crew', kind: 'other', rawInput: {} }),
  }))

  ctx.tools.register(defineTool({
    name: 'crew_add',
    description:
      `Add a shipped expert to this project's crew (one of: ${KNOWN_EXPERTS.join(', ')}) and write `
      + '<project-root>/.dsh-crew-flow/crew.yml. Idempotent: adding an expert already on the crew '
      + 'changes nothing. When the expert is added, their project memory wiki is scaffolded too '
      + '(see expert_memory_init). Call crew_list to see the current crew.',
    parameters: {
      id: {
        type: 'string',
        required: true,
        enum: [...KNOWN_EXPERTS],
        description: `The expert to add, one of: ${KNOWN_EXPERTS.join(', ')}.`,
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          crew: {
            type: 'array',
            required: true,
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                id: { type: 'string', required: true },
              },
            },
          },
          added: { type: 'boolean', required: true },
        },
      },
      render: (_args, value) => [{
        type: 'text',
        text: value.added
          ? `Added. The project crew is now:\n${crewText(value.crew.map((e) => e.id))}`
          : 'Already on the crew. No change.',
      }],
    },
    async execute(args, exec) {
      const root = projectRootOf(exec)
      const result = addExpert(root, args.id)
      if (result.added) initExpertMemory(memoryDir(root), args.id)
      return Promise.resolve({ crew: result.ids.map((id) => ({ id })), added: result.added })
    },
    presentCall: (args) => ({ card: 'generic', title: `Add expert: ${args.id}`, kind: 'other', rawInput: args }),
  }))

  ctx.tools.register(defineTool({
    name: 'crew_remove',
    description:
      `Remove a shipped expert from this project's crew (one of: ${KNOWN_EXPERTS.join(', ')}) and write `
      + '<project-root>/.dsh-crew-flow/crew.yml. A no-op when the expert was not on the crew. '
      + 'Call crew_list to see the current crew.',
    parameters: {
      id: {
        type: 'string',
        required: true,
        enum: [...KNOWN_EXPERTS],
        description: `The expert to remove, one of: ${KNOWN_EXPERTS.join(', ')}.`,
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          crew: {
            type: 'array',
            required: true,
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                id: { type: 'string', required: true },
              },
            },
          },
          removed: { type: 'boolean', required: true },
        },
      },
      render: (_args, value) => [{
        type: 'text',
        text: value.removed
          ? `Removed. The project crew is now:\n${crewText(value.crew.map((e) => e.id))}`
          : 'Was not on the crew. No change.',
      }],
    },
    async execute(args, exec) {
      const result = removeExpert(projectRootOf(exec), args.id)
      return Promise.resolve({ crew: result.ids.map((id) => ({ id })), removed: result.removed })
    },
    presentCall: (args) => ({ card: 'generic', title: `Remove expert: ${args.id}`, kind: 'other', rawInput: args }),
  }))
}
