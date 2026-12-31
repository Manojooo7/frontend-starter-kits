// From databricks/app-templates, changed for this kit. License: ./LICENSE (Databricks use only).
import { ChevronUp } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useAuth } from '@/shared/auth';
import { cn } from '@/shared/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from './ui/sidebar';

// A gradient can't be a border colour, so three backgrounds are stacked: the
// tint on top, the page colour under it, and the full gradient showing only
// where the transparent border is.
const gradient = (alpha: string) =>
  `linear-gradient(135deg, #4299e0${alpha}, #ca42e0${alpha}, #ff5f46${alpha})`;
const AVATAR_STYLE = {
  border: '1px solid transparent',
  background: [
    `${gradient('14')} padding-box`,
    'linear-gradient(var(--background), var(--background)) padding-box',
    `${gradient('')} border-box`,
  ].join(', '),
};

export function SidebarUserNav() {
  const { user, signOut } = useAuth();
  const { setTheme, resolvedTheme } = useTheme();
  const { open, isMobile } = useSidebar();
  const expanded = open || isMobile;
  const displayName = user?.name || user?.email || 'User';

  return (
    <SidebarMenu>
      <SidebarMenuItem
        className={cn('flex flex-col items-center justify-center', expanded ? 'h-10' : 'h-8')}
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              data-testid="user-nav-button"
              aria-label={`Account: ${displayName}`}
              className="bg-sidebar data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground flex-1 cursor-pointer"
            >
              <div
                style={AVATAR_STYLE}
                className={cn(
                  'flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                  { '-ml-1': !expanded },
                )}
              >
                {displayName.charAt(0)}
              </div>
              {expanded && (
                <>
                  <span data-testid="user-email" className="truncate">
                    {displayName}
                  </span>
                  <ChevronUp className="ml-auto" />
                </>
              )}
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            data-testid="user-nav-menu"
            side="top"
            className="w-(--radix-popper-anchor-width) min-w-40"
          >
            <DropdownMenuItem
              className="cursor-pointer"
              onSelect={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
            >
              {`Toggle ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
            </DropdownMenuItem>
            {signOut && (
              <DropdownMenuItem className="cursor-pointer" onSelect={() => void signOut()}>
                Sign out
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
