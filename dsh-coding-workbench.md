# DSH 个人编码工作台 —— 插件实现规格文档

> 基于 DeepSeek Harness 深度定制一套个人编码工作台(参照 `~/github/crew` 的多专家协作形态)。
> 本文档是后续全部插件开发的实现依据:需求、机制、接口、数据模型、开发清单、路线、验证。
> 仓库: `/Users/bimol/github/deepseek-harness`(文中 `repo/` 指此根)。

---

## 0. TL;DR

- DSH 已将「agent、工具、技能、会话、工作区、模型选择」实现为可组合的插件/配置机制,**绝大多数需求不需要改源码**。
- 核心待开发物:
  1. 一组 **agent-preset**(= 专家库,纯配置 + Markdown 技能)
  2. `project-memory` **tool 插件**(项目级共享记忆:进度/改动/bug)
  3. `expert-hub` **client UI 插件**(专家栏:展示、编辑技能、加入项目团队)
  4. 可选:`dsh-tool-wiki`(语义检索知识库)、`team-orchestration`(团队编排)
  5. 可选源码增强:`subagent` 支持 preset 身份(仅路线 B 需要)
- 品牌定制(去 DeepSeek 化)通过 `single` 插槽的 `priority` shadowing 完成,纯插件。

---

## 1. 背景与目标

### 1.1 参考对象 crew

`~/github/crew` 是一个 Dart/Flutter 项目,核心能力:

- **agent 模板**(personality / principles)+ 仓库分析生成 agent
- **expert 池**:`ExpertPool`(文件系统池,`projects/<id>/` 与 `domains/<id>/`,记忆分 index/notes/solved/playbooks)
- **generation pipeline**:probe → synthesize → render → emit
- 输出 `.claude/agents/*.md`、`.mcp.json`、`crew.yaml` 等产物

DSH 与 crew 不在同一层:DSH 本身是完整 agent harness(agent-loop、工具注册表、subagent、会话持久化、沙箱、web UI),因此 **crew 的「生成产物」类能力在 DSH 里映射为「预设 + 技能 + 记忆工具」**。

### 1.2 DSH 定制目标(本工作台)

1. **多工作区(多仓库)**:注册多个工作区,每个仓库一个工作区与若干会话。
2. **专家库**:可复用的专家(如 iOS 工程师),每个专家带行业知识、技能(skills)、项目知识、记忆、独立 LLM。
3. **项目团队**:一个项目挂多个专家,组成团队共同维护。
4. **记忆**:项目级共享记忆(进度、改动、bug),跨会话、跨专家。
5. **品牌定制**:替换 DeepSeek 名字与小鲸鱼图标,形成个人工作台观感。

### 1.3 三条设计收益(用户原话归纳)

- agent 更专业(领域 persona + 领域技能)
- 对项目处理不受单会话上下文限制(每个专家独立会话预算)
- 每个 agent 的知识库可用 LLM wiki 方式按需调用

---

## 2. DSH 核心概念速览(开发前置知识)

### 2.1 Profile 与 Patch 层栈

- Profile 目录:`$DSH_HOME/profiles/<name>/`,默认 `~/.dsh/profiles/web`。
- Patch 层栈(后者覆盖前者,每行按 `id` 覆盖):
  `dsh-base` → `dsh-web-app` → 用户 profile `cordis.patch.yml` → `--patch` 叠加。
- **用户个人层 = `~/.dsh/profiles/web/cordis.patch.yml`**:插入新行、覆盖/禁用已有行。
- 装插件:`dsh plugin --profile web add <包名>`(pnpm 转发 + bundles 协调,`repo/apps/cli/src/plugin.ts`)。

### 2.2 插件三种形态

| 形态 | 位置 | 用途 | 开发量 |
|---|---|---|---|
| 配置层(patch) | `cordis.patch.yml` | 换模型/超时/persona、启停行 | 零代码 |
| Host / Tool 插件 | npm 包,`apply(ctx)` 注册服务/工具 | 新工具、新服务、新 provider | TS 代码 |
| Client UI 插件 | npm 包,`dsh.client` manifest + `./client` export | web 界面组件(专家栏、品牌) | TSX 代码 |

