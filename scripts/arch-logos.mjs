#!/usr/bin/env node
/**
 * Builds the logos of architecture diagrams (```arch blocks) from two CC0 collections:
 * gilbarbara/logos (as @iconify-json/logos) and, for what is missing there, Simple Icons.
 *   src/data/arch-logos.generated.json      SVG by key, loaded when a diagram needs it
 *   src/data/arch-logo-names.generated.json  names people write → key
 * Run after changing LOGOS: node scripts/arch-logos.mjs
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const PACKS = { logos: "@iconify-json/logos@1.2.21", simple: "simple-icons@16.41.0" };

/** `key[=icon]: other names`. `si/x` is x from Simple Icons, everything else is from gilbarbara/logos. */
const LOGOS = `
react: reactjs, react native
vue: vuejs
svelte: sveltekit
angular
nextjs: next
nuxt: nuxtjs
remix
astro
solidjs=si/solid: solid
gatsby
vite
webpack
esbuild
tailwindcss=tailwindcss-icon: tailwind
typescript=typescript-icon: ts
javascript: js
html=html-5: html5
css=css-3: css3
redux
tanstackquery=react-query-icon: react query, tanstack, tanstack start, tanstack router
flutter
dart
swift
kotlin=kotlin-icon
android=android-icon: android app
apple: ios, ios app, iphone, macos
nodejs=nodejs-icon: node
deno
bun
express=si/express: expressjs
fastify=fastify-icon
nestjs: nest
hono
koa
graphql: apollo, apollo server
trpc
prisma
drizzle=drizzle-icon: drizzle orm
python
django=django-icon
flask
fastapi=fastapi-icon
java
spring=spring-icon: spring boot
go=si/go: golang
rust
ruby
rails=si/rubyonrails: ruby on rails
php
laravel
dotnet: .net, net, asp net, aspnet core
csharp=c-sharp: c#
elixir
phoenix
scala
postgresql: postgres, pg, postgresql database, timescaledb
mysql=mysql-icon
mariadb=mariadb-icon
sqlite=si/sqlite: libsql
turso=si/turso
mongodb=mongodb-icon: mongo, mongodb atlas
redis: redis cache, upstash redis
valkey
cassandra: apache cassandra, scylladb
elasticsearch: elastic, elastic search
opensearch=opensearch-icon
neo4j=si/neo4j
influxdb=influxdb-icon
clickhouse
snowflake=snowflake-icon
bigquery=si/googlebigquery: google bigquery
databricks
supabase=supabase-icon
firebase: firestore, firebase auth
planetscale
neon=neon-icon: neon postgres
cockroachdb=si/cockroachlabs
pinecone=pinecone-icon
weaviate
milvus=milvus-icon
qdrant=qdrant-icon
kafka=kafka-icon: apache kafka, redpanda, msk
rabbitmq=rabbitmq-icon
nats=nats-icon
celery=si/celery
airflow=airflow-icon: apache airflow
spark=apache-spark: apache spark
flink=si/apacheflink: apache flink
dbt=dbt-icon
prefect=si/prefect
metabase
grafana
prometheus
jaeger=si/jaeger
kibana
logstash
datadog=datadog-icon
sentry=sentry-icon
newrelic=new-relic-icon
opentelemetry=opentelemetry-icon: otel
splunk=si/splunk
pagerduty=pagerduty-icon
posthog=posthog-icon
segment=segment-icon
mixpanel=si/mixpanel
googleanalytics=google-analytics: ga4
aws: amazon web services, aws cloud, amazon
lambda=aws-lambda: lambda function
ec2=aws-ec2: ec2 instance
s3=aws-s3: s3 bucket, simple storage service
rds=aws-rds: rds postgres, rds mysql
aurora=aws-aurora
cloudfront=aws-cloudfront
dynamodb=aws-dynamodb
sqs=aws-sqs
sns=aws-sns
apigateway=aws-api-gateway: aws api gateway, amazon api gateway
ecs=aws-ecs
eks=aws-eks
fargate=aws-fargate
elb=aws-elb: alb, nlb, elastic load balancer, application load balancer
elasticache=aws-elasticache
route53=aws-route53
cognito=aws-cognito
cloudwatch=aws-cloudwatch
iam=aws-iam
kinesis=aws-kinesis
stepfunctions=aws-step-functions
eventbridge=aws-eventbridge
secretsmanager=aws-secrets-manager
redshift=aws-redshift
athena=aws-athena
glue=aws-glue
bedrock=aws-bedrock: amazon bedrock
vpc=aws-vpc
waf=aws-waf
cloudformation=aws-cloudformation
amplify=aws-amplify
codepipeline=aws-codepipeline
codebuild=aws-codebuild
ses=aws-ses
kms=aws-kms
xray=aws-xray
documentdb=aws-documentdb
googlecloud=google-cloud: gcp, google cloud platform
cloudrun=google-cloud-run: google cloud run
cloudfunctions=google-cloud-functions: google cloud functions
cloudstorage=si/googlecloudstorage: gcs, google cloud storage
azure=microsoft-azure: microsoft azure
vercel=vercel-icon: vercel edge
netlify=netlify-icon
cloudflare=cloudflare-icon: cloudflare cdn, cloudflare r2, r2, cloudflare d1, d1
cloudflareworkers=cloudflare-workers-icon: workers, cloudflare worker
fastly=si/fastly
fly=fly-icon: fly io, flyio
render=si/render
railway=railway
heroku=heroku-icon
digitalocean=digital-ocean-icon
hetzner=si/hetzner
docker=docker-icon: docker hub, docker compose, docker registry
podman=si/podman
kubernetes: k8s, kubernetes cluster, gke, aks
helm
terraform=terraform-icon: opentofu
pulumi=pulumi-icon
ansible
nginx
apache=si/apache: apache httpd
traefik=si/traefikproxy
caddy=si/caddy
haproxy=si/haproxy
envoy=envoy-icon
istio=si/istio
kong=kong-icon
argo=argo-icon: argo cd, argocd, argo workflows
consul
vault=vault-icon: hashicorp vault
etcd
tailscale=si/tailscale
github=github-icon: github repo, github repository
githubactions=github-actions: github action
gitlab: gitlab ci
bitbucket
jenkins
circleci
git=git-icon
npm=npm-icon
pnpm
yarn
turborepo=turborepo-icon
nx
biome=si/biome
eslint
prettier
vitest
jest
playwright
cypress=cypress-icon
storybook=storybook-icon
selenium
swagger: openapi
postman=postman-icon
stripe=si/stripe
paypal
razorpay=si/razorpay
clerk=clerk-icon
auth0=auth0-icon
okta=okta-icon
betterauth=si/betterauth: better auth
twilio=twilio-icon
sendgrid=sendgrid-icon
resend=resend-icon
mailgun=mailgun-icon
slack=slack-icon
discord=discord-icon
microsoftteams=microsoft-teams
telegram
whatsapp=whatsapp-icon
gmail=google-gmail
notion=notion-icon
jira
linear=linear-icon
trello
figma
openai=openai-icon: gpt, chatgpt, gpt 4, gpt 5, openai api
anthropic=anthropic-icon
claude=claude-icon: claude api, claude code
gemini=google-gemini-icon: google gemini
mistral=mistral-ai-icon: mistral ai
huggingface=hugging-face-icon: hugging face
langchain=langchain-icon: langgraph
ollama=si/ollama
perplexity=perplexity-icon
pytorch=pytorch-icon
tensorflow
temporal=temporal-icon
n8n=si/n8n
zapier=zapier-icon
hubspot=si/hubspot
salesforce
shopify
wordpress=wordpress-icon
contentful
sanity=si/sanity
strapi=strapi-icon
algolia=si/algolia
meilisearch
minio=si/minio
socketio=socket-io: socket.io
electron
tauri
unity
raspberrypi=raspberry-pi: raspberry pi
arduino
homeassistant=si/homeassistant: home assistant
mqtt=si/mqtt: mosquitto, mqtt broker
linux=linux-tux: linux server
ubuntu
windows=microsoft-windows-icon
chrome
firefox
upstash=si/upstash
appwrite=appwrite-icon
convex=si/convex
backstage=si/backstage
`;

