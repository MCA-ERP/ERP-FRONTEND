"use client";

import { SupportTickets } from "@/components/admin/support-tickets";

export default function SchoolSupportPage() {
  return <SupportTickets base="/school/support" ratePath="/school/feedback" urgency="Leave on the default unless it is stopping your school from working." />;
}