### 2.3 agent-preset(= 专家实体)

- 系统预设:`repo/apps/cli/config/agent-presets/<id>/`,用户预设:`~/.dsh/.agent-presets/<id>/`。
- 一个目录 = 一个 agent:
  - `preset.yml`: `name` / `description` / `order`(roster 元数据)
  - `agent.cordis.yml`: **agent 平面**组合(persona、工具行、isolate 组)。每行须在带 `isolate` 的 group 内,否则发布到 root realm 冲突。
  - `skills/`: 该专家私有的技能(Markdown,经 `skill-filesystem` 注册进该 preset 的 skill 层)。
- 会话通过 `SessionHeader.agentPreset` 持久化绑定;`agent-preset/selected` 事件记录切换。
- 现成参照:`standard`(完整编码 agent)、`code`(Code Mode)、`cordis`(带 skills 目录)。

### 2.4 技能(skill)系统

- `ctx.skills` 是按调用者 scope 分层的注册表(`repo/packages/skill/skill/src/index.ts`)。
- `skill-filesystem` 扫描 project / user / custom 根(含 preset 自带 skills/),`cwd` 决定 project 层。
- **skill 本质 = 模型按需加载的 Markdown 知识,天然就是「LLM wiki」的雏形**。语义检索需额外工具(见 5.4)。

### 2.5 模型选择(per-agent)

- 全局默认:`agentDefaultModel` 服务 + settings 文档(`repo/packages/core/agent-default-model/src/index.ts`)。
- **per-session(web)**:`ui-model-selection` 插件的 `ctx.modelDirectories` 是 session 级服务,`/model` 与 composer 模型座按 session 解析。
- **per-delegation(子代理)**:`tool-subagent` 的 `agentOptions` 携带 `provider` / `model` / `maxTokens`(`repo/packages/subagent/tool-subagent/src/index.ts:87-91`)。
- **结论:每个 agent(会话/子代理)配不同模型 = 已支持,无需开发**(可选增强:让 preset 自带默认模型)。

### 2.6 工作区(workspace)

- `ctx.workspaceRegistry.create(path)` 注册多个工作区(按 canonical path 去重);`Workspace.attachSession(id)` 按 cwd 绑定会话(`repo/packages/workspace/workspace/README.md`)。
- web UI:`ui-workspace` 提供工作区列表与档案。
- **多工作区原生支持**,但沙箱写根是**单根**(见 2.7)。

### 2.7 沙箱写权限(关键边界)

- `SandboxExecutionPolicy.workspaceRoot` 是单个 `string`;`writableRoots()` 只放行 `[workspaceRoot, '/tmp', tmpdir()]`(`repo/packages/sandbox/sandbox/src/roots.ts`)。
- 含义:一个会话只有**一个可写工作区根**;读任意路径不受限。
- 多仓库解法:
  - 各自会话 + 各自 workspace(推荐,零改造);
  - 或 symlink 汇入同一父根;
  - 或改源码把根改为列表(涉及 `roots.ts` 与 sandbox profile 生成,非首选)。

### 2.8 Web UI 插槽(slot)系统

- 单一组合 API: `ctx.slots.register({ name, children?, store?, inject? }, Component)`。
- slot 名:`<domain>.<entry>.<hole>`,如 `sidebar.brand.mark`、`conversation.hero.brand.mark`、`tool.call.toolview`。
- 四种 kind:`single | list | keyed | chain`。
- **shadowing(替换的关键)**:single/keyed/list 同一 cell 的多个注册按 `priority` 升序,**最低者渲染**;相同 priority 二次注册报错(`repo/packages/client/ui-slots/src/index.ts:718-724,795-798`)。
- 官方品牌默认 `priority: 0`,自定义用 `priority: -1` 覆盖。

### 2.9 品牌插槽(去 DeepSeek 化目标)

来源 `repo/packages/client/ui-brand-official/src/client/index.ts`:

