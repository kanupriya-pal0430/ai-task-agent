import { Agent } from '@/components/agent';
import { isDemo } from '@/lib/model';

export const dynamic = 'force-dynamic';

export default function Page() {
  return <Agent isDemo={isDemo} />;
}
