import type { SharePayloadInput } from "@/components/ShareProgressModal";

export interface GeneratedShareCardImage {
  dataUrl: string;
  blob: Blob;
  file: File;
  fileName: string;
}

const CARD_SIZE = 1080;

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function loadBrandMark(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => resolve(null), 1500);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = "/images/benkyo-sun-mark.png";
  });
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Canvas export returned null blob"));
        }
      },
      "image/png",
      0.95
    );
  });
}

/**
 * Render a 1080x1080 Washi & Sumi PNG share card for study progress or a review phrase.
 */
export async function renderShareCardPng(
  target: SharePayloadInput
): Promise<GeneratedShareCardImage> {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_SIZE;
  canvas.height = CARD_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("2D canvas context unavailable");
  }

  // Background Washi paper tone + subtle perimeter framing
  ctx.fillStyle = "#FAF8F4";
  ctx.fillRect(0, 0, CARD_SIZE, CARD_SIZE);

  ctx.strokeStyle = "#E6DED3";
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 44, 44, CARD_SIZE - 88, CARD_SIZE - 88, 36);
  ctx.stroke();

  // Inner card panel
  ctx.fillStyle = "#FFFFFF";
  drawRoundedRect(ctx, 64, 64, CARD_SIZE - 128, CARD_SIZE - 128, 28);
  ctx.fill();
  ctx.strokeStyle = "#D8D0C5";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Deep Sumi header strip inside card
  ctx.save();
  drawRoundedRect(ctx, 64, 64, CARD_SIZE - 128, 178, 28);
  ctx.clip();
  ctx.fillStyle = "#141E25";
  ctx.fillRect(64, 64, CARD_SIZE - 128, 198);
  ctx.restore();

  // Sun Mark logo or clean vermilion crest fallback
  const logoImg = await loadBrandMark();
  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(154, 153, 46, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(logoImg, 108, 107, 92, 92);
    ctx.restore();
  } else {
    ctx.fillStyle = "#C94A38";
    ctx.beginPath();
    ctx.arc(154, 153, 44, 0, Math.PI * 2);
    ctx.fill();
  }

  // Header brand copy
  ctx.fillStyle = "#FAF8F4";
  ctx.font = "700 42px Georgia, serif";
  ctx.textBaseline = "middle";
  ctx.fillText("BENKYO Shimatsu", 224, 134);

  ctx.fillStyle = "#D6CBBF";
  ctx.font = "500 24px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    target.kind === "progress" ? "60-Day Beginner Japanese Path" : "Smart Memory Review Card",
    224,
    182
  );

  // Content Body
  ctx.textAlign = "left";
  if (target.kind === "progress") {
    // Badge pill
    ctx.fillStyle = "#EEF2F7";
    drawRoundedRect(ctx, 118, 298, 250, 46, 23);
    ctx.fill();
    ctx.fillStyle = "#1E3A5F";
    ctx.font = "700 20px system-ui, -apple-system, sans-serif";
    ctx.textBaseline = "middle";
    ctx.fillText("STUDY MILESTONE", 148, 322);

    // Big day counter
    ctx.fillStyle = "#141E25";
    ctx.font = "700 78px Georgia, serif";
    ctx.fillText(`${target.completedCount} / 60 Days`, 118, 434);

    ctx.fillStyle = "#C94A38";
    ctx.font = "700 32px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      target.completedCount > 0 ? "Completed on my Japanese journey" : `Currently on Day ${target.currentDay}`,
      118,
      504
    );

    // Progress Bar
    const barX = 118;
    const barY = 574;
    const barW = CARD_SIZE - 236;
    const barH = 26;
    ctx.fillStyle = "#EDE6DC";
    drawRoundedRect(ctx, barX, barY, barW, barH, 13);
    ctx.fill();

    const pct = Math.max(0.05, Math.min(1, target.completedCount / 60));
    ctx.fillStyle = "#C94A38";
    drawRoundedRect(ctx, barX, barY, Math.round(barW * pct), barH, 13);
    ctx.fill();

    // Up next title lines
    ctx.fillStyle = "#1E3A5F";
    ctx.font = "700 28px system-ui, -apple-system, sans-serif";
    const topicLabel = target.lessonTitle
      ? `Up next: Day ${target.currentDay} - ${target.lessonTitle}`
      : `Current lesson: Day ${target.currentDay}`;
    const wrapped = wrapLines(ctx, topicLabel, CARD_SIZE - 236, 2);
    wrapped.forEach((line, idx) => {
      ctx.fillText(line, 118, 658 + idx * 44);
    });

    if (typeof target.reviewCardCount === "number" && target.reviewCardCount > 0) {
      ctx.fillStyle = "#525C65";
      ctx.font = "600 25px system-ui, -apple-system, sans-serif";
      ctx.fillText(`${target.reviewCardCount} Smart Memory cards practiced`, 118, 766);
    }
  } else {
    // Review Card Layout
    ctx.textAlign = "center";
    ctx.fillStyle = "#EEF2F7";
    drawRoundedRect(ctx, CARD_SIZE / 2 - 150, 296, 300, 46, 23);
    ctx.fill();
    ctx.fillStyle = "#1E3A5F";
    ctx.font = "700 20px system-ui, -apple-system, sans-serif";
    ctx.textBaseline = "middle";
    ctx.fillText("JAPANESE PHRASE", CARD_SIZE / 2, 320);

    // Japanese prompt scaled cleanly for length
    const jpText = target.frontJapanese;
    const jpSize = jpText.length > 14 ? 54 : jpText.length > 8 ? 72 : 94;
    ctx.fillStyle = "#141E25";
    ctx.font = `700 ${jpSize}px "Hiragino Sans", "Yu Gothic", system-ui, sans-serif`;
    const jpLines = wrapLines(ctx, jpText, CARD_SIZE - 200, 2);
    jpLines.forEach((line, idx) => {
      ctx.fillText(line, CARD_SIZE / 2, 456 + idx * (jpSize + 18));
    });

    const metaY = jpLines.length > 1 ? 610 : 566;
    if (target.frontKana && target.frontKana !== jpText) {
      ctx.fillStyle = "#525C65";
      ctx.font = "500 32px system-ui, sans-serif";
      ctx.fillText(target.frontKana, CARD_SIZE / 2, metaY);
    }

    if (target.frontRomaji) {
      ctx.fillStyle = "#1E3A5F";
      ctx.font = "600 28px ui-monospace, monospace";
      ctx.fillText(target.frontRomaji, CARD_SIZE / 2, metaY + 46);
    }

    // Divider line
    ctx.strokeStyle = "#E6DED3";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(220, 694);
    ctx.lineTo(CARD_SIZE - 220, 694);
    ctx.stroke();

    // Meaning
    ctx.fillStyle = "#C94A38";
    ctx.font = "700 36px Georgia, serif";
    const engLines = wrapLines(ctx, target.backEnglish, CARD_SIZE - 210, 2);
    engLines.forEach((line, idx) => {
      ctx.fillText(line, CARD_SIZE / 2, 750 + idx * 46);
    });
    ctx.textAlign = "left";
  }

  // Footer Bar
  ctx.fillStyle = "#F5EFE6";
  drawRoundedRect(ctx, 108, 846, CARD_SIZE - 216, 104, 22);
  ctx.fill();

  ctx.fillStyle = "#141E25";
  ctx.font = "700 24px system-ui, -apple-system, sans-serif";
  ctx.textBaseline = "middle";
  ctx.fillText("Try Days 1 & 2 free with audio & Guren AI", 142, 898);

  ctx.fillStyle = "#C94A38";
  drawRoundedRect(ctx, CARD_SIZE - 434, 872, 290, 52, 26);
  ctx.fill();

  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.font = "700 21px system-ui, -apple-system, sans-serif";
  ctx.fillText("benkyo.jclinchtech.com", CARD_SIZE - 289, 899);
  ctx.textAlign = "left";

  const blob = await canvasToBlob(canvas);
  const dataUrl = canvas.toDataURL("image/png");
  const fileName =
    target.kind === "progress"
      ? `benkyo-progress-day-${target.currentDay}.png`
      : "benkyo-japanese-card.png";
  const file = new File([blob], fileName, { type: "image/png" });

  return { dataUrl, blob, file, fileName };
}

export function triggerImageDownload(dataUrl: string, fileName: string) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
