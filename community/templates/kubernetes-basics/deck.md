<!-- layout: center -->
^ For app developers
# Kubernetes in 20 minutes
Only the parts you will touch
---
## Tell it what you want, not how
> You declare “three copies of my app”. Kubernetes keeps making it true.
— The whole idea
---
## Five words to know
:::cards style=outline cols=3
- cube | Pod | One running copy of your app
- stack | Deployment | Keeps N pods running and updates them
- signpost | Service | One stable address for the pods
- sliders | ConfigMap | Settings, outside the image
- key | Secret | Passwords and tokens
- folder | Namespace | A room for each team
:::
---
## Your first deployment
```yaml app.yaml {5|6|8-11}
apiVersion: apps/v1
kind: Deployment
metadata: { name: shop }
spec:
  replicas: 3
  selector: { matchLabels: { app: shop } }
  template:
    metadata: { labels: { app: shop } }
    spec:
      containers:
        - { name: shop, image: "shop:1.4" }
```
---
## A pod's life
```mermaid
stateDiagram-v2
  [*] --> Pending
  Pending --> Running: image pulled
  Running --> Succeeded: exits with 0
  Running --> Failed: exits with an error
  Failed --> Running: restarted
```
---
## Something is broken: look here
:::terminal debug
$ kubectl get pods
shop-7d4b9   0/1   CrashLoopBackOff   5
$ kubectl logs shop-7d4b9 --previous
Error: DATABASE_URL is not set
$ kubectl describe pod shop-7d4b9
:::