const root = join(fileURLToPath(import.meta.url), "../..");
const tmp = mkdtempSync(join(tmpdir(), "arch-logos-"));
const read = (spec, file) => {
  const dir = mkdtempSync(join(tmp, "p-"));
  const tgz = execFileSync("npm", ["pack", "-s", spec], { cwd: dir, encoding: "utf8" }).trim();
  execFileSync("tar", ["xzf", tgz, "-C", dir], { cwd: dir });
  return file(join(dir, "package"));
};
const { icons } = read(PACKS.logos, (d) => JSON.parse(readFileSync(join(d, "icons.json"), "utf8")));
const simple = read(PACKS.simple, (d) => {
  const list = JSON.parse(readFileSync(join(d, "data/simple-icons.json"), "utf8"));
  return { svg: (slug) => readFileSync(join(d, `icons/${slug}.svg`), "utf8"), meta: Array.isArray(list) ? list : list.icons };
});

/** Two decimals are plenty at the size of a tile. Cut, not rounded: a carry could change the packed flags of an arc. */
const round = (body) => body.replace(/\.(\d\d)\d+/g, ".$1");
const plain = (s) => s.toLowerCase().replace(/[^a-z0-9#]/g, "");
const colour = (slug) => {
  const slugOf = (i) => i.slug ?? i.title.toLowerCase().replace(/\+/g, "plus").replace(/\./g, "dot").replace(/&/g, "and").replace(/[^a-z0-9]/g, "");
  const m = simple.meta.find((i) => slugOf(i) === slug);
  if (!m) throw new Error(`Simple Icons: no data for ${slug}`);
  if (m.license && !/^(CC0|MIT|Apache|BSD|ISC|MPL)/.test(m.license.type)) throw new Error(`Simple Icons: ${slug} has the licence ${m.license.type}`);
  return `#${m.hex}`;
};

const out = {};
const names = {};
const failed = [];
for (const line of LOGOS.trim().split("\n")) {
  const [head, also = ""] = line.split(/:\s(.*)/);
  const [key, source = key] = head.replace(/:$/, "").split("=");
  try {
    if (source.startsWith("si/")) {
      const slug = source.slice(3);
      // White logos would vanish on the white tile.
      const hex = colour(slug).replace(/^#fff(fff)?$/i, "#000");
      const path = simple.svg(slug).match(/ d="([^"]+)"/)[1];
      out[key] = { w: 24, h: 24, body: `<path fill="${hex}" d="${path}"/>` };
    } else {
      const icon = icons[`${source}-icon`] ?? icons[source];
      if (!icon) throw new Error(`no logo ${source}`);
      const [w, h] = [icon.width ?? 256, icon.height ?? 256];
      if (w / h > 2.3 || h / w > 2.3) throw new Error(`${source} is ${w}×${h}: a wordmark?`);
      out[key] = { w, h, body: round(icon.body) };
    }
    for (const n of [key, ...also.split(",")]) if (plain(n)) names[plain(n)] = key;
  } catch (e) {
    failed.push(`${key}: ${e.message}`);
  }
}
rmSync(tmp, { recursive: true, force: true });
if (failed.length) {
  console.error(failed.join("\n"));
  process.exit(1);
}
writeFileSync(join(root, "src/data/arch-logos.generated.json"), JSON.stringify(out));
writeFileSync(join(root, "src/data/arch-logo-names.generated.json"), JSON.stringify(names));
console.log(`${Object.keys(out).length} logos, ${Math.round(JSON.stringify(out).length / 1024)} KB, ${Object.keys(names).length} names`);
