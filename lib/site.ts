const fromVercel = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : undefined;

const rawUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? fromVercel ?? "http://localhost:3000";

const envText = (raw: string | undefined, name: string) =>
  (raw ?? "").replace(new RegExp(`^${name}=`), "").trim();

const authorUrl = envText(
  process.env.NEXT_PUBLIC_AUTHOR_URL,
  "NEXT_PUBLIC_AUTHOR_URL",
);
const authorName = envText(
  process.env.NEXT_PUBLIC_AUTHOR_NAME,
  "NEXT_PUBLIC_AUTHOR_NAME",
);

export const siteConfig = {
  url: rawUrl.replace(/\/+$/, ""),
  name: process.env.NEXT_PUBLIC_SITE_NAME ?? "Mitsitsy",
  googleVerification: process.env.GOOGLE_SITE_VERIFICATION || undefined,
  tutorialVideoUrl:
    /^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]+(\?.*)?$/.test(
      process.env.NEXT_PUBLIC_TUTORIAL_VIDEO_URL?.trim() ?? "",
    )
      ? process.env.NEXT_PUBLIC_TUTORIAL_VIDEO_URL!.trim()
      : undefined,
  author: {
    name: authorName || "Fihobiana",
    url: /^https:\/\/\S+$/.test(authorUrl)
      ? authorUrl
      : "https://github.com/RFihobiana",
  },
};