| 插槽 | 位置 | 官方组件 |
|---|---|---|
| `sidebar.brand.mark` | 侧边栏图标 | `FishLogo`(小鲸鱼) |
| `sidebar.brand.name` | 侧边栏名字 | `BrandWordmark` |
| `conversation.hero.brand.mark` | 对话顶部图标 | `FishLogo` |

- 浏览器标签 `<title>` 是**构建期** `DSH_CLIENT_TITLE`(见 `repo/apps/web/vite.config.ts:20`),非插槽,桌面版预构建分发下需重建前端才能改。

---

## 3. 需求 → 实现映射(总表)

| 需求 | DSH 现状 | 实现方式 | 开发量 |
|---|---|---|---|
| 1a. 多工作区多仓库(各自会话) | 已支持 | workspace + 每仓库会话 | 无 |
| 1b. 单会话写多仓库 | 单写根限制 | symlink 汇根 / 改源码 | 小改/无 |
| 2a. 专家实体(iOS/Android/...) | 已支持 | agent-preset | 纯配置 |
| 2b. 行业/项目知识背景 | 已支持 | persona + skills/ | 纯配置 |
| 2c. 项目改动/进度/Bug 记忆 | 无领域 | `project-memory` tool 插件 | 插件 |
| 2d. 专家栏(展示/编辑/加入团队) | 有 `ui-agent-preset` 雏形 | `expert-hub` client 插件 | 插件 |
| 2e. LLM wiki 调知识库 | skill 近似 | `dsh-tool-wiki`(语义检索) | 插件(可选) |
| 2f. 团队编排(一次派多专家) | subagent/workflow 可用;subagent 不带 preset | `team-orchestration` 工具 | 插件(可选) |
| 3. 每 agent 不同模型 | 已支持 | per-session + subagent agentOptions | 无 |
| 4. 品牌替换 | 插槽机制已具备 | `ui-brand-custom` client 插件 | 插件 |

---

## 4. 插件开发清单

### 4.1 专家库(agent-preset 目录)[纯配置]

放置:`~/.dsh/.agent-presets/<expert-id>/`。

每个专家一个目录,例如 `ios-engineer`:

```
~/.dsh/.agent-presets/ios-engineer/
├── preset.yml            # name: iOS 工程师; description; order
├── agent.cordis.yml      # persona(行业知识)+ 工具行 + isolate 组
└── skills/
    ├── ios-architecture/SKILL.md
    ├── swift-conventions/SKILL.md
    └── project-knowledge/SKILL.md   # 指向项目知识入口
```

`agent.cordis.yml` 要点(照抄 `repo/apps/cli/config/agent-presets/code/agent.cordis.yml` 骨架):

- `persona` 行:`@deepseek-ai/dsh-persona`, `config.text` 用 `{{model}}` / `{{cwd}}` 模板,写明领域身份与工作约束。
- 工具行(按需取舍):`tool-bash`(/`tool-pwsh`)、`tool-fs`、`tool-fs-search`、`tool-jobs`、`skill-filesystem`、`tool-skill`、`tool-goal`、`tool-todo`、`tool-web`、`tool-ask-user`。
- 需要 realm 的组:`planning`(planMode)、`compaction`(compaction/toolResultPruner)、`delegation`(workflowEngine)—— 照抄 code preset。
- 工具选择即「专业技能」的一部分:iOS 专家可挂 `terminal`/模拟器相关工具(若有),web 专家省掉。

每个专家可另配**独立默认模型**(可选增强,见 7.3)。

### 4.2 `project-memory` 工具插件[核心待开发]

目标:项目级共享记忆,跨会话、跨专家可读写。

**数据模型**(writable,受沙箱 workspace 保护):

```
<workspace 根>/.dsh-memory/
├── progress.md        # 项目进度(阶段、待办、当前焦点)
├── changes.md         # 改动记录(谁在何时改了哪)
├── bugs.md            # Bug 台账(复现、根因、修复)
└── decisions.md       # 架构决策记录(ADR 式,口袋)
```

**工具**(`defineTool` 注册进 `ctx.tools`,参照 `repo/packages/todo/tool-todo/src/index.ts:149`):

