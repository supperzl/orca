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
| `main`   | 只做快进到上游 tag（永不提交自己的改动）              |
| `custom` | dsh + UI 改动，按主题拆成多个 commit，跟随上游 rebase |

## 我们的改动面（越少越好，方便 rebase）

```
src/main/dsh/                                      新增：ACP 启动 spec
src/main/ai-vault/scanners/dsh/                    新增：历史扫描 + 解析
src/main/acp/launch/acp-launch-registry.ts         注册 spec
src/shared/agent-launch/permissions/agent-chat-permission-support.ts   原生聊天名单/权限模式
src/shared/ai-vault/contracts/ai-vault-types.ts     白名单 + 显示名
src/shared/ai-vault/session-display/ai-vault-session-log-resource.ts   日志 resolver
src/shared/ai-vault/resume/ai-vault-resume-command.ts                  resume 命令
src/shared/native-chat/input/commands/native-chat-agent-profiles.ts   技能 profile
src/main/ai-vault/{discovery,parsing,scope,parse-cache}/…              各穷尽表
src/main/ai-vault-search/indexing/session-search-index-consumer.ts     索引开关
src/main/rate-limits/providers/antigravity/                           恢复的 agy 用量查询（上游 289e3c029e 移除）
src/main/runtime/rpc/methods/accounts/antigravity-accounts.ts         accounts.antigravityUsage RPC
src/renderer/src/components/settings/accounts/providers/AntigravityAccountsSection.tsx  用量行
src/renderer/src/assets/main.css                                      --chat-unread / --chat-link 跟随 --primary
src/renderer/src/components/native-chat/markdown/native-chat-markdown.css  标题/表格/引用排版
src/renderer/src/components/native-chat/queue/*                       排队卡紧凑化
```

绝大多数是**追加一项**，冲突时几乎总是「两边都加了一行」，取并集即可。

## 跟进上游新版本

```bash
git fetch upstream --tags
git checkout main && git merge --ff-only upstream/main   # main 永远跟随官方 main
git checkout custom
git rebase --onto v1.4.287 v1.4.286 custom       # 把我们的提交搬到新 tag 上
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
