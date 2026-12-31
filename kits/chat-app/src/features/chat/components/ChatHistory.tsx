import { HistoryIcon, SquarePenIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/ui/alert-dialog';
import { Button } from '@/shared/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/shared/ui/sheet';
import { Spinner } from '@/shared/ui/spinner';
import { cn } from '@/shared/utils';
import { groupByAge } from '../groupByAge';
import { useChats, useDeleteChat } from '../hooks';
import type { ChatSummary } from '../types';

interface HistoryProps {
  activeId?: string;
  /** Opens a chat, or a new one when there is no id. */
  onOpen: (id?: string) => void;
}

function ChatList({
  activeId,
  onOpen,
  onDelete,
}: HistoryProps & { onDelete: (chat: ChatSummary) => void }) {
  const { data: chats, isPending, isError, refetch } = useChats();

  if (isPending) return <Spinner className="mx-auto mt-6" />;
  if (isError) {
    return (
      <div className="text-muted-foreground space-y-2 p-2 text-sm">
        <p>Your chats couldn&apos;t be loaded.</p>
        <Button variant="outline" size="sm" onClick={() => void refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  if (chats.length === 0) {
    return <p className="text-muted-foreground p-2 text-sm">Your chats will appear here.</p>;
  }

  return groupByAge(chats).map((group) => (
    <section key={group.label} className="mb-4">
      <h3 className="text-muted-foreground px-2 pb-1 text-xs font-medium">{group.label}</h3>
      <ul>
        {group.chats.map((chat) => (
          <li key={chat.id} className="group/chat relative">
            <button
              type="button"
              onClick={() => onOpen(chat.id)}
              aria-current={chat.id === activeId ? 'page' : undefined}
              className={cn(
                'hover:bg-sidebar-accent focus-visible:ring-ring/50 w-full truncate rounded-md py-1.5 pr-9 pl-2 text-left text-sm outline-none focus-visible:ring-3',
                chat.id === activeId && 'bg-sidebar-accent font-medium',
              )}
            >
              {chat.title}
            </button>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={`Delete ${chat.title}`}
              onClick={() => onDelete(chat)}
              // Touch screens have no hover, so there it is always visible.
              className="absolute top-1 right-1 focus-visible:opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover/chat:opacity-100 pointer-fine:focus-visible:opacity-100"
            >
              <Trash2Icon />
            </Button>
          </li>
        ))}
      </ul>
    </section>
  ));
}

function NewChatButton({
  onOpen,
  className,
}: Pick<HistoryProps, 'onOpen'> & { className?: string }) {
  return (
    <Button variant="outline" className={className} onClick={() => onOpen()}>
      <SquarePenIcon /> New chat
    </Button>
  );
}

/** A side panel on wide screens; a bar with a drawer on phones. */
export function ChatHistory({ activeId, onOpen }: HistoryProps) {
  const deleteChat = useDeleteChat();
  const [toDelete, setToDelete] = useState<ChatSummary | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const openFromDrawer = (id?: string) => {
    setDrawerOpen(false);
    onOpen(id);
  };
  const confirmDelete = () => {
    if (!toDelete) return;
    const { id } = toDelete;
    deleteChat.mutate(id, { onSuccess: () => id === activeId && onOpen() });
  };

  return (
    <>
      <aside
        aria-label="Chat history"
        className="bg-sidebar hidden w-64 shrink-0 flex-col gap-4 border-r p-3 md:flex"
      >
        <NewChatButton onOpen={onOpen} />
        <div className="min-h-0 flex-1 overflow-y-auto">
          <ChatList activeId={activeId} onOpen={onOpen} onDelete={setToDelete} />
        </div>
      </aside>

      <div className="flex items-center justify-between border-b px-4 py-2 md:hidden">
        <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost">
              <HistoryIcon /> Chats
            </Button>
          </SheetTrigger>
          <SheetContent side="left">
            <SheetHeader>
              <SheetTitle>Chats</SheetTitle>
              <SheetDescription className="sr-only">
                Open or delete an earlier chat.
              </SheetDescription>
            </SheetHeader>
            <div className="min-h-0 flex-1 overflow-y-auto px-3">
              <ChatList activeId={activeId} onOpen={openFromDrawer} onDelete={setToDelete} />
            </div>
          </SheetContent>
        </Sheet>
        <NewChatButton onOpen={onOpen} />
      </div>

      <AlertDialog open={!!toDelete} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this chat?</AlertDialogTitle>
            <AlertDialogDescription>
              “{toDelete?.title}” will be deleted for good.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmDelete}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
