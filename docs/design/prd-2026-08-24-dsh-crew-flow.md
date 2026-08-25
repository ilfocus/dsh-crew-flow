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

## 补充:项目 crew(0.2.0)

基础功能 0.1.0 把三个专家预设装进全局 roster,等于"这台机器上所有项目都有这三个专家",与"一个项目一个 crew"的语义冲突。0.2.0 据此拆成两层:

- **角色库(全局)**:`host/presets.js` 保持全局安装,三个专家可复用的 persona/工具集,像字体库。不承担项目语义。
- **项目 crew(项目级)**:`<项目根>/.dsh-crew-flow/crew.yml` 声明本项目由哪些专家参与,配套 `crew_list` / `crew_add` / `crew_remove` 三个工具,id 走白名单(`KNOWN_EXPERTS`,与 `preset/` 目录硬对齐,有校验)。`memory_append` 增加可选 `expert` 参数,记忆条目归属到具体专家,写成 `- <时间戳> [<专家>] <内容>`。

不碰 dsh 原生 session/preset 流程;crew 是纯项目文件,进 git 随项目走。验证侧新增 `verify-crew-core.mjs`、`verify-presets.mjs` 加白名单一致性检查、QA T-05。

## 补充:专家记忆 wiki(0.3.0)

参照 crew 项目(`~/github/crew`,per-agent 记忆:index + project-notes + solved + playbooks)重构记忆系统为**按专家的 wiki**,落地项目空间:

- **布局**:`<项目根>/.dsh-memory/experts/<专家>/` 下六个文档——`MEMORY.md`(索引:开工召回/收工蒸馏规则 + 相对链接)、`project-notes.md`(项目架构/功能知识)、`conversations.md`(对话结论蒸馏)、`solved.md`(修复问题:症状/根因/解法)、`playbooks.md`(套路,同类 ≥2 次升格)、`progress.md`(该专家进度)。覆盖用户四类记忆需求:架构/功能、对话、修复问题、进度。
- **自动生成**:① `crew_add` 加入项目即生成;② `expert_memory_read` / `expert_memory_append` 对未生成目录惰性幂等生成——第一次跟该专家对话,记忆系统自动出现,无需手动建。
- **工具**:新增 `expert_memory_init` / `read` / `append` / `search` / `status` 五个工具(新 HOST 插件 `dsh-crew-flow-expert-memory`)。`expert` 与 `doc` 均白名单(`KNOWN_EXPERTS` / `EXPERT_DOCS`),路径全由 cwd 派生;搜索不触发生成。
- **不依赖上下文的机制**:专家 persona 固定要求"开工先读自己 MEMORY.md 索引,按需打开链接文档;收工按模板蒸馏"。知识在文件系统,会话间共享。
- **兼容**:平铺共享 `memory_*` 四文件保留,标记为 legacy,不再作为主记忆路径。
- 验证:新增 `verify-expert-memory-core.mjs`、`verify-presets.mjs` 校验 persona 驱动记忆约定、QA T-06(wiki 生命周期 + host 工具层 + crew_add 联动)。