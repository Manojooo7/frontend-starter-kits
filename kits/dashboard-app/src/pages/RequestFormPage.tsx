import { useParams } from 'react-router-dom';
import { RequestEditor } from '@/features/requests';

/** Both /requests/new and /requests/:requestId/edit. */
export default function RequestFormPage() {
  const { requestId } = useParams();
  // The key starts a fresh form when the address changes to another request.
  return <RequestEditor key={requestId ?? 'new'} id={requestId} />;
}
