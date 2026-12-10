// Video practice: upload a video for speech AND body language feedback (components/video). Same screen as
// /upload; recording with the camera is the Camera switch on /record.
import UploadScreen from "@/components/upload/upload-screen";

export default function VideoPage() {
  return <UploadScreen kind="video" />;
}
