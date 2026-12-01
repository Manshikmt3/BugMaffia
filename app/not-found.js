import Link from "next/link";
import { BugMaffiaMark } from "@/components/bugmaffia/brand-mark";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
      <div className="max-w-md text-center">
        <BugMaffiaMark className="mx-auto h-20 w-20" title="BugMaffia mascot" />
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.24em] text-emerald-400">
          BugMaffia
        </p>
        <h1 className="mt-2 text-3xl font-bold">This code path went missing.</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          The page was not found. BugMaffia has it under investigation.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500"
        >
          Return to dashboard
        </Link>
      </div>
    </main>
  );
}
