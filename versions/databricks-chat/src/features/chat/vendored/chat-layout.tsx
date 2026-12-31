// From databricks/app-templates, changed for this kit. License: ./LICENSE (Databricks use only).
import type { ReactNode } from 'react';
import * as storage from '@/shared/security/storage';
import { AppSidebar, type SidebarLink } from './app-sidebar';
import { SidebarInset, SidebarProvider } from './ui/sidebar';

interface ChatLayoutProps {
  appName: string;
  /** Links to the app's other pages, shown under "New chat". */
  links: SidebarLink[];
  children: ReactNode;
}

/** The sidebar and the framed area next to it, around every page. */
export function ChatLayout({ appName, links, children }: ChatLayoutProps) {
  return (
    <SidebarProvider defaultOpen={!storage.get<boolean>('sidebarCollapsed', true)}>
      <AppSidebar appName={appName} links={links} />
      <SidebarInset className="bg-secondary h-svh overflow-hidden">
        <div className="bg-background flex flex-1 flex-col overflow-hidden md:my-2 md:mr-2 md:rounded-xl">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
