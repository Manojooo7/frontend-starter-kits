// From databricks/app-templates, changed for this kit. License: ./LICENSE (Databricks use only).
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { env } from '@/shared/config/env';
import { cn } from '@/shared/utils';
import { Action } from './elements/actions';
import { NewChatIcon, SidebarCollapseIcon, SidebarExpandIcon } from './icons';
import { SidebarHistory } from './sidebar-history';
import { SidebarUserNav } from './sidebar-user-nav';
import { Badge } from './ui/badge';
import { DbIcon } from './ui/db-icon';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from './ui/sidebar';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';

export interface SidebarLink {
  to: string;
  label: string;
}

export function AppSidebar({ appName, links }: { appName: string; links: SidebarLink[] }) {
  const navigate = useNavigate();
  const { setOpenMobile, open, openMobile, isMobile, toggleSidebar } = useSidebar();
  const effectiveOpen = open || (isMobile && openMobile);

  return (
    <Sidebar collapsible="icon" className="group-data-[side=left]:border-r-0">
      {/* ── Header: app title + collapse toggle ────────────────────────── */}
      <SidebarHeader
        className={cn(
          'h-[44px] flex-row items-center gap-2 px-2 py-0',
          effectiveOpen ? 'justify-between' : 'justify-center',
        )}
      >
        {effectiveOpen && (
          <Link
            to="/"
            onClick={() => setOpenMobile(false)}
            className="flex items-center gap-2 overflow-hidden px-1"
          >
            <span className="text-foreground text-base font-semibold">{appName}</span>
            {env.useMocks && <Badge variant="outline">Mock data</Badge>}
          </Link>
        )}

        <Action
          onClick={toggleSidebar}
          tooltip={effectiveOpen ? 'Collapse sidebar' : 'Expand sidebar'}
        >
          <DbIcon
            icon={effectiveOpen ? SidebarCollapseIcon : SidebarExpandIcon}
            size={16}
            color="muted"
          />
        </Action>
      </SidebarHeader>

      {/* ── Nav: New Chat item ───────────────────────────────────────────── */}
      <div className="px-2 pt-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <Tooltip>
              <TooltipTrigger asChild>
                <SidebarMenuButton
                  type="button"
                  className="h-8 cursor-pointer p-1 md:p-2"
                  onClick={() => {
                    setOpenMobile(false);
                    void navigate('/chat');
                  }}
                >
                  <DbIcon icon={NewChatIcon} size={16} color="default" />
                  <span className="group-data-[collapsible=icon]:hidden">New chat</span>
                </SidebarMenuButton>
              </TooltipTrigger>
              <TooltipContent side="right" style={{ display: open ? 'none' : 'block' }}>
                New chat
              </TooltipContent>
            </Tooltip>
          </SidebarMenuItem>
        </SidebarMenu>
        {effectiveOpen && links.length > 0 && (
          <nav aria-label="Main">
            <SidebarMenu>
              {links.map(({ to, label }) => (
                <SidebarMenuItem key={to}>
                  <SidebarMenuButton asChild className="aria-[current=page]:bg-sidebar-accent">
                    <NavLink to={to} onClick={() => setOpenMobile(false)}>
                      {label}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </nav>
        )}
      </div>

      {/* ── Chat history ────────────────────────────────────────────────── */}
      <SidebarContent>{effectiveOpen && <SidebarHistory />}</SidebarContent>

      {/* ── User nav ────────────────────────────────────────────────────── */}
      <SidebarFooter>
        <SidebarUserNav />
      </SidebarFooter>
    </Sidebar>
  );
}
