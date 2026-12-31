import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { NewChat, SavedChat } from '@/features/chat';

export default function ChatPage() {
  const { chatId } = useParams();
  const { key } = useLocation();
  const navigate = useNavigate();

  // The keys give each chat its own scroll position and draft, and make "New chat" start clean.
  if (chatId) return <SavedChat key={chatId} id={chatId} />;
  return <NewChat key={key} onStarted={(id) => void navigate(`/chat/${id}`)} />;
}
