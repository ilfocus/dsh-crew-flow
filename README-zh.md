# dsh-crew-flow(个人编码工作台)

> **版本 0.4.0。**

一个 DeepSeek Harness (dsh) 插件:个人编码工作台。它给你一个小型专家库、一份**项目级 crew 设置**、一套**按专家的记忆 wiki**、preset 自带的行业技能,以及一个侧边栏专家面板——每个专家的项目知识持久化在文件里,不依赖大模型上下文窗口。

本版本新增 **expert-hub 客户端面板**与 **preset skills/**:侧边栏脚部按钮打开专家库弹窗;每个专家预设附带两份 `skills/*/SKILL.md` 领域知识文件,由 skill-filesystem 注册进该预设的技能层,模型按需加载。

## 它是什么

- **专家预设** —— `ios-engineer`、`backend-python`、`web-frontend`、`android-engineer`、`node-engineer`。每个都是带领域 persona 的 dsh agent preset,基于 dsh 自带的 `code` preset 骨架改造。全局安装进 dsh 的预设列表,一次装好、当"角色库"用;开会话时选一个即可。
- **项目 crew** —— 本项目由哪些专家参与,按项目设置在 `<项目根>/.dsh-crew-flow/crew.yml`:
  - `crew_list` —— 查看本项目 crew;
  - `crew_add(id)` —— 加入一个已内置专家(幂等;同时生成该专家的记忆 wiki);
  - `crew_remove(id)` —— 移出一个专家。
- **专家记忆 wiki** —— 每个专家一份,落在 `<项目根>/.dsh-memory/experts/<专家>/`,第一次跟该专家对话时自动生成:
  - `expert_memory_init(expert)` —— 提前生成某专家的 wiki(幂等);
  - `expert_memory_read(expert, doc)` —— 读某篇文档;
  - `expert_memory_append(expert, doc, entry)` —— 追加一行带时间戳的记录;
  - `expert_memory_search(query[, expert])` —— 搜一个专家的 wiki,或全部;
  - `expert_memory_status()` —— 哪些专家的 wiki 已存在、各多少行。

  每份 wiki 是一个 markdown 文档集合,由索引页链接起来:

  ```
  .dsh-memory/experts/<专家>/
  ├── MEMORY.md            # 索引 —— 召回/蒸馏规则 + 指向各文档的链接
  ├── project-notes.md     # 项目架构与功能知识
  ├── conversations.md     # 开发过程对话的结论蒸馏
  ├── solved.md            # 修复过的问题(症状/根因/解法)
  ├── playbooks.md         # 可复用套路(同类问题 ≥2 次提炼)
  └── progress.md          # 该专家的项目进度
  ```

  专家 persona 会要求它**开工召回**(先读自己的索引,按需打开链接文档)、**收工蒸馏**(按各文档模板追加新事实/solved/进度)。因为知识全在文件里,新会话直接读文件就能"想起来",不需要上下文窗口一直背着。
- **旧共享记忆** —— `memory_read` / `memory_append` / `memory_search` / `memory_status`,读写 `.dsh-memory/` 下平铺的 `progress` / `changes` / `bugs` / `decisions` 四文件。保留用于兼容;主记忆路径已切换到专家记忆 wiki。
- **preset 技能** —— 每个专家预设附带两份 `skills/*/SKILL.md`(带 front-matter `summary` 的精炼领域知识)。安装器把它们拷进 `$DSH_HOME/.agent-presets/<id>/skills/`,由 `skill-filesystem` 注册进该预设的技能层,模型按需当 LLM wiki 加载:
  - `ios-engineer` —— `ios-architecture`、`swift-conventions`
  - `backend-python` —— `python-backend`、`api-design`
  - `web-frontend` —— `react-patterns`、`frontend-conventions`
  - `android-engineer` —— `android-architecture`、`kotlin-conventions`
  - `node-engineer` —— `node-backend`、`js-conventions`
- **expert-hub 面板** —— 一个浏览器半 client 插件(`dsh.client`)。包声明 `dsh.client: { platform: "web", inject: ["slots"] }` 并 ship `./lib/client.js`——一份手写的、符合 `window.__ModuleLoader__.load({ id, factory })` 闭包契约的 bundle。它注册一个 `sidebar.footer.action` 条目:一个"专家库"按钮,点击弹出面板列出内置专家及其描述,并提示 `crew_*` / `expert_memory_*` 工具。host 桩件(`host/expert-hub.js`)给 Loader 一行,使 client-module 系统扫描本包并在 `/plugins/dsh-crew-flow/client.js` 提供 bundle。

## 安装

```sh
dsh plugin --profile web add <本包路径>
```

重启 dsh,开会话时选专家预设(**iOS 工程师** / **后端 Python** / **Web 前端** / **Android 工程师** / **Node 工程师**)。

专家预设会在 dsh 首次以该插件启动时被拷贝到 `$DSH_HOME/.agent-presets/`。

## 使用

在任意专家会话中,把会话工作目录设为项目根:

```
crew_add ios-engineer
expert_memory_read ios-engineer index
expert_memory_append ios-engineer project-notes "技术栈: Swift + SwiftUI,登录模块在 auth/"
expert_memory_append ios-engineer solved "| 症状: iOS17 登录 401 | 根因: 证书过期 | 解法: 重签 | 关键词: 401"
expert_memory_append ios-engineer progress "| 阶段: 登录模块 | 状态: 进行中 | 下一步: OAuth2"
expert_memory_search 401
expert_memory_status
```

第一次 `expert_memory_read` 会自动生成 wiki;`crew_add` 更早——专家一加入项目就有整套记忆。追加的条目按各文档头部模板写成带时间戳的一行。

## 配置

设置在 profile 的 `cordis.patch.yml` 里,行 id 分别为 `dsh-crew-flow-memory`(旧共享记忆目录名)、`dsh-crew-flow-expert-memory`(专家 wiki 目录名,需与前者保持一致)与 `dsh-crew-flow-presets`(关闭预设安装)。crew 配置是项目级的:直接编辑 `.dsh-crew-flow/crew.yml`,或用 `crew_*` 工具。

## 开发

跑检查(核心逻辑单测 + 预设结构 + patch 校验 + QA 用例):

```sh
npm test
```

## 许可证

MIT
