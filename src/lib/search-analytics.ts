
import "server-only";
import { adminClient } from "@/lib/supabase/admin";

type SearchEvent = {
  searchId: string;
  query: string;
  resultCount: number;
  usedFuzzy: boolean;
  latencyMs: number;
};

export async function recordSearch(event: SearchEvent) {
  const supabase = adminClient();

  const { error } = await supabase
    .from("search_events")
    .upsert(
      {
        search_id: event.searchId,
        query: event.query,
        result_count: event.resultCount,
        used_fuzzy: event.usedFuzzy,
        latency_ms: event.latencyMs,
      },
      {
        onConflict: "search_id",
        ignoreDuplicates: true,
      }
    );

  if (error) {
    console.error("Failed to record search analytics:", error);
  }
}
