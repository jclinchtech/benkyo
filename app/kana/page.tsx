import { KanaLabClient, type KanaLabItem } from "@/components/KanaLabClient";
import { getAllScriptItems } from "@/db/queries";
import { SCRIPT_SEED_ITEMS } from "@/db/seed/kana";
import { getActiveUserSession } from "@/lib/auth/session";
import { buildPageMetadata } from "@/lib/seo/site";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "Kana & Survival Kanji Lab - Stroke Order & Typing",
  description:
    "Practice Hiragana, Katakana, and everyday survival Kanji with guided stroke-order canvases, clear Japanese audio, and live English-to-Japanese typing.",
  path: "/kana",
});

export default async function KanaLabPage() {
  const session = await getActiveUserSession();
  const activeSession = session?.accountStatus === "active" ? session : null;
  let items: KanaLabItem[] = SCRIPT_SEED_ITEMS;

  if (process.env.DATABASE_URL) {
    try {
      const live = await getAllScriptItems();
      if (live.length > 0) items = live;
    } catch {
      // Fallback cleanly to typed seed array if DB temporarily unavailable
    }
  }

  // Filter before the client receives either live or fallback content.
  return (
    <KanaLabClient
      items={activeSession ? items : items.filter((item) => item.introducedDay <= 2)}
      isGuest={!activeSession}
    />
  );
}
