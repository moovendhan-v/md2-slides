^ Helm
# One chart instead of three copies
Kubernetes YAML that you can still read

---
^ Why
# dev, test and prod drifted apart

:::cards cols=3
- file-text | dev.yaml | 214 lines, the first one
- file-text | test.yaml | 209 lines. Which five are missing?
- file-text | prod.yaml | 231 lines, changed by hand once
:::

---
^ What is in it
# A chart is a folder

```text
shop/
├── Chart.yaml        name and version
├── values.yaml       what can be changed
└── templates/
    ├── deployment.yaml
    └── service.yaml
```

---
^ The trick
# Holes in the YAML, filled by values

```yaml templates/deployment.yaml {4,9}
apiVersion: apps/v1
kind: Deployment
spec:
  replicas: {{ .Values.replicas }}
  template:
    spec:
      containers:
        - name: shop
          image: "shop:{{ .Values.tag }}"
```

---
^ For each stage
# Only write down what is different

```yaml values-prod.yaml
replicas: 6
tag: "4.12.0"
```

:::terminal bash
$ helm upgrade --install shop ./shop -f values-prod.yaml
Release "shop" has been upgraded. Happy Helming!
:::

---
^ Look first
# What would this do?

| Question | Type |
|---|---|
| Is the chart valid? | helm lint ./shop |
| What YAML comes out? | helm template ./shop |
| Which values are live? | helm get values shop |
| What was released, and when? | helm history shop |

---
^ When it goes wrong
# Back to the last good one

:::terminal bash
$ helm history shop
7  superseded  shop-1.4.0  Upgrade complete
8  failed      shop-1.5.0  Upgrade "shop" failed
$ helm rollback shop 7
Rollback was a success! Happy Helming!
:::

This brings back the YAML, not the data. A changed table stays changed.

---
^ Learned the hard way
# Keep it boring

:::cards style=iconLeft cols=2
- list-dashes | Few values | A value for everything is only YAML with extra steps
- key | No passwords | Values end up in the cluster and in Git
- quotes | Quote strings | A version 1.10 becomes the number 1.1
- hash | A new version for each change | So that history means something
:::
