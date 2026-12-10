// Upload an audio file and get feedback (the screen is shared with /video: components/upload/upload-screen.tsx).
import UploadScreen from "@/components/upload/upload-screen";

export default function UploadPage() {
  return <UploadScreen kind="audio" />;
}
