import { getToolName, type DynamicToolUIPart, type ToolUIPart } from 'ai';
import { CheckIcon, ChevronRightIcon, CircleSlashIcon, TriangleAlertIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/shared/ui/collapsible';
import { Spinner } from '@/shared/ui/spinner';

const show = (value: unknown) =>
  typeof value === 'string' ? value : (JSON.stringify(value, null, 2) ?? '');

/** Seconds since the tool started. Stops with the tool; 0 if it finished before we looked. */
function useElapsed(running: boolean) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!running) return undefined;
    const start = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [running]);
  return seconds;
}

const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

function Details({ label, value }: { label: string; value: unknown }) {
  return (
    <div>
      <p className="text-muted-foreground mb-1 text-xs">{label}</p>
      <pre className="bg-muted max-h-60 overflow-auto rounded-md p-2 text-xs whitespace-pre-wrap">
        {show(value)}
      </pre>
    </div>
  );
}

interface ToolCardProps {
  part: ToolUIPart | DynamicToolUIPart;
  isStreaming: boolean;
}

/** One step the assistant took. Closed at first, so steps don't push the answer off the screen. */
export function ToolCard({ part, isStreaming }: ToolCardProps) {
  const failed = part.state === 'output-error' || part.state === 'output-denied';
  const done = part.state === 'output-available' || failed;
  // After Stop or a lost connection no result will come: don't spin forever.
  const running = !done && isStreaming;
  const seconds = useElapsed(running);

  const status = () => {
    if (running) return { text: 'Running', icon: <Spinner aria-hidden role="presentation" /> };
    if (failed) return { text: 'Failed', icon: <TriangleAlertIcon className="text-destructive" /> };
    if (done) return { text: 'Done', icon: <CheckIcon /> };
    return { text: 'Stopped', icon: <CircleSlashIcon /> };
  };
  const { text, icon } = status();

  return (
    <Collapsible className="rounded-lg border text-sm">
      <CollapsibleTrigger className="group/tool flex w-full items-center gap-2 px-3 py-2 text-left [&_svg]:size-4 [&_svg]:shrink-0">
        {icon}
        <span className="truncate font-medium">{getToolName(part)}</span>
        <span className="text-muted-foreground">{text}</span>
        <span className="text-muted-foreground ml-auto tabular-nums">
          {seconds > 0 && formatTime(seconds)}
        </span>
        <ChevronRightIcon className="transition-transform group-data-[state=open]/tool:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-3 border-t p-3">
        {part.input !== undefined && <Details label="Input" value={part.input} />}
        {part.state === 'output-available' && <Details label="Result" value={part.output} />}
        {part.state === 'output-error' && <Details label="Error" value={part.errorText} />}
      </CollapsibleContent>
    </Collapsible>
  );
}
