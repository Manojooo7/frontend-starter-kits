// From databricks/app-templates, changed for this kit. License: ./LICENSE (Databricks use only).
import { isToday, isYesterday, subMonths, subWeeks } from 'date-fns';
import { useState } from 'react';
import { useMatch, useNavigate } from 'react-router-dom';
import { useChats, useDeleteChat } from '../hooks';
import type { ChatSummary } from '../types';
import { ChatItem } from './sidebar-history-item';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './ui/alert-dialog';
import { Button } from './ui/button';
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupContentHeader,
  SidebarMenu,
  useSidebar,
} from './ui/sidebar';

/** Newest first, under headings. Empty headings are left out. */
export function groupChatsByDate(chats: ChatSummary[], now = new Date()) {
  const oneWeekAgo = subWeeks(now, 1);
  const oneMonthAgo = subMonths(now, 1);
  const labelOf = ({ updatedAt }: ChatSummary) => {
    const date = new Date(updatedAt);
    if (isToday(date)) return 'Today';
    if (isYesterday(date)) return 'Yesterday';
    if (date > oneWeekAgo) return 'Last 7 days';
    return date > oneMonthAgo ? 'Last 30 days' : 'Older than last month';
  };

  const groups = new Map<string, ChatSummary[]>();
  for (const chat of chats.toSorted((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))) {
    const label = labelOf(chat);
    groups.set(label, [...(groups.get(label) ?? []), chat]);
  }
  return [...groups];
}

const HistoryNote = ({ children }: { children: React.ReactNode }) => (
  <SidebarGroup>
    <SidebarGroupContent>
      <div className="text-muted-foreground flex w-full flex-col items-center justify-center gap-2 px-2 text-sm">
        {children}
      </div>
    </SidebarGroupContent>
  </SidebarGroup>
);

const HistorySkeleton = () => (
  <SidebarGroup>
    <SidebarGroupContentHeader>Today</SidebarGroupContentHeader>
    <SidebarGroupContent>
      <div className="flex flex-col">
        {[44, 32, 28, 64, 52].map((item) => (
          <div key={item} className="flex h-8 items-center gap-2 rounded-md px-2">
            <div
              className="bg-sidebar-accent-foreground/10 h-4 max-w-(--skeleton-width) flex-1 rounded-md"
              style={{ '--skeleton-width': `${item}%` } as React.CSSProperties}
            />
          </div>
        ))}
      </div>
    </SidebarGroupContent>
  </SidebarGroup>
);

export function SidebarHistory() {
  const { setOpenMobile } = useSidebar();
  const { data: chats, isPending, isError, refetch } = useChats();
  const { mutate: deleteChat } = useDeleteChat();
  const id = useMatch('/chat/:chatId')?.params.chatId;
  const navigate = useNavigate();
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const handleDelete = () => {
    if (!deleteId) return;
    deleteChat(deleteId, {
      onSuccess: () => {
        if (deleteId === id) void navigate('/chat');
      },
    });
  };

  if (isPending) return <HistorySkeleton />;
  if (isError) {
    return (
      <HistoryNote>
        Your chats couldn&apos;t be loaded.
        <Button size="sm" onClick={() => void refetch()}>
          Try again
        </Button>
      </HistoryNote>
    );
  }
  if (chats.length === 0) {
    return <HistoryNote>Your conversations will appear here once you start chatting!</HistoryNote>;
  }

  return (
    <>
      <SidebarGroup>
        <SidebarGroupContent>
          <div className="flex flex-col gap-6">
            {groupChatsByDate(chats).map(([label, group]) => (
              <div key={label}>
                <SidebarGroupContentHeader>{label}</SidebarGroupContentHeader>
                <SidebarMenu className="gap-0">
                  {group.map((chat) => (
                    <ChatItem
                      key={chat.id}
                      chat={chat}
                      isActive={chat.id === id}
                      onDelete={setDeleteId}
                      setOpenMobile={setOpenMobile}
                    />
                  ))}
                </SidebarMenu>
              </div>
            ))}
          </div>
          <div className="text-muted-foreground mt-8 flex w-full flex-row items-center justify-center gap-2 px-2 text-sm">
            You have reached the end of your chat history.
          </div>
        </SidebarGroupContent>
      </SidebarGroup>

      <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete your chat and remove it
              from our servers.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Continue</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
