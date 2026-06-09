import { Hero } from "./components/Hero";
import { FeatureGrid } from "./components/FeatureGrid";
import { HowItWorks } from "./components/HowItWorks";
import { CTABanner } from "./components/CTABanner";
import { STACKBLITZ_URL } from "./links";

// Tweakr is a dev-only tool: the panel and the file-rewriting bridge exist only
// under `vite dev`. A production build (this static deploy) has no panel — so
// the meta bar points visitors to a live, in-browser dev environment instead of
// promising a panel that isn't here.
const IS_DEV = import.meta.env.DEV;

export default function App() {
  return (
    <div className="min-h-screen bg-neutral-950 text-white">
      {/* meta hint: in dev the panel is live; in prod, send people to StackBlitz */}
      <div className="flex items-center justify-center gap-2 px-4 py-2 text-xs text-neutral-500 border-b border-neutral-900 whitespace-nowrap overflow-hidden">
        <span className="inline-block w-1.5 h-1.5 flex-shrink-0 rounded-full bg-emerald-500 animate-pulse" />
        {IS_DEV ? (
          <span className="truncate">This landing is Tweakr-powered · Open the panel to tweak it live</span>
        ) : (
          <span className="truncate">
            Built with Tweakr ·{" "}
            <a
              href={STACKBLITZ_URL}
              target="_blank"
              rel="noreferrer"
              className="text-neutral-300 underline underline-offset-2 hover:text-white"
            >
              Try it live in your browser ↗
            </a>
          </span>
        )}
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
