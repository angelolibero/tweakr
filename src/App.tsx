import { Hero } from "./components/Hero";
import { FeatureGrid } from "./components/FeatureGrid";
import { HowItWorks } from "./components/HowItWorks";
import { CTABanner } from "./components/CTABanner";

export default function App() {
  return (
    <div className="min-h-screen bg-neutral-950 text-white">
      {/* meta hint: this landing is live-tweakable via the Tweakr panel */}
      <div className="flex items-center justify-center gap-2 px-4 py-2 text-xs text-neutral-500 border-b border-neutral-900 whitespace-nowrap overflow-hidden">
        <span className="inline-block w-1.5 h-1.5 flex-shrink-0 rounded-full bg-emerald-500 animate-pulse" />
        <span className="truncate">This landing is Tweakr-powered · Open the panel to tweak it live</span>
      </div>
      <main className="max-w-5xl mx-auto px-6 py-12 space-y-24">
        <Hero />
        <FeatureGrid />
        <HowItWorks />
        <CTABanner />
      </main>
    </div>
  );
}
