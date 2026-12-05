# 与上游分离的工作流（fork 维护指南）

本仓库是 `stablyai/orca`（MIT）的 fork，用来把 **DeepSeek Harness (dsh)** 做成一等公民
（ACP 聊天 + 会话历史）以及后续的 UI 打磨。**所有改动只在特性分支上，`main` 永远等于上游 tag。**

## 远端约定

```bash
origin    https://github.com/supperzl/orca.git   # 我们的 fork
upstream  https://github.com/stablyai/orca.git   # 官方
```

分支：

| 分支     | 用途                                                  |
| -------- | ----------------------------------------------------- |
| `main`   | 上游 `main` 的镜像（永不提交自己的改动）              |
| `custom` | dsh + UI 改动，按主题拆成多个 commit，跟随上游 rebase |

## 铁律：上游能覆盖的，一律用上游原样

**只要上游已经实现了同一件事，就整段用上游的代码和 UI，不要保留、也不要「改良」自己的版本。**
fork 只做上游没有的东西（当前就是 dsh 一等公民 + 少量 dsh 相关文案/排版）。
每次 rebase 前先问：这条改动上游现在有了吗？有了 → 删掉我们的，`git rebase --skip` 掉那个提交。
判断标准是「功能是否被覆盖」，不是「我们的版本是否更好看」。

## 我们的改动面（越少越好，方便 rebase）

基线：`v1.4.291`（21 个文件）。

**dsh 已由上游接管**（v1.4.291 起）：ACP 启动 spec、专属 dialect、hook 包与 home patch、
transcript import、历史扫描（含工具调用事件）、`NATIVE_CHAT_AGENTS`/`BOT_AGENTS`/`AI_VAULT_AGENTS`
名单、技能 profile、前言投递（Cordis `--patch` 注入）都是上游实现。我们原来那批 dsh 提交已整段丢弃。

剩下的只有上游没做的：

```
# dsh 相关的两处补丁
src/main/dsh/dsh-acp-launch-spec.ts                absoluteMcpCommands: true
src/main/acp/launch/{acp-launch-contract,acp-structured-launch-resolution}.ts
                                                   该开关的声明与调用点
src/main/bots/bot-tools-acp.ts                     ACP mcpServers 裸命令按会话 PATH 解析成绝对路径
src/shared/native-chat/input/task-lists/native-chat-task-list.ts   dsh 的 todo_write / update_steps（steps 字段）

# 工具行（Gemini/agy 的输入形状上游还不认）
src/shared/native-chat/tools/native-chat-tool-input-alias.ts       大写 key → 规范 key（新增）
src/shared/native-chat/tools/native-chat-diff.ts                  edits 多段、整文件重写
src/shared/native-chat/tools/native-chat-tool-summary.ts          归一化入口接别名
src/shared/native-chat/tools/native-chat-tool-line-label.ts        任务/子代理/计划/MCP 短值
src/shared/native-chat/tools/native-chat-tool-icon.ts              dsh 工具名分类
src/shared/native-chat/tools/native-chat-tool-input-text.ts
src/renderer/src/components/native-chat/tools/lines/native-chat-tool-line-label.ts

# UI 打磨
src/renderer/src/assets/main.css                   --chat-unread / --chat-link 跟随 --primary
src/renderer/src/components/native-chat/appearance/*  行内 code 边框
src/renderer/src/i18n/locales/{en,zh,zh-Hant}.json 工具行动词（plan/task/scheduled）
```

**agy 用量与 dsh 都归上游**：`v1.4.287` 起 agy 用量是 opt-in 实现（设置 → 账户 → Antigravity，
或 外观 → 状态栏开关，默认关闭）；`v1.4.291` 起 dsh 是一等公民。我们自研的两套都不再保留，
只在上面这些「上游还没做」的地方补丁。

## 跟进上游新版本

```bash
git fetch upstream main --tags
git checkout main && git merge --ff-only upstream/main   # main 永远跟随官方 main
git checkout custom
git rebase --onto v1.4.287 v1.4.286 custom       # 把我们的提交搬到新的发布 tag 上
pnpm run typecheck                                        # 穷尽表会立刻告诉我们上游加了什么 agent
pnpm run build:mac                                        # 重打
git push --force-with-lease origin custom
```

typecheck 是这套流程的护栏：上游每新增一个 agent，`Record<AiVaultAgent, …>` / `NativeChatAgent`
的穷尽检查就会报错，逼着我们显式补齐，而不是线上才炸。

## 提交规范

- 一个主题一个 commit：`feat(dsh-chat)` / `feat(dsh-history)` / `fix(...)` / `chore(...)`；
- 不把构建产物、`dist/`、`node_modules/` 提交进来（见 `.gitignore`）；
- 如果某个改动只是「为了通过 typecheck 的补齐」，单独放一个 `chore` commit，方便 rebase 时整条跳过。

## 与官方包并存

打包出来的 app 仍然使用 `com.stablyai.orca`（与官方相同），因此**不要同时运行两个**。
需要并存时把 `config/electron-builder.config.cjs` 的 `appId` 改成 `com.supperzl.orca-dsh`，
并接受独立的 userData 目录（历史/设置不共享）。

## 和 `orca-ui-patch` / `orca-dsh` 的关系

那两个仓库是「对官方安装包打补丁」的应急方案（不改源码、每次升级要重锚）。
fork 稳定后应以 fork 为主；补丁仓库保留作官方版热修和对照参考。

> 注意：上游的发布 tag 与 `main` 会分叉（release 分支自带 cherry-pick），
> rebase 基线用 tag，`main` 只用来对照上游最新代码。
