"use client";

import { SupportTickets } from "@/components/admin/support-tickets";

export default function ContactSupportPage() {
  return <SupportTickets base="/school/support" ratePath="/school/feedback" startNew urgency="Leave on the default unless it is stopping your school from working." />;
}