- `memory_read(kind[, topic])` — 读某类记忆(全文或按主题摘录)。
- `memory_append(kind, entry)` — 追加一条(带时间戳/来源会话)。
- `memory_search(query)` — 跨记忆文件 grep 检索。
- `memory_status()` — 列出项目记忆文件名与各条数,帮助 agent 决定何时读。

**实现要点**:

- 依赖 `@deepseek-ai/dsh-tools`(defineTool)、`@deepseek-ai/dsh-fs`(读通过 `ctx.fs`,路径落在 workspace 根下,天然受沙箱保护)。
- 会话 cwd 定位项目根(`cwd` 的 workspace 解析可复用 `ctx.workspaceRegistry.resolveByPath`)。
- 附加:每次 `memory_append` 可顺带 append 一条 session 事件(`model-visible ⟺ logged` 规则),使记忆写入可回放。

### 4.3 `expert-hub` 专家栏 client 插件[核心待开发]

目标:侧边栏/独立页展示专家库;查看与编辑专家技能;把专家加入项目团队。

**数据源**:读取 `~/.dsh/.agent-presets/<id>/`(用户预设)与 `agentPresets.list` Remote(host 侧已暴露,见 `repo/packages/host/apiproxy/src/api/agent-presets.schema.ts`)。

**UI 组成**:

- 专家列表:名称(preset.yml name)、描述、当前模型、技能数、所属团队。
- 专家详情:渲染 `agent.cordis.yml` 与 `skills/**/SKILL.md`;**编辑技能 = 写回文件**(经 host RPC 或文件工具)。
- 团队管理:项目 → 勾选专家 → 持久化为项目绑定(见 4.4)。
- 「加入项目」动作:在项目 workspace 下为专家开一个新会话,`agentPreset` 置为该专家 id(preset 选择已有机制)。

**参照**:`repo/packages/client/ui-agent-preset/`(roster 发现、设置 section、seat)、`repo/packages/client/ui-sidebar/`(sidebar 插槽注册)、`repo/packages/client/ui-brand-official/`(client 插件完整 manifest 形态)。

**注册**:`ctx.slots.register` 到 sidebar 或新增页面入口;新包需完成目录形态三件套(见 6.2)。

### 4.4 项目团队绑定[与 4.3 同包或独立]

**数据模型**(共享记忆插件扩展或独立存储):

```
<workspace 根>/.dsh-memory/team.yaml
# 或 $DSH_HOME/projects/<project-id>/team.yaml
experts: [ios-engineer, backend-python, web]
```

**职责**:给 `expert-hub` 提供「项目团队」读/写;给编排工具提供专家名单。

### 4.5 `dsh-tool-wiki` 语义检索工具[可选]

- skill 是新鲜的整册加载;若要 top-k 语义/关键词召回:
  - 轻量:关键词 + 行号定位(`memory_search` 同款);
  - 进阶:嵌入向量(DSH 目前**没有** embedding/vector 包,需自建或引入,注意依赖政策)。
- 工具:`wiki_search(query, scope=expert|project)` → 片段列表 + 来源文件。

### 4.6 `team-orchestration` 编排工具[可选,路线 B]

- 目标:一次指令 → 按团队把任务派给各专家。
- 现状:`tool-subagent` 支持 per-派发 `agentOptions.provider/model` + `persona` + `toolFilter`,但**没有 preset 引用**(AgentOptions schema 只有 provider/model/maxTokens)。
- 若要「派完整专家(全套技能/工具)」:两个途径
  1. provider 插件:把 preset 展开为 child 的 persona + toolFilter + 模型(不碰引擎);
  2. 源码增强:`subagent` 支持 `preset` 身份(改工具 schema + spawn provider,涉及 `repo/packages/subagent/`,需按仓库贡献规范做)。
- 简单方案:编排 agent 文本内引用专家技能 + 用现有 `subagent` 指定模型/persona,即 80% 效果。

### 4.7 `ui-brand-custom` 品牌替换 client 插件

