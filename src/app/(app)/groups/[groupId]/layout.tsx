'use client';

import { GroupSubLayout } from '@/components/features/group-context';

export default function GroupLayout({ children }: { children: React.ReactNode }) {
  return <GroupSubLayout>{children}</GroupSubLayout>;
}
