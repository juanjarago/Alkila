import { createHash } from "node:crypto";
import { supabaseRequest } from "../booking/store";
import type { ProcessedAirbnbMail } from "./parse";

export async function saveAirbnbNotice(result: ProcessedAirbnbMail) {
  const { messageId, kind, status, receivedAt, ...details } = result;
  const rows = await supabaseRequest<Array<{ message_key: string }>>(
    "airbnb_mail_events?on_conflict=message_key&select=message_key", {
      method: "POST", headers: { Prefer: "return=representation,resolution=ignore-duplicates" },
      body: JSON.stringify({
        message_key: createHash("sha256").update(messageId).digest("hex"),
        event_kind: kind, status, received_at: receivedAt, details,
      }),
    });
  return rows.length ? status : "duplicate";
}
