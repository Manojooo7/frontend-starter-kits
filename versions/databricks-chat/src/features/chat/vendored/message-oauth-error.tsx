// From databricks/app-templates, changed for this kit. License: ./LICENSE (Databricks use only).
import { useState } from 'react';
import { LogIn, RefreshCw, ChevronDown, ChevronUp, KeyRound } from 'lucide-react';
import { Button } from './ui/button';
import {
  findLoginURLFromCredentialErrorMessage,
  findConnectionNameFromCredentialErrorMessage,
} from './lib/oauth-error-utils';

interface MessageOAuthErrorProps {
  error: string;
  onRetry: () => void;
}

export const MessageOAuthError = ({ error, onRetry }: MessageOAuthErrorProps) => {
  const [showDetails, setShowDetails] = useState(false);

  const loginUrl = findLoginURLFromCredentialErrorMessage(error);
  const connectionName = findConnectionNameFromCredentialErrorMessage(error);

  // If we can't extract the required info, don't render
  if (!loginUrl || !connectionName) {
    return null;
  }

  const handleLogin = () => {
    window.open(loginUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="animate-in fade-in slide-in-from-top-2 relative w-full">
      <div className="flex w-fit items-center gap-1.5 rounded-t-md border border-b-0 border-amber-500/20 bg-amber-500/5 px-2.5 py-1.5">
        <div className="text-amber-600 dark:text-amber-500">
          <KeyRound size={14} />
        </div>
        <span className="text-xs font-medium text-amber-600 dark:text-amber-500">
          Login Required
        </span>
      </div>

      <div className="rounded-tr-lg rounded-b-lg border border-amber-500/20 bg-amber-500/5 p-3">
        <p className="text-foreground mb-3 text-sm">
          To continue, please login to <span className="font-medium">{connectionName}</span>
        </p>

        <div className="mb-2 flex items-center gap-2">
          <Button onClick={handleLogin} size="sm" className="gap-1.5">
            <LogIn size={14} />
            Login
          </Button>
          <Button onClick={onRetry} variant="outline" size="sm" className="gap-1.5">
            <RefreshCw size={14} />
            Retry
          </Button>
        </div>

        <button
          onClick={() => setShowDetails(!showDetails)}
          className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-xs transition-colors"
          type="button"
        >
          {showDetails ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          {showDetails ? 'Hide details' : 'Show details'}
        </button>

        {showDetails && (
          <pre className="animate-in fade-in bg-muted text-foreground mt-2 overflow-x-auto rounded-md p-2.5 font-mono text-xs break-words whitespace-pre-wrap">
            {error}
          </pre>
        )}
      </div>
    </div>
  );
};
