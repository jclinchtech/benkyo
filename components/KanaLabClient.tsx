"use client";

import { useState } from "react";
import Link from "next/link";
import { Lock, Volume2 } from "lucide-react";
import { GurenEmblem } from "@/components/GurenEmblem";
import { StrokeCanvas } from "@/components/StrokeCanvas";
import { playJapaneseAudio } from "@/lib/audio/play-japanese";
import { romajiToHiragana } from "@/lib/ime";

export interface KanaLabItem {
  id: string;
  scriptType: string;
  character: string;
  romaji: string;
  rowLabel: string;
  introducedDay: number;
  strokeCount: number;
  mnemonics: string;
}

interface KanaLabClientProps {
  items: KanaLabItem[];
  isGuest?: boolean;
}

export function KanaLabClient({ items, isGuest = false }: KanaLabClientProps) {
  const [scriptTab, setScriptTab] = useState<"hiragana" | "katakana" | "kanji">("hiragana");
  const [practiceInput, setPracticeInput] = useState("ohayou gozaimasu");
  const [selectedItem, setSelectedItem] = useState<KanaLabItem | null>(items[0] ?? null);

  const filtered = items.filter((item) => item.scriptType === scriptTab);
  const kanaOutput = romajiToHiragana(practiceInput);

  function speakChar(char: string) {
    void playJapaneseAudio(char, {
      rate: 0.85,
      dayNumber: selectedItem?.introducedDay ?? 1,
    });
  }

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
        <h1 className="text-2xl font-bold text-[var(--text)]">
          Parallel Kana & Survival Kanji Lab
        </h1>
        {isGuest && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--accent)]/35 bg-[var(--accent)]/10 px-4 py-3 text-xs">
            <div className="flex items-center gap-2 text-[var(--text)]">
              <Lock className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <span>
                <strong>Days 1-2 Guest Preview:</strong> Showing {items.length} starter characters.
                Create a free account to unlock the complete Hiragana, Katakana, and survival Kanji
                lab.
              </span>
            </div>
            <Link
              href="/auth?mode=signup"
              className="inline-flex min-h-[36px] items-center rounded-md bg-[var(--accent)] px-3 py-1.5 font-semibold text-white hover:opacity-95"
            >
              Sign up free
            </Link>
          </div>
        )}
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Hiragana (Days 1-14), Katakana (Days 15-24), and Core Survival Kanji (Days 25-60) synced
          from Neon PostgreSQL ({items.length} characters).
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="tablist"
              aria-label="Script type"
              className="inline-flex rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-1"
            >
              {(
                [
                  { id: "hiragana", label: "Hiragana" },
                  { id: "katakana", label: "Katakana" },
                  { id: "kanji", label: "Core Kanji" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={scriptTab === tab.id}
                  type="button"
                  onClick={() => {
                    setScriptTab(tab.id);
                    const first = items.find((i) => i.scriptType === tab.id);
                    setSelectedItem(first ?? null);
                  }}
                  className={`min-h-[36px] rounded px-3 text-xs font-semibold ${
                    scriptTab === tab.id
                      ? "bg-[var(--surface)] text-[var(--primary)]"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="text-xs text-[var(--text-muted)]">{filtered.length} characters</span>
          </div>

          <div className="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-6">
            {filtered.map((item) => {
              const active = selectedItem?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedItem(item);
                    speakChar(item.character);
                  }}
                  className={`flex min-h-[68px] flex-col items-center justify-center rounded-md border p-2 transition-colors ${
                    active
                      ? "border-[var(--primary)] bg-[var(--primary)]/5"
                      : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--primary)]"
                  }`}
                >
                  <span className="font-jp text-xl font-bold text-[var(--text)]">
                    {item.character}
                  </span>
                  <span className="mt-0.5 font-mono text-[11px] text-[var(--primary)]">
                    {item.romaji}
                  </span>
                </button>
              );
            })}
          </div>
          {filtered.length === 0 && (
            <p className="mt-4 text-sm text-[var(--text-muted)]">No characters are available in this section yet.</p>
          )}
        </section>

        <div className="space-y-6 lg:col-span-5">
          {selectedItem && (
            <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
                    Day {selectedItem.introducedDay} - {selectedItem.rowLabel}
                  </span>
                  <p className="mt-1 font-jp text-4xl font-bold text-[var(--text)]">
                    {selectedItem.character}
                  </p>
                  <p className="mt-1 font-mono text-sm text-[var(--primary)]">
                    {selectedItem.romaji} ({selectedItem.strokeCount} strokes)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => speakChar(selectedItem.character)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[var(--primary)] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  <span>Pronounce</span>
                </button>
              </div>
              <div className="mt-3 flex items-start gap-2.5 rounded-md bg-[var(--surface-muted)] p-3 text-xs text-[var(--text)]">
                <GurenEmblem size="xs" state="idle" className="mt-0.5" />
                <div>
                  <span className="block font-semibold text-[var(--primary)]">Guren Memory Hook</span>
                  <span>{selectedItem.mnemonics}</span>
                </div>
              </div>
              <div className="mt-4">
                <StrokeCanvas
                  character={selectedItem.character}
                  romaji={selectedItem.romaji}
                  strokeCount={selectedItem.strokeCount}
                />
              </div>
            </section>
          )}

          <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="text-base font-bold text-[var(--text)]">
              Japanese Typing Practice
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Type English letters (romaji) like <code className="font-mono">kippu</code>,{" "}
              <code className="font-mono">hon</code>, or{" "}
              <code className="font-mono">konnichiwa</code> to see them convert automatically into
              Japanese characters (Hiragana).
            </p>
            <label
              htmlFor="kana-sandbox"
              className="mt-4 block text-xs font-semibold text-[var(--text)]"
            >
              Type English Sounds (Romaji)
            </label>
            <input
              id="kana-sandbox"
              type="text"
              value={practiceInput}
              onChange={(e) => setPracticeInput(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
            <div className="mt-3 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-3">
              <span className="block text-xs font-semibold text-[var(--text-muted)]">
                Japanese Characters (Hiragana)
              </span>
              <p className="mt-1 font-jp text-2xl font-bold text-[var(--text)]">{kanaOutput}</p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
