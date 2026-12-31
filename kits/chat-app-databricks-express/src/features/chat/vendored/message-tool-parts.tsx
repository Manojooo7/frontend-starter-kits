// From databricks/app-templates, changed for this kit. License: ./LICENSE (Databricks use only).
import { getToolName, type DynamicToolUIPart, type ToolUIPart } from 'ai';
import { cn } from '@/shared/utils';
import { CHOICES_TOOL, parseChoices } from '../choices';
import { ChoiceForm } from './choice-form';
import {
  McpApprovalActions,
  McpTool,
  McpToolContent,
  McpToolHeader,
  McpToolInput,
} from './elements/mcp-tool';
import {
  Tool,
  ToolContent,
  ToolHeader,
  ToolInput,
  ToolOutput,
  type ToolState,
} from './elements/tool';
import type { Approval } from './hooks/use-approval';

type ToolPart = ToolUIPart | DynamicToolUIPart;

interface ToolProps {
  isLoading: boolean;
  approval: Approval;
  canAnswer: boolean;
  onAnswer: (text: string) => void;
}

export const MessageToolGroup = ({ tools, ...rest }: ToolProps & { tools: ToolPart[] }) => {
  const isMultiple = tools.length > 1;
  return (
    <div
      className={cn('flex flex-col gap-2', {
        'border-border/60 bg-muted/20 rounded-md border p-2': isMultiple,
      })}
      data-testid={isMultiple ? 'tool-group' : undefined}
    >
      {tools.map((tool) => (
        <ToolPartRenderer key={tool.toolCallId} part={tool} {...rest} />
      ))}
    </div>
  );
};

/** The output block shared by MCP and normal tool cards. */
const ToolResult = ({ part }: { part: ToolPart }) => {
  if (part.state === 'output-error') {
    return (
      <ToolOutput
        output={<div className="rounded border p-2 text-red-500">Error: {part.errorText}</div>}
      />
    );
  }
  if (part.state !== 'output-available' || part.output == null) return null;
  return (
    <ToolOutput
      output={
        <div className="font-mono text-sm whitespace-pre-wrap">
          {typeof part.output === 'string' ? part.output : JSON.stringify(part.output, null, 2)}
        </div>
      }
    />
  );
};

const McpToolCard = ({
  part,
  state,
  approval,
}: {
  part: ToolPart;
  state: ToolState;
  approval: Approval;
}) => {
  const id = part.approval?.id ?? part.toolCallId;
  const metadata = 'callProviderMetadata' in part ? part.callProviderMetadata : undefined;
  return (
    <McpTool defaultOpen={true}>
      <McpToolHeader
        serverName={metadata?.databricks?.mcpServerName?.toString()}
        toolName={getToolName(part)}
        state={state}
        approved={part.approval?.approved}
      />
      <McpToolContent>
        <McpToolInput input={part.input} />
        {part.state === 'approval-requested' && !approval.readOnly && (
          <McpApprovalActions
            onApprove={() => void approval.submit(id, true)}
            onDeny={() => void approval.submit(id, false)}
            isSubmitting={approval.pendingId === id}
          />
        )}
        <ToolResult part={part} />
      </McpToolContent>
    </McpTool>
  );
};

const ToolPartRenderer = ({
  part,
  isLoading,
  approval,
  canAnswer,
  onAnswer,
}: ToolProps & { part: ToolPart }) => {
  const toolName = getToolName(part);
  const choices =
    toolName === CHOICES_TOOL && part.state !== 'input-streaming' && parseChoices(part.input);
  if (choices) return <ChoiceForm choices={choices} disabled={!canAnswer} onSubmit={onAnswer} />;

  // Some agents run a tool themselves and never report its result.
  const state =
    part.providerExecuted && !isLoading && part.state === 'input-available'
      ? 'output-available'
      : part.state;
  if (part.approval) return <McpToolCard part={part} state={state} approval={approval} />;

  return (
    <Tool>
      <ToolHeader type={toolName} state={state} toolCallId={part.toolCallId} live={isLoading} />
      <ToolContent>
        <ToolInput input={part.input} />
        <ToolResult part={part} />
      </ToolContent>
    </Tool>
  );
};
