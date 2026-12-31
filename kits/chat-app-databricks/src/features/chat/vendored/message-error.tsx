// From databricks/app-templates, changed for this kit. License: ./LICENSE (Databricks use only).
import { WarningIcon } from './icons';

export const MessageError = ({ error }: { error: string }) => {
  // Attempt to parse and format JSON error messages
  const formatError = (errorMessage: string): { formatted: string; isJson: boolean } => {
    try {
      const parsed = JSON.parse(errorMessage);
      return {
        formatted: JSON.stringify(parsed, null, 2),
        isJson: true,
      };
    } catch {
      return {
        formatted: errorMessage,
        isJson: false,
      };
    }
  };

  const { formatted } = formatError(error);

  return (
    <div className="animate-in fade-in slide-in-from-top-2 relative w-full">
      <div className="mb-1 flex items-center gap-1.5">
        <div className="text-destructive">
          <WarningIcon size={14} />
        </div>
        <span className="text-destructive text-base font-medium">Error</span>
      </div>
      <div className="border-destructive/40 overflow-hidden rounded-xl border">
        <pre className="bg-muted text-foreground overflow-x-auto rounded-md p-2.5 font-mono break-words whitespace-pre-wrap">
          {formatted}
        </pre>
      </div>
    </div>
  );
};
