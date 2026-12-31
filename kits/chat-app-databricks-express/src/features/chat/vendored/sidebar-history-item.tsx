// From databricks/app-templates, changed for this kit. License: ./LICENSE (Databricks use only).
import { memo } from 'react';
import { Link } from 'react-router-dom';
import { SHARING } from '../config';
import { useShareChat } from '../sharing';
import type { ChatSummary } from '../types';
import { CheckIcon, OverflowIcon, ShareIcon, TrashIcon } from './icons';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import { SidebarMenuAction, SidebarMenuButton, SidebarMenuItem } from './ui/sidebar';

interface ChatItemProps {
  chat: ChatSummary;
  isActive: boolean;
  onDelete: (chatId: string) => void;
  setOpenMobile: (open: boolean) => void;
}

function ShareMenu({ chat }: { chat: ChatSummary }) {
  const { mutate: share } = useShareChat();
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger className="cursor-pointer">
        <ShareIcon />
        <span>Share</span>
      </DropdownMenuSubTrigger>
      <DropdownMenuPortal>
        <DropdownMenuSubContent>
          {[false, true].map((shared) => (
            <DropdownMenuItem
              key={String(shared)}
              className="cursor-pointer"
              aria-current={Boolean(chat.shared) === shared}
              onSelect={() => share({ id: chat.id, shared })}
            >
              {Boolean(chat.shared) === shared ? <CheckIcon /> : <div className="size-4" />}
              <span>{shared ? 'Anyone with the link' : 'Private'}</span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuSubContent>
      </DropdownMenuPortal>
    </DropdownMenuSub>
  );
}

export const ChatItem = memo(function ChatItem({
  chat,
  isActive,
  onDelete,
  setOpenMobile,
}: ChatItemProps) {
  return (
    <SidebarMenuItem data-testid="chat-history-item" className="mb-1">
      <SidebarMenuButton asChild isActive={isActive}>
        <Link to={`/chat/${chat.id}`} onClick={() => setOpenMobile(false)}>
          <span>{chat.title}</span>
        </Link>
      </SidebarMenuButton>

      <DropdownMenu modal={true}>
        <DropdownMenuTrigger asChild>
          <SidebarMenuAction
            data-testid="chat-options"
            className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground mr-0.5"
            showOnHover={!isActive}
          >
            <OverflowIcon />
            <span className="sr-only">More options for {chat.title}</span>
          </SidebarMenuAction>
        </DropdownMenuTrigger>

        <DropdownMenuContent side="bottom" align="end">
          {SHARING && <ShareMenu chat={chat} />}
          <DropdownMenuItem
            className="text-destructive focus:bg-destructive/15 focus:text-destructive cursor-pointer dark:text-red-500"
            onSelect={() => onDelete(chat.id)}
          >
            <TrashIcon />
            <span>Delete</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  );
});
