import names from "@/data/arch-logo-names.generated.json";

/** What goes on a tile: a brand's logo (key in arch-logos.generated.json) or a plain icon (Phosphor name). */
export type TileIcon = { logo: string } | { icon: string };

const LOGO = names as Record<string, string>;
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9#]/g, "");

/** Brands that are also everyday words: only recognised when they are the whole name. */
const WORDS = new Set(["go", "render", "express", "linear", "segment", "neon", "fly", "spring", "next", "node", "make", "railway", "convex", "swift", "dart", "phoenix", "unity", "remix", "consul", "vault", "argo", "helm", "glue", "chrome", "solid", "bun", "pg", "js", "ts", "net", "elastic", "fastly", "apple", "ios", "android", "workers", "temporal", "sanity", "clerk", "notion", "drizzle", "flask", "spark", "resend", "nest", "rust", "ruby", "java", "amazon", "r2", "d1", "windows", "linux", "git", "html", "css", "amplify", "vpc", "iam", "waf", "ecs", "envoy", "backstage", "mongo"]);
/** These may be part of a longer name after all: "Go service", "Rust worker". */
const LANGUAGES = new Set(["go", "rust", "ruby", "java", "swift", "node", "spring", "express", "flask", "next", "nest", "vault", "clerk", "ios", "android", "linux", "windows", "mongo", "waf", "elastic", "bun", "r2", "d1"]);

const own = (k: string) => (Object.hasOwn(LOGO, k) ? LOGO[k] : undefined);

/** The brand a text is the name of. */
function exact(text: string): string | undefined {
  const k = plain(text);
  return own(k) ?? own(k.replace(/^(aws|amazon|apache|googlecloud|google|azure|microsoft)(?=...)/, ""));
}

/** The brand a longer name starts with or mentions: "Redis cache", "Orders Postgres". */
function mentioned(text: string): string | undefined {
  const words = text.split(/[\s/()+,-]+/).filter(Boolean);
  for (let len = Math.min(3, words.length); len > 0; len--)
    for (let i = 0; i + len <= words.length; i++) {
      const k = plain(words.slice(i, i + len).join(""));
      if (len === 1 && WORDS.has(k) && !(i === 0 && LANGUAGES.has(k) && words.length > 1)) continue;
      const hit = own(k);
      if (hit) return hit;
    }
}

const GENERIC: [RegExp, string][] = [
  [/\b(users?|customers?|clients?|visitors?|people|developers?|admins?|operators?|engineers?|students?|patients?|drivers?|teams?|you)$/, "user"],
  [/\b(mobile|phone|smartphone)\b/, "device-mobile"],
  [/\b(tablet|ipad)\b/, "device-tablet"],
  [/\b(browser|website|web ?site|web ?app|web|spa|frontend|front-end|landing|storefront|portal)\b/, "browser"],
  [/\b(desktop|laptop|cli|terminal|bastion|shell)\b/, "terminal-window"],
  [/\b(load ?balancer|lb|proxy|gateway|ingress|router)\b/, "arrows-split"],
  [/\b(cdn|dns|internet|network|domain|edge)\b/, "globe"],
  [/\b(firewall|security|shield|guard)\b/, "shield-check"],
  [/\b(auth\w*|login|identity|sso|secrets?|keys?|key vault|kms|vault)\b/, "key"],
  [/\b(queue|jobs?|broker|topics?|bus|events?|stream\w*|pub ?sub)\b/, "stack"],
  [/\b(cache)\b/, "lightning"],
  [/\b(vectors?|embeddings?)\b/, "vector-three"],
  [/\b(llm|ai|model|agent|gpt|inference|ml|bot|chatbot)\b/, "robot"],
  [/\b(databases?|db|sql|warehouse|replica|primary|store|nosql|lake)\b/, "database"],
  [/\b(storage|bucket|blob|files?|disk|volume|backups?|archive)\b/, "hard-drives"],
  [/\b(documents?|docs|pdfs?|reports?|invoices?)\b/, "file-text"],
  [/\b(images?|photos?|media|thumbnails?)\b/, "image"],
  [/\b(video|streaming)\b/, "video-camera"],
  [/\b(search|index)\b/, "magnifying-glass"],
  [/\b(e-?mail|mail|smtp|newsletter)\b/, "envelope"],
  [/\b(notifications?|alerts?|push)\b/, "bell"],
  [/\b(chat|messag\w*|sms|support)\b/, "chat-circle"],
  [/\b(payments?|billing|checkout|cards?|bank)\b/, "credit-card"],
  [/\b(orders?|cart|shop|catalog(ue)?|products?|inventory|store)\b/, "shopping-cart"],
  [/\b(shipping|delivery|logistics|warehouse)\b/, "truck"],
  [/\b(analytics|metrics|dashboards?|monitoring|bi|insights)\b/, "chart-line-up"],
  [/\b(logs?|logging|audit|traces?)\b/, "list-magnifying-glass"],
  [/\b(cron|schedul\w*|nightly|timer)\b/, "clock"],
  [/\b(workers?|functions?|lambda|process\w*|etl|pipeline|batch|sync)\b/, "gear"],
  [/\b(repo\w*|git|branch|ci|cd|build|deploy\w*)\b/, "git-branch"],
  [/\b(webhooks?)\b/, "webhooks-logo"],
  [/\b(sensors?|iot|devices?)\b/, "cpu"],
  [/\b(cloud|saas|region)\b/, "cloud"],
  [/\b(servers?|vm|instance|host|backend|back-end|monolith|cluster|node)\b/, "hard-drive"],
  [/\b(api|rest|graphql|grpc|sdk|endpoint|bff)\b/, "code"],
  [/\b(profiles?|accounts?|crm|members?)\b/, "users"],
];
const generic = (text: string) => GENERIC.find(([re]) => re.test(text.toLowerCase()))?.[1];