- 注册三个品牌插槽,`priority: -1`(官方 default 0,最低者渲染):

```ts
ctx.slots.register({ name: 'sidebar.brand.mark', priority: -1 }, MyLogo)
ctx.slots.register({ name: 'sidebar.brand.name', priority: -1 }, MyName)
ctx.slots.register({ name: 'conversation.hero.brand.mark', priority: -1 }, MyLogo)
```

- 或省事:profile patch 禁用 `ui-brand-official` 行,自定义插件用默认 priority 0。
- `<title>` 构建期变量,桌面版需重建前端(此项文档记录即可,不阻塞)。

---

## 5. 关键技术机制(源码位置索引)

开发时按需查阅:

| 机制 | 位置 |
|---|---|
| Profile/patch 解析 | `repo/packages/boot/app-boot/src/profile.ts` |
| dsh plugin 转发器 | `repo/apps/cli/src/plugin.ts` |
| DSH home 解析 | `repo/packages/util/home-paths/src/index.ts` |
| agent-preset 类型/discovery/mount | `repo/packages/preset/agent-presets/src/{preset,discovery,mount,session}.ts` |
| 会话头(agentPreset/cwd) | `repo/packages/core/session/src/types.ts:61-99` |
| skill 分层注册表 | `repo/packages/skill/skill/src/index.ts` |
| skill 文件系统发现 | `repo/packages/skill/skill-filesystem/src/index.ts`(roots:project/user/custom/bundled) |
| 默认模型 | `repo/packages/core/agent-default-model/src/index.ts` |
| per-session 模型 UI | `repo/packages/client/ui-model-selection/src/client/service.ts` |
| subagent 模型/工具过滤 | `repo/packages/subagent/tool-subagent/src/index.ts:28-99` |
| workspace 注册表 | `repo/packages/workspace/workspace/README.md` |
| 沙箱写根 | `repo/packages/sandbox/sandbox/src/roots.ts` |
| 工具注册 | `repo/packages/todo/tool-todo/src/index.ts:149`(defineTool) |
| slot 注册/shadowing | `repo/packages/client/ui-slots/src/index.ts:706-824` |
| 官方品牌占位 | `repo/packages/client/ui-brand-official/src/client/{index,Brand}.tsx` |
| 品牌插槽声明 | `repo/packages/client/ui-sidebar/src/client/contract/slots.ts`、`ui-conversation/.../slots.ts:183` |
| client 插件 manifest 模板 | `repo/packages/client/ui-brand-official/package.json` |
| 编码 agent preset 模板 | `repo/apps/cli/config/agent-presets/{standard,code,cordis}/` |
| 工作区 UI | `repo/packages/client/ui-workspace/` |

---

## 6. 开发环境与打包

### 6.1 在仓库内开发(推荐起步)

- 工具/host 插件:`packages/tools/`(或按现有分组),包名 `@deepseek-ai/dsh-project-memory` 等。
- client 插件:`packages/client/<name>/`,包名 `@deepseek-ai/dsh-client-expert-hub` 等。

### 6.2 新 client 插件包的目录形态(三件套,必须齐全)

1. `tsconfig.client.json` aggregate 的 `references` 加该包;
2. `packages/bundle/web-app/cordis.patch.yml` 加一行 `dsh.client` row:
   ```yaml
   - id: expert-hub
     name: '@deepseek-ai/dsh-client-expert-hub'
   ```
3. `packages/bundle/web-app/package.json` dependencies 加 `@deepseek-ai/dsh-client-expert-hub`。

外加包内:`package.json`(exports `.` / `./invariant` / `./client` / `./src/*` / `./package.json`;`dsh.client: { platform: 'web' }`;peer + dev 的 `@deepseek-ai/cordis`)、`tsconfig.json`(extends `tsconfig.base.client.json`)、`tsdown.config.ts`(`clientBundle(id, [entries])`)、`src/index.ts`(空 node-half apply)、`src/invariant.ts`、`README.md`(含 Model Experience 段)。

### 6.3 构建与装载

