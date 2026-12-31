import { Navigate } from 'react-router-dom';

/** The app opens on the chat. Replace this with a real home page if you need one. */
export default function HomePage() {
  return <Navigate to="/chat" replace />;
}
