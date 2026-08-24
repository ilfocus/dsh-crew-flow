# 任务表 — dsh-crew-flow 基础功能

本表对应 PRD `docs/design/prd-2026-08-24-dsh-crew-flow.md`(v1)。本次工作为一个里程碑:基础功能。所有任务执行顺序:T-01 先行,其余并行(文件互不重叠)。

---

## T-01 项目骨架

- **Verdicts**: code: not run — 本会话无 crew 评审角色（用户选择单 agent 模式）; security: not run — 本会话无 crew 评审角色（用户选择单 agent 模式）; qa: pass — QA 用例全绿（单 agent 自测）; doc: not run — 本会话无 crew 评审角色（用户选择单 agent 模式）
- **任务**:建立可安装的 DSH 插件包骨架。
- **Shape**: solo
- **文件**:
  - `package.json`
  - `cordis.patch.yml`
  - `README.md`(主文件,英文)
  - `README-zh.md`(与主文件同内容,中文)
  - `CHANGELOG.md`
- **DoD**:
  1. `package.json` 是合法 JSON,`name` 为 `dsh-crew-flow`,`type` 为 `module`,含 `dsh.bundle.patch`(指向 `./cordis.patch.yml`)与 `dsh.desktop.presets`(三个 id:`ios-engineer`、`backend-python`、`web-frontend`,各指向 `./preset/<id>`);`exports` 含 `./host/memory.js`、`./host/presets.js`、`./package.json`;`scripts.test` 为 `node tools/verify-memory-core.mjs && node tools/verify-presets.mjs && node tools/verify-patch.mjs && bash qa/run-all.sh`。验证命令:`node -e "const p=require('./package.json'); if(p.name!=='dsh-crew-flow') throw 1; if(!p.scripts.test.includes('verify-memory-core')) throw 2"`。
  2. `cordis.patch.yml` 含两行 host 插件,id 分别为 `dsh-crew-flow-memory`(name `dsh-crew-flow/host/memory.js`)与 `dsh-crew-flow-presets`(name `dsh-crew-flow/host/presets.js`),采用 `- insert:` 包裹(参照 dsh-crew 的 cordis.patch.yml 形态)。
  3. `README.md` 与 `README-zh.md` 讲同一件事:项目是什么、安装命令(`dsh plugin --profile web add <路径>`)、重启后选专家预设、四个 memory 工具的用途、`npm test` 跑验证。两文件除语言外要点一致。
  4. `CHANGELOG.md` 有 `0.1.0` 条目,写"基础功能:专家 preset 与 project-memory 工具"。
  5. 验证命令:`node -e "JSON.parse(require('node:fs').readFileSync('package.json','utf8'))"` 退出码 0,且 `node -e "JSON.parse(require('node:fs').readFileSync('cordis.patch.yml'))"` 可被 YAML 解析(用 `node -e "require('js-yaml')"` 不可用时,改为人工确认格式归结于 verify-patch.mjs 检查,见 T-04)。

## T-02 project-memory 功能

- **Verdicts**: code: not run — 本会话无 crew 评审角色（用户选择单 agent 模式）; security: not run — 本会话无 crew 评审角色（用户选择单 agent 模式）; qa: pass — QA 用例全绿（单 agent 自测）; doc: not run — 本会话无 crew 评审角色（用户选择单 agent 模式）
- **任务**:实现项目级共享记忆:纯函数核心 + DSH 工具注册。
- **Shape**: solo
- **文件**:
  - `lib/memory-core.mjs`
  - `host/memory.js`
  - `tools/verify-memory-core.mjs`
- **DoD**:
  1. `lib/memory-core.mjs` 导出纯函数(不依赖 DSH 运行时,可直接 node 调用):
     - `memoryDir(cwd)` — 返回 `<cwd>/.dsh-memory/`,cwd 非法(空/非字符串)时抛错;
     - `KINDS` — `['progress','changes','bugs','decisions']`,各对应 `progress.md`、`changes.md`、`bugs.md`、`decisions.md`;
     - `readMemory(memoryDir, kind)` — 返回该记忆文件的全文(不存在时返回空字符串,不抛错);
     - `appendMemory(memoryDir, kind, entry)` — 在对应文件追加一条:`- <ISO 时间戳> <entry>` 换行;自动创建目录;返回新文件全文;kind 非法时抛错;
     - `searchMemory(memoryDir, query)` — 跨四个文件 grep(大小写不敏感),返回 `[{file, line, text}]`;query 为空时抛错;
     - `memoryStatus(memoryDir)` — 返回每个 kind 的文件是否存在与行数。
  2. `host/memory.js` 是 Cordis 插件(`export const name = 'dsh-crew-flow-memory'`,`export function apply(ctx)`),用 `@deepseek-ai/dsh-tools` 的 `defineTool` 在 `ctx.tools` 注册四个工具:`memory_read`、`memory_append`、`memory_search`、`memory_status`。工具执行时以 `exec.agent.session.header.cwd` 为项目根(参照 `@deepseek-ai/dsh-session` 的类型;无 agent 或 cwd 缺失时抛明确错误)。写路径固定为 `<cwd>/.dsh-memory/` 下,工具内部拒绝任何让路径逃出该目录的输入(kind 白名单校验)。
  3. `tools/verify-memory-core.mjs` 用 node 内置 assert 测试纯函数,在临时目录(如 `os.tmpdir()` 下新建)里做全链路:append 一条 → read 读回 → search 命中 → status 行数正确;并测非法 kind 抛错、不存在文件读回空串。脚本退出码 0 为绿。
  4. 验证命令:`node tools/verify-memory-core.mjs` 退出码 0。
  5. 提交前先跑 `node tools/verify-memory-core.mjs` 呈现一次失败(测试先行证据),再实现至绿。