/** Picks the picture for a thing from what is in its brackets, its name, or the text under it. */
export function tileIcon(item: { name: string; role?: string; icon?: string }): TileIcon {
  if (item.icon) {
    const asked = item.icon.replace(/^:|:$/g, "");
    const logo = exact(asked);
    if (logo && !asked.startsWith("ph-")) return { logo };
    const word = asked.toLowerCase().replace(/^ph-/, "").replace(/[^a-z0-9]+/g, "-");
    // With ph- it is exactly that icon.
    return { icon: (asked.startsWith("ph-") ? undefined : SHORT[word]) ?? word };
  }
  const logo = exact(item.name) ?? mentioned(item.name) ?? (item.role ? exact(item.role) : undefined);
  if (logo) return { logo };
  return { icon: generic(item.name) ?? (item.role && generic(item.role)) ?? "cube" };
}

/** A box only gets a logo when it is named after the brand. */
export function boxIcon(group: { name: string; icon?: string }): TileIcon | null {
  if (group.icon) return tileIcon(group);
  const logo = exact(group.name) ?? mentioned(group.name);
  return logo ? { logo } : null;
}

/** Everyday words for icons that have another name in Phosphor. */
const SHORT: Record<string, string> = { mobile: "device-mobile", phone: "device-mobile", server: "hard-drive", storage: "hard-drives", queue: "stack", search: "magnifying-glass", mail: "envelope", email: "envelope", ai: "robot", api: "code", cache: "lightning", settings: "gear", worker: "gear", internet: "globe", web: "browser", website: "browser", lock: "lock", payment: "credit-card", chart: "chart-line-up", analytics: "chart-line-up", document: "file-text", file: "file-text", cart: "shopping-cart", box: "cube", service: "cube", message: "chat-circle", chat: "chat-circle", db: "database", function: "function", alert: "bell", terminal: "terminal-window", cron: "clock" };

/** The colour a vendor's box is known by. */
const VENDOR: Record<string, string> = { aws: "#ff9900", googlecloud: "#4285f4", azure: "#0a8ad8", cloudflare: "#f6821f", kubernetes: "#326ce5", docker: "#1d9bf0", supabase: "#3ecf8e", databricks: "#ff5f46", vpc: "#8c4fff", digitalocean: "#0080ff", snowflake: "#29b5e8", firebase: "#ffa000", heroku: "#8b6cc4", gitlab: "#fc6d26", netlify: "#05bdba", hetzner: "#d50c2d", railway: "#a855f7" };
export const vendorColor = (icon: TileIcon | null) => (icon && "logo" in icon ? VENDOR[icon.logo] : undefined);
