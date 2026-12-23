import { Icon } from "@/components/common/icon";
import { Button } from "@/components/ui/button";

/** Full-screen status. With `onRetry` it is an error: a "Try again" button instead of an endless spinner. */
export function BootScreen({ label, onRetry, retrying }: { label: string; onRetry?: () => void; retrying?: boolean }) {
  return (
    <div className="grid h-dvh place-items-center bg-zinc-950 text-sm text-zinc-500">
      <span className="flex flex-col items-center gap-4 px-6 text-center">
        <span role={onRetry ? "alert" : undefined} className="flex items-center gap-2">
          <Icon name={onRetry ? "warning" : "circle-notch"} className={onRetry ? undefined : "animate-spin"} />
          {label}
        </span>
        {onRetry && (
          <Button size="sm" variant="outline" disabled={retrying} onClick={onRetry}>
            {retrying ? "Trying again…" : "Try again"}
          </Button>
        )}
      </span>
    </div>
  );
}
