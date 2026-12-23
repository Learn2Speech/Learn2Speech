// Memorial demo: one sample recording, no accounts and no database.
import Link from "next/link";
import { FileAudio } from "lucide-react";
import { sampleFeedback, sampleMetrics } from "@/components/home/sample-result";
import PageHeader from "@/components/page-header";
import { Card } from "@/components/ui/card";

export default function HistoryPage() {
    return (
        <main className="mx-auto w-full max-w-2xl px-6 py-10">
            <PageHeader title="Your recordings" description="A sample practice run." />
            <Link href="/history/demo" className="group block rounded-xl transition-all hover:-translate-y-0.5 hover:shadow-lg focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
                <Card size="sm" className="flex-row items-start gap-4 border-l-4 border-l-primary px-4">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <FileAudio className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1 text-sm">
                        <p className="text-base font-medium">sleep-speech-practice.mp3</p>
                        <p className="text-muted-foreground">{sampleMetrics.wordsPerMinute} words/min · {sampleMetrics.fillerCount} fillers · {sampleMetrics.pauses.length} long pause</p>
                        <p className="mt-2 line-clamp-2 text-muted-foreground">{sampleFeedback.summary}</p>
                    </div>
                </Card>
            </Link>
        </main>
    );
}
