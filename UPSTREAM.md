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

基线：`v1.4.287`（42 个文件）。

```
# dsh 作为一等公民
src/main/dsh/                                      新增：ACP 启动 spec（--profile acp）
src/main/acp/launch/acp-launch-registry.ts         注册 spec
src/main/acp/launch/{acp-instructions,acp-launch-contract,acp-structured-launch-resolution}.ts
                                                   AGENTS.md/CLAUDE.md 前言投递 + absoluteMcpCommands
src/shared/agent-launch/permissions/agent-chat-permission-support.ts   原生聊天名单/权限模式
src/shared/bots/bot-record-schemas.ts              BOT_AGENTS 加入 dsh
src/main/bots/bot-tools-acp.ts                     ACP mcpServers 命令解析成绝对路径
src/main/ai-vault/scanners/dsh/                    新增：历史扫描 + 解析
src/main/ai-vault/{discovery,parsing,scope,parse-cache,session-scanner-types}.ts   各穷尽表 + dshSessionsDir
src/main/ai-vault-search/indexing/session-search-index-consumer.ts     索引开关
src/shared/ai-vault/{contracts,session-display,resume}/…               白名单、显示名、log、resume
src/shared/native-chat/input/{commands,task-lists}/…                   技能 profile、任务清单
src/shared/native-chat/tools/*                     工具输入别名（agy 大写 key）与 dsh 工具名
src/renderer/src/components/native-chat/tools/lines/native-chat-tool-line-label.ts

# UI 打磨
src/renderer/src/assets/main.css                                      --chat-unread / --chat-link 跟随 --primary
src/renderer/src/components/native-chat/appearance/*                  行内 code 边框
src/renderer/src/components/native-chat/markdown/native-chat-markdown.css   标题/表格/引用排版
src/renderer/src/components/native-chat/queue/*                       排队卡紧凑化
src/renderer/src/components/native-chat/messages/reasoning/*           思考单行摘要 + 追尾
src/renderer/src/i18n/locales/{zh,zh-Hant}.json                       dsh 工具行动词的中文文案
```

**agy 用量完全交给上游**：`v1.4.287` 以 opt-in 方式恢复了它（设置 → 账户 → Antigravity，或
外观 → 状态栏开关，默认关闭，开启需确认风险说明），实现比我们原来的更全（独立 fetch lane、
Windows 发现、pool 标签）。我们自研的那套（`accounts.antigravityUsage` RPC、状态栏 chip、
设置页用量行、pool 文案与名册版式）已全部撤回，不再保留任何自研实现。

绝大多数是**追加一项**，冲突时几乎总是「两边都加了一行」，取并集即可。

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
