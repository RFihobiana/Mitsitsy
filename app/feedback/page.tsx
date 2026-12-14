import type { Metadata } from "next";
import { FeedbackView } from "@/components/feedback-view";

export const metadata: Metadata = {
  title: "Avis et suggestions",
  robots: { index: false, follow: false },
};

export default function FeedbackPage() {
  return <FeedbackView />;
}
