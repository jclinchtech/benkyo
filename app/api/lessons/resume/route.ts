import { NextResponse } from "next/server";
import { resolveUserResumeLesson } from "@/db/queries";
import { getActiveUserSession } from "@/lib/auth/session";
import { getDayPreview } from "@/lib/curriculum/sample-lessons";

/**
 * Resolve the exact lesson day where a returning user left off.
 */
export async function GET(): Promise<NextResponse> {
  const session = await getActiveUserSession();
  if (!session || session.accountStatus !== "active") {
    const day1 = getDayPreview(1);
    return NextResponse.json({
      dayNumber: 1,
      title: day1?.title ?? "Greetings and First Encounters",
      path: "/learn/1",
      completedCount: 0,
    });
  }

  const resume = await resolveUserResumeLesson(session.userId, session.placementDay ?? 1);
  return NextResponse.json({
    dayNumber: resume.dayNumber,
    title: resume.title,
    path: `/learn/${resume.dayNumber}`,
    completedCount: resume.completedCount,
  });
}
