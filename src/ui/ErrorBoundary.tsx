"use client";
import { Component, type ReactNode } from "react";
import { noteCrash } from "./crashLog";

/** Keeps one broken screen from taking the whole app down. The camera and the roll stay reachable. */
export class ErrorBoundary extends Component<{ children: ReactNode; onReset?: () => void }, { err: Error | null }> {
  state: { err: Error | null } = { err: null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  componentDidCatch(err: Error) { noteCrash("screen", err); if (process.env.NODE_ENV !== "production") console.error(err); }

  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 px-10 text-center">
        <h2 className="text-[1.25rem] font-semibold">That screen ran into a problem</h2>
        <p className="text-[0.9375rem] leading-relaxed text-white/65">Your photos and looks are safe. Go back and try again.</p>
        <button onClick={() => { this.setState({ err: null }); this.props.onReset?.(); }} className="rounded-full bg-[var(--accent)] px-6 py-3 text-[0.9375rem] font-semibold text-black">Go back</button>
      </div>
    );
  }
}

/** The last net, around the whole app. Without it a fault outside any one screen leaves a blank page. */
export class AppBoundary extends Component<{ children: ReactNode }, { err: Error | null }> {
  state: { err: Error | null } = { err: null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  componentDidCatch(err: Error) { noteCrash("whole app", err); if (process.env.NODE_ENV !== "production") console.error(err); }

  render() {
    if (!this.state.err) return this.props.children;
    return (
      <main className="pixi-app fixed inset-0 flex flex-col items-center justify-center gap-4 bg-black px-10 text-center text-white">
        <h1 className="text-[1.375rem] font-bold">Pixi stopped</h1>
        <p className="max-w-[18rem] text-[0.9375rem] leading-relaxed text-white/65">Your photos are safe in your roll. Open Pixi again to carry on. If it keeps happening, Settings has a way to report it.</p>
        <button onClick={() => window.location.reload()} className="rounded-full bg-[var(--accent)] px-6 py-3 text-[0.9375rem] font-semibold text-black">Open Pixi again</button>
      </main>
    );
  }
}
