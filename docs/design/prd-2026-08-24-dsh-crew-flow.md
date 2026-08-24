# PRD — dsh-crew-flow 基础功能

版本 1,日期 2026-08-24。文档语言:中文。

## 目标

在 `/Users/bimol/github/dsh-crew-flow` 建立一个可安装的 DeepSeek Harness (DSH) 插件项目,项目名 `dsh-crew-flow`。本阶段交付"基础功能",对应个人编码工作台规格(`dsh-coding-workbench.md`)的阶段 1 MVP——无 UI,纯能力。

基础功能包含四块:

1. **项目骨架**:一个可被 `dsh plugin --profile web add <路径>` 安装的插件包(package.json、cordis.patch.yml、双语 README、CHANGELOG)。
2. **专家库**:三个专家 agent-preset——`ios-engineer`、`backend-python`、`web-frontend`,各自带领域 persona,基于 DSH 自带的 `code` preset 骨架改造。
3. **project-memory 工具**:四个 `memory_*` 工具(memory_read / memory_append / memory_search / memory_status),读写 `<项目根>/.dsh-memory/` 下的记忆文件(progress.md / changes.md / bugs.md / decisions.md),跨会话、跨专家共享。
4. **验证**:verify 脚本(结构检查 + 核心逻辑单测)+ QA 用例,`npm test` 全绿。

**成功后的样子**:插件装进 web profile、重启 dsh 之后,预设列表里出现三个专家;用一个专家开会话,在项目目录里调用 `memory_append` 记一条 bug,再用另一个专家会话 `memory_read` 能读出来,`/项目根/.dsh-memory/bugs.md` 文件真实落盘。

## 不在本次范围(后续阶段)

- `expert-hub` 专家栏 UI(阶段 2)
- `ui-brand-custom` 品牌替换(阶段 2)
- 专家 preset 的 `skills/` 行业知识目录(阶段 2 加,本次 preset 只做 persona 区分)
- `dsh-tool-wiki` 语义检索(阶段 3)
- `team-orchestration` 团队编排(阶段 3)
- 单会话多仓库写(阶段 3)

## Language and stack

- **宿主平台**:DeepSeek Harness,web profile(本机 `~/.dsh/profiles/web` 已装 dsh-crew 0.9.0,dshmarket)。
- **语言**:JavaScript(ESM,Node >= 18;本机 v26.0.0)。选纯 JS 不选 TypeScript:无需构建步骤,插件目录装完即用,与 dsh-crew 的形态一致。
- **插件形态**:host 平面 Cordis 插件。`apply(ctx, config)` 注册;工具注册用 `@deepseek-ai/dsh-tools` 的 `defineTool` + `ctx.tools.register`;写文件用 node:fs,路径固定在 `<cwd>/.dsh-memory/` 内。
- **包管理器**:pnpm(本机 11.7.0)。
- **测试框架与命令**:node 内置 assert 的 verify 脚本 + qa 用例。测试命令:`npm test`,即
  `node tools/verify-memory-core.mjs && node tools/verify-presets.mjs && node tools/verify-patch.mjs && bash qa/run-all.sh`。
- **如何运行**:不独立运行。作为插件安装:`dsh plugin --profile web add <本目录路径>`,重启 dsh,在会话预设里选专家。
- **参考来源**:
  - dsh-crew 0.9.0(MIT)的插件打包形态(package.json 的 dsh.bundle.patch / dsh.desktop.presets / exports)、preset 安装器模式(`host/crew.js` 的 installPreset,带 stamp 文件与用户编辑保留)、verify 脚本 + qa/run-all.sh 的验证模式。
  - DSH 自带 `apps/cli/config/agent-presets/code/agent.cordis.yml`(骨架)、`packages/todo/tool-todo/src/index.ts`(defineTool 用法)。
- **知名限制**:本机 `dsh` CLI 不在 PATH,安装与真机验证步骤由用户手动执行(文档给出命令);verify 脚本只能测核心逻辑与结构,工具在 DSH 运行时内的调用走用户验证。
- **版本记录**:无其他候选;runner-up 为 TypeScript,因构建链路且 dsh-crew 已证明纯 JS 可行而未选。