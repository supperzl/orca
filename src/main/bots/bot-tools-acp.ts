// An ACP agent's bot tools reach it as the `mcpServers` of the session it opens or reopens, sent over
// stdin, so they need no folder trust or config file, and a session started anywhere else never sees them.
import { isAbsolute } from 'node:path'
import type { McpServer } from '../acp/generated/acp-protocol.generated'
import { resolveExecutableCommandAsync } from '../../shared/shell/command-resolution/node-cli-command-async-resolution'
import { acpMcpServer } from '../acp/launch/acp-mcp-server'
import { wrapAntigravityAcpMcpServers } from '../antigravity/antigravity-acp-mcp-servers'
import type { SessionMcpTools } from '../mcp-servers/session-mcp-tools'
import { mcpServerSetKey } from '../mcp-servers/mcp-server-set-key'

export function acpBotMcpServers(tools: SessionMcpTools): McpServer[] {
  return tools.servers.map(acpMcpServer)
}

/** The same servers with each bare command replaced by the path the launch's own PATH finds; one it
 *  cannot find stays as it was, for the agent to resolve in its environment. */
async function withAbsoluteCommands(
  servers: readonly McpServer[],
  env: Readonly<Record<string, string>>
): Promise<McpServer[]> {
  const pathEnv = env.PATH ?? env.Path ?? null
  return Promise.all(
    servers.map(async (server) => {
      const command =
        'command' in server && typeof server.command === 'string' ? server.command : null
      if (command === null || isAbsolute(command)) {
        return server
      }
      const resolved = await resolveExecutableCommandAsync(command, { pathEnv })
      return resolved ? { ...server, command: resolved } : server
    })
  )
}

/** A launch's servers: Orca's (none when its tools are off) beside the agent's own, Orca's winning
 *  a shared name. `toolsKey` keys only Orca's; none when the agent's own couldn't be read (`ownRead`
 *  false: their names decide which of Orca's it gets), so no launch compares an unknown set. */
export async function acpLaunchServers(
  tools: SessionMcpTools,
  own: readonly McpServer[],
  toolsOff: unknown,
  ownRead: boolean,
  launchContext?: { agent: string; dataDirectory: string },
  /** For an agent that rejects a bare command (`AcpLaunchSpec.absoluteMcpCommands`): the launch's
   *  environment, whose PATH finds the path to send; null sends the names as they are. */
  resolveCommandsIn: Readonly<Record<string, string>> | null = null
): Promise<{ mcpServers: McpServer[]; toolsKey?: string }> {
  const rawOrca = toolsOff ? [] : acpBotMcpServers(tools)
  const orca = launchContext
    ? await wrapAntigravityAcpMcpServers(launchContext.agent, rawOrca, launchContext.dataDirectory)
    : rawOrca
  const beside = own.filter((one) => !orca.some((bot) => bot.name === one.name))
  const mcpServers = resolveCommandsIn
    ? await withAbsoluteCommands([...orca, ...beside], resolveCommandsIn)
    : [...orca, ...beside]
  return { mcpServers, ...(ownRead ? { toolsKey: await mcpServerSetKey(orca) } : {}) }
}
