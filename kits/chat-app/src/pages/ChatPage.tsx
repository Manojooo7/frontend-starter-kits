import { useNavigate, useParams } from 'react-router-dom';
import { ChatHistory, NewChat, SavedChat } from '@/features/chat';

export default function ChatPage() {
  const { chatId } = useParams();
  const navigate = useNavigate();
  const openChat = (id?: string) => void navigate(id ? `/chat/${id}` : '/chat');

  return (
    <div className="flex h-full flex-col md:flex-row">
      <ChatHistory activeId={chatId} onOpen={openChat} />
      <div className="min-h-0 min-w-0 flex-1">
        {/* The key gives each chat its own scroll position and draft. */}
        {chatId ? <SavedChat key={chatId} id={chatId} /> : <NewChat onStarted={openChat} />}
      </div>
    </div>
  );
}
