# ADR 0001 — project-memory 工具的形状

日期:2026-08-24。状态:已采纳。作者:PM(小工作,无架构师)。

## 要决定什么

project-memory 工具的四个细节:记忆文件的格式、工具注册在哪一层、项目根如何定位、实现语言。

## 选项

本次工作在单 agent 模式下完成,没有工程师的 `Q-` 文件可供逐字引用;以下选项来自需求文档 `dsh-coding-workbench.md` 第 4.2 节与实现过程中的取舍。

1. **记忆文件格式**:
   - A. 纯 Markdown 文件,每条一行 `- <ISO 时间戳> <内容>`,按类别分 `progress.md` / `changes.md` / `bugs.md` / `decisions.md`(采用);
   - B. JSON / YAML 结构化存储(每类一个结构化文件);
   - C. 单一 SQLite 或 KV 存储。
   - 选 A 的理由:人类可读、可进版本库、diff 友好;与 dsh-crew"角色通过磁盘文件协作"的既有形态一致;零依赖;后续升级为 B/C 时 `memory_read` 的返回值仍以文本呈现,不破坏接口。
2. **工具注册层**:
   - A. host 平面(`cordis.patch.yml` insert 的宿主插件,对所有会话可见)(采用);
   - B. 放进各专家 preset 的 `agent.cordis.yml`(每个 preset 各挂一行)。
   - 选 A 的理由:记忆是"项目级"的,任意会话(包括未来新增的专家)都应能读写;A 只需一行,不会随 preset 数量增长重复。
3. **项目根定位**:
   - A. 直接使用调用方 agent 会话的 `header.cwd`(`exec.agent.session.header.cwd`),记忆根为 `<cwd>/.dsh-memory`(采用);
   - B. 经 `ctx.workspaceRegistry.resolveByPath(cwd)` 解析为注册工作区后再取根。
   - 选 A 的理由:会话 cwd 本身就是"该项目"的锚点;`resolveByPath` 会增加对 host 服务的注入依赖,而工具执行上下文里没有稳定的 registry 引用;cwd 缺失时工具明确报错,不会静默写错位置。
4. **实现语言**:
   - A. 纯 JavaScript(ESM),零运行时依赖(采用);
   - B. TypeScript(需构建步骤)。
   - 选 A 的理由:与 dsh-crew 的插件形态一致,装完即用;`defineTool` 是唯一的外部引用,且只在 DSH 运行时解析(peer 依赖)。

## 决策

全部采用 A 项。

## 理由

见各选项的"选 X 的理由"。总体原则:最小依赖、人类可读、与现有参考仓库(dsh-crew)形态一致、工具层薄(核心逻辑为纯函数,可单测)。

## 后果

- `lib/memory-core.mjs` 保持零依赖纯函数,`host/memory.js` 仅做 DSH 胶水。
- 记忆文件与项目共存,随版本库分发;写入路径被 kind 白名单与 cwd 双重约束,无法逃出 `<cwd>/.dsh-memory/`。
- 后续如需结构化存储或语义检索(工作台阶段 3),在 core 层替换实现即可,四个工具接口不变。