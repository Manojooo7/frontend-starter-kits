// From databricks/app-templates, changed for this kit. License: ./LICENSE (Databricks use only).
import { useNavigate } from 'react-router-dom';
import { cn } from '@/shared/utils';
import { PlusIcon } from './icons';
import { SidebarToggle } from './sidebar-toggle';
import { Button } from './ui/button';

export function ChatHeader({ title, empty }: { title?: string; empty?: boolean }) {
  const navigate = useNavigate();

  return (
    <header
      className={cn('bg-background sticky top-0 flex h-[60px] shrink-0 items-center gap-2 px-4', {
        'border-border border-b md:pb-2': !empty,
      })}
    >
      {/* Toggle visible on mobile only — desktop toggle lives inside the sidebar */}
      <div className="md:hidden">
        <SidebarToggle forceOpenIcon />
      </div>

      {title && <h1 className="truncate text-[16px] leading-5 font-medium">{title}</h1>}

      {/* New Chat button — mobile only; desktop uses the sidebar rail */}
      <Button
        variant="default"
        className="ml-auto h-8 px-2 md:hidden"
        onClick={() => void navigate('/chat')}
      >
        <PlusIcon />
        <span>New Chat</span>
      </Button>
    </header>
  );
}
