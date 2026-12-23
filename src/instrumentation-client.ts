import { watchCrashes } from "@/lib/crash/send";

// Runs before the app starts, so crashes while it loads are reported too.
watchCrashes();
