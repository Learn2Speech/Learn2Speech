// Video practice: upload a video for speech AND body language feedback (components/video). Same screen as
// /upload; recording with the camera is the Camera switch on /record.
import type { Metadata } from "next";
import UploadScreen from "@/components/upload/upload-screen";

export const metadata: Metadata = { title: "Video" };

export default function VideoPage() {
  return <UploadScreen kind="video" />;
}
