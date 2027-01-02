import PixiApp from "@/shell/PixiApp";
import { AppBoundary } from "@/ui/ErrorBoundary";
import { Track } from "@/landing/ApkCta";

/** The app itself. On the web it lives here; in the Android build the root route shows it too. */
export default function AppRoute() {
  return <><Track kind="try_open" /><AppBoundary><PixiApp /></AppBoundary></>;
}
