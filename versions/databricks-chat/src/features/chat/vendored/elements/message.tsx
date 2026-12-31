// From databricks/app-templates, changed for this kit. License: ../LICENSE (Databricks use only).
import { cn } from '@/shared/utils';
import type { HTMLAttributes } from 'react';

type MessageContentProps = HTMLAttributes<HTMLDivElement>;

export const MessageContent = ({ children, className, ...props }: MessageContentProps) => (
  <div
    className={cn(
      'text-foreground flex flex-col gap-2 overflow-hidden rounded-lg px-4 py-3 text-sm',
      'group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground',
      'group-[.is-assistant]:bg-secondary group-[.is-assistant]:text-foreground',
      'is-user:dark',
      className,
    )}
    {...props}
  >
    {children}
  </div>
);