- 包内构建:`pnpm --filter <pkg> bundle`(产出 `lib/client.js` 等)。
- 装进 profile:`dsh plugin --profile web add <包>(本地路径:`dsh plugin --profile web add file:/path/to/pkg` 或先发布 npm)`。
- 个人 patch 挂行:`~/.dsh/profiles/web/cordis.patch.yml` insert。
- client 改动热更:`pnpm run dev:web` 的 watcher 触发 client 重建;无 watcher 时重建后刷新页面。

---

## 7. 实现路线

### 阶段 0:准备

- 确认 `~/.dsh/profiles/web` 存在且 `dsh web` (桌面版)可跑。
- 建个人 patch 层:先只改 persona / 默认模型,验证 patch 生效链路。

### 阶段 1:MVP(无 UI,纯能力)

- 建 3 个专家 preset:ios-engineer / backend-python / web-frontend(从 `code` preset 复制改造)。
- 实现 `project-memory` 工具插件(读/加/搜)。
- 验证:手动在项目 workspace 开若干专家会话,专家间通过 `.dsh-memory/` 共享进度与 bug。

### 阶段 2:专家栏(UI)

- 实现 `expert-hub` client 插件:列表 / 详情 / 技能编辑(写文件)/ 团队绑定。
- 实现 `ui-brand-custom`:品牌替换。
- 验证:侧边栏出现专家栏;编辑技能后新会话生效;品牌图标替换。

### 阶段 3:增强(按需)

- `dsh-tool-wiki`:知识库语义检索。
- `team-orchestration`:一次指令派全队(先 persona/模型近似,再评估 subagent preset 增强是否值得)。
- 单会话多仓库写:评估 roots 列表化改造。

---

## 8. 验证方式

| 层 | 验证 |
|---|---|
| 配置 | `pnpm dsh --profile web --dump-config` 查看合成树;patch 行生效 |
| 工具插件 | 在专家会话中调用 `memory_*`,检查 `.dsh-memory/` 落盘与读取 |
| UI 插件 | 页面刷新后专家栏出现;技能编辑写回文件;品牌三槽替换 |
| 多模型 | 每个专家会话 `/model` 不同模型;`subagent` 派发带不同 agentOptions |
| 全链路 | 一个真实 bug:web 专家查 wiki → memory_append bug → iOS 专家读 bugs.md → 修复 → progress 更新 |

---

## 9. 已知限制与决策记录

1. **沙箱单写根**:单会话只写一个 workspace;多仓库各自会话(symlink 为临时绕过;roots 列表化为候选源码改动)。
2. **subagent 不带 preset 身份**:完整专家派发需 provider 插件或源码增强(见 4.6)。
3. **浏览器标题构建期**:`DSH_CLIENT_TITLE` 需重建前端,不影响三品牌插槽。
4. **无 embedding/vector 基建**:wiki 语义检索需自建或引入依赖(遵循仓库「偏好维护依赖」政策)。
5. **agent-preset 默认模型**:preset 本身不绑模型;per-session 选择已覆盖,「预设自带默认」为可选增强。
6. **一切注册是效果(registration as effect)**:宿主插件用 `ctx.effect()/ctx.on()`;client 插件在 `apply` 内注册,禁止模块级副作用。

---

## 10. 附录:名词对照

| crew 概念 | DSH 对应 |
|---|---|
| Expert / ExpertPool | agent-preset 目录 + `ctx.skills` |
| ExpertMemory(index/notes/solved/playbooks) | `.dsh-memory/*.md`(待开发)+ 会话日志 |
| AgentTemplate(personality/principles) | persona 行 + agent.cordis.yml |
| TeamProfile | workspace + `team.yaml` 绑定(待开发) |
| GenerationPipeline | 原生 agent-loop + subagent/workflow |
| Claude/Codex adapter | `llm-deepseek` 等 provider + per-session 模型选择 |
| 生成产物(.mcp.json/agents/*.md) | 不需要:DSH 原生组合 |

---

*文档基于 2025 会话讨论固化;源码位置以 `repo/` 当前 main 为准,开发时对照各包 README 与 JSDoc。*