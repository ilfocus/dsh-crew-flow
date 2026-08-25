# dsh-crew-flow(个人编码工作台)

> **版本 0.2.0。**

一个 DeepSeek Harness (dsh) 插件:个人编码工作台。它给你一个小型专家库、一份**项目级 crew 设置**,以及每个专家会话都能读写的一份**项目级共享记忆**。

本版本在基础功能之上新增 **项目 crew**:一种项目级设置,声明哪些已内置专家参与本项目的建设;记忆条目也支持归属到具体专家。

## 它是什么

- **专家预设** —— `ios-engineer`、`backend-python`、`web-frontend`。每个都是带领域 persona 的 dsh agent preset,基于 dsh 自带的 `code` preset 骨架改造。全局安装进 dsh 的预设列表,一次装好、当"角色库"用;开会话时选一个即可。
- **项目 crew** —— 本项目由哪些专家参与,按项目设置在 `<项目根>/.dsh-crew-flow/crew.yml`:
  - `crew_list` —— 查看本项目 crew;
  - `crew_add(id)` —— 加入一个已内置专家(幂等);
  - `crew_remove(id)` —— 移出一个专家。
- **项目记忆** —— 每个会话都能调用的四个工具:
  - `memory_read(kind[, topic])` —— 读一类记忆文件(`progress` / `changes` / `bugs` / `decisions`),可按主题过滤;
  - `memory_append(kind, entry[, expert])` —— 追加一行带时间戳的记录,可选归属到某个 crew 专家(记为 `[expert]`);
  - `memory_search(query)` —— 跨四个文件搜索;
  - `memory_status()` —— 哪些文件存在、各有多少行。
- 记忆存在 `<项目根>/.dsh-memory/` —— 在你的工作目录里,随项目走,可进版本库。crew 配置在 `<项目根>/.dsh-crew-flow/crew.yml`,同样随项目走。

## 安装

```sh
dsh plugin --profile web add <本包路径>
```

重启 dsh,开会话时选专家预设(**iOS 工程师** / **后端 Python** / **Web 前端**)。

三个专家预设会在 dsh 首次以该插件启动时被拷贝到 `$DSH_HOME/.agent-presets/`。

## 使用

在任意专家会话中,把会话工作目录设为项目根:

```
crew_add ios-engineer
crew_add backend-python
crew_list
memory_append bugs "iOS 17 上登录返回 401" expert=ios-engineer
memory_read bugs
memory_search "401"
memory_status
```

每次 `crew_add` 会把项目 crew 写到 `.dsh-crew-flow/crew.yml`。每次 `memory_append` 会向 `.dsh-memory/` 下对应文件写一行 `- <时间戳> [<专家>] <内容>`。同一项目的另一个专家会话读到的是同一批文件——这就是共享的、有归属的记忆。

## 配置

设置在 profile 的 `cordis.patch.yml` 里,行 id 分别为 `dsh-crew-flow-memory`(改记忆目录名)与 `dsh-crew-flow-presets`(关闭预设安装)。crew 配置是项目级的:直接编辑 `.dsh-crew-flow/crew.yml`,或用 `crew_*` 工具。

## 开发

跑检查(核心逻辑单测 + 预设结构 + patch 校验 + QA 用例):

```sh
npm test
```

## 许可证

MIT