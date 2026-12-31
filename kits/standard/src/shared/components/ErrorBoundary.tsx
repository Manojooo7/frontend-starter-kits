import { Component, type ErrorInfo, type ReactNode } from 'react';
import { logger } from '@/shared/security/logger';
import { Button } from '@/shared/ui/button';

/**
 * Catches render errors so one broken card or page shows a message instead of
 * blanking the whole app. Pass a changing `resetKey` (e.g. the pathname) to
 * clear the error when the user navigates away.
 */
interface Props {
  children?: ReactNode;
  resetKey?: unknown;
  /** Shown instead of the full-page message, for something small like one card. */
  fallback?: ReactNode;
}

interface State {
  error: unknown;
  resetKey: unknown;
}

export class ErrorBoundary extends Component<Props, State> {
  override state: State = { error: null, resetKey: this.props.resetKey };

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { error };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return props.resetKey === state.resetKey ? null : { error: null, resetKey: props.resetKey };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo) {
    logger.error('Render crashed', { error, componentStack: info?.componentStack });
  }

  override render() {
    if (!this.state.error) return this.props.children;
    if (this.props.fallback !== undefined) return this.props.fallback;

    return (
      <div
        role="alert"
        className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-6 text-center"
      >
        <h2 className="text-xl font-medium">Something went wrong</h2>
        <p className="text-muted-foreground text-sm">
          This page couldn&apos;t be displayed. Please reload and try again.
        </p>
        <Button className="mt-2" onClick={() => window.location.reload()}>
          Reload
        </Button>
      </div>
    );
  }
}
