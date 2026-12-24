export interface Example {
  name: string;
  icon: string;
  code: string;
}

export const EXAMPLES: Example[] = [
  {
    name: "Web app",
    icon: "browser",
    code: "User => Next.js: HTTPS\nVercel {\n  Next.js | frontend\n  Hono | api routes\n}\nNext.js => Hono: fetch\nHono => PostgreSQL: SQL\nHono -> Stripe: payments\nGitHub Actions --> Vercel: deploy",
  },
  {
    name: "AI assistant",
    icon: "robot",
    code: "User => Next.js: question\nNext.js => FastAPI\nFastAPI => Claude: prompt\nFastAPI -> Qdrant: search\nDocuments --> Embeddings --> Qdrant: upsert",
  },
  {
    name: "AWS",
    icon: "cloud",
    code: "Users => CloudFront: HTTPS\nAWS {\n  CloudFront | cdn\n  VPC {\n    ALB | load balancer\n    Fargate | api\n    Aurora | postgres\n  }\n  SQS | queue\n  Lambda | jobs\n}\nCloudFront => ALB => Fargate => Aurora\nFargate -> SQS -> Lambda",
  },
  {
    name: "Events",
    icon: "broadcast",
    code: "Orders [go] -> Kafka: order.placed\nPayments [java] -> Kafka: payment.taken\nStock [python] <-> Kafka\nKafka | event bus\nKafka -> Email [resend]: receipts\nKafka -> Snowflake: all events",
  },
  {
    name: "Mobile app",
    icon: "device-mobile",
    code: "iOS app [apple], Android app [android] => API\nBackend {\n  API = API [nodejs] | rest\n  Redis | cache\n  MongoDB | data\n}\nAPI => MongoDB\nAPI -> Redis\nAPI -> Firebase: push messages",
  },
  {
    name: "Deploy pipeline",
    icon: "git-branch",
    code: "Developer => GitHub: push\nGitHub => GitHub Actions: tests\nGitHub Actions => Docker: image\nDocker => Kubernetes: roll out\nKubernetes -> Prometheus: metrics\nPrometheus -> Slack: alerts",
  },
];

/** What a line can be, to add with a click. */
export const LINES: [string, string][] = [
  ["Web -> API: calls", "An arrow, with a label"],
  ["Web => API", "The main path"],
  ["CI --> API", "A dashed arrow"],
  ["API <-> Cache", "Both ways"],
  ["Shop [react] | website", "A name, its logo and a small text"],
  ["Cloud {\n  Server\n}", "A box around things"],
];