## T-03 专家 preset 与安装器

- **Verdicts**: code: not run — 本会话无 crew 评审角色（用户选择单 agent 模式）; security: not run — 本会话无 crew 评审角色（用户选择单 agent 模式）; qa: pass — QA 用例全绿（单 agent 自测）; doc: not run — 本会话无 crew 评审角色（用户选择单 agent 模式）
- **任务**:建立三个专家 agent-preset,并提供把 preset 安装进 `$DSH_HOME/.agent-presets/` 的宿主插件。
- **Shape**: solo
- **文件**:
  - `preset/ios-engineer/preset.yml`
  - `preset/ios-engineer/agent.cordis.yml`
  - `preset/backend-python/preset.yml`
  - `preset/backend-python/agent.cordis.yml`
  - `preset/web-frontend/preset.yml`
  - `preset/web-frontend/agent.cordis.yml`
  - `host/presets.js`
- **DoD**:
  1. 三个 preset 目录各含 `preset.yml`(name/description/order)与 `agent.cordis.yml`(agent 平面组合),结构与 DSH 自带 `code` preset 一致(shell、filesystem、jobs、skills、goals、planning、compaction、delegation、tool-ask-user、tool-todo、tool-web 等行保留),仅替换 persona 行为领域身份:
     - `ios-engineer` — iOS 工程师(描述:Swift/SwiftUI/UIKit、Xcode、模拟器调试,遵守 Apple 平台惯例);
     - `backend-python` — 后端工程师(描述:Python、FastAPI/Django、数据库与 API 设计);
     - `web-frontend` — Web 前端工程师(描述:TypeScript/React、CSS、性能与可访问性)。
     persona `config.text` 保留 `{{model}}` / `{{cwd}}` 模板。
  2. 三个 `preset.yml` 的 `order` 各不同(如 5/6/7),避免与现有预设(order 1–4)冲突。
  3. `host/presets.js` 是 Cordis 插件(`export const name = 'dsh-crew-flow-presets'`,`export function apply(ctx)`),在 apply 时把本包 `preset/` 下三个目录拷贝到 `$DSH_HOME/.agent-presets/<id>/`(参照 dsh-crew `host/crew.js` 的 `installPreset` 模式):幂等(带 `.installed-by-dsh-crew-flow` stamp 文件,同名版本不重拷,升级覆盖);只替换本插件写过的目录,他人写的同名目录不动并报告。
  4. 验证命令:`node tools/verify-presets.mjs` 退出码 0(该脚本由 T-04 提供,本任务完成后应在里程碑收尾时全绿)。
  5. 演示证据:提交说明或报告里给出三个 preset 的 persona 行文本。

## T-04 结构检查脚本

- **Verdicts**: code: not run — 本会话无 crew 评审角色（用户选择单 agent 模式）; security: not run — 本会话无 crew 评审角色（用户选择单 agent 模式）; qa: pass — QA 用例全绿（单 agent 自测）; doc: not run — 本会话无 crew 评审角色（用户选择单 agent 模式）
- **任务**:写两个 verify 脚本,让 `npm test` 能检查 preset 结构与插件 patch。
- **Shape**: solo
- **文件**:
  - `tools/verify-presets.mjs`
  - `tools/verify-patch.mjs`
- **DoD**:
  1. `tools/verify-presets.mjs`:对 `preset/` 下每个目录检查——`preset.yml` 与 `agent.cordis.yml` 存在且可被 YAML 解析;`preset.yml` 含非空 `name` 与 `order`(数字);`agent.cordis.yml` 含 id 为 `persona` 的行。任一不满足则退出码非 0 并打印具体文件与原因。
  2. `tools/verify-patch.mjs`:解析 `cordis.patch.yml`,检查 `insert` 下每行 id 唯一、`name` 指向的文件(相对本包根)存在。任一不满足则退出码非 0。
  3. 两个脚本都用 node 内置模块(如 `node:fs`、手写最小 YAML 解析或 `js-yaml` 若仓库内可用——倾向不引依赖,用轻量解析,如仅检查关键行存在与缩进)。
  4. 验证命令:`node tools/verify-presets.mjs && node tools/verify-patch.mjs` 退出码 0。
  5. 脚本对缺失文件的情况能红(破坏性自检:临时删一个 preset.yml 应失败;报告里给出该自检结果)。