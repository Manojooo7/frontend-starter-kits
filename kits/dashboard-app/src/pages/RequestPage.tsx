import { useParams } from 'react-router-dom';
import { RequestDetails } from '@/features/requests';

export default function RequestPage() {
  const { requestId = '' } = useParams();
  return <RequestDetails id={requestId} />;
}
