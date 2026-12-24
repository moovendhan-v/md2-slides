<!-- layout: center -->
^ Platform
# What runs in our cluster
Services, data and monitoring
---
## The shop
```arch
Cloudflare | dns and waf
Cloudflare => Ingress: TLS
Kubernetes {
  Ingress [nginx] | nginx
  Shop {
    Web [react] | storefront
    Orders [go] | go
    Catalog [python] | python
    Payments [java] | java
  }
  Prometheus | metrics
}
Data {
  PostgreSQL | orders
  MongoDB | products
  Kafka | events
}
Ingress => Web => Orders => PostgreSQL
Web -> Catalog -> MongoDB
Orders -> Kafka: order.created
Kafka -> Payments: consume
Prometheus --> Shop: scrape
```
---
## From merge to cluster
```arch
GitHub => GitHub Actions: merge
GitHub Actions => Harbor [docker]: image
GitHub Actions -> Config repo [git]: new tag
Argo CD --> Config repo: watch
Argo CD => Kubernetes: sync
```
---
## Who to ask
| Part | Team | Channel |
|---|---|---|
| Ingress, cluster | Platform | platform-help |
| Orders, Payments | Checkout | checkout |
| Catalog, Web | Storefront | storefront |
