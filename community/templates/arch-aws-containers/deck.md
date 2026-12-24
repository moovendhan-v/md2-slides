<!-- layout: center -->
^ AWS
# Our service on AWS
Traffic, data and background jobs
---
## Production
```arch
Users => CloudFront: HTTPS
AWS {
  CloudFront | cdn
  VPC {
    ALB | load balancer
    API = API service [fargate] | fargate
    Worker [fargate] | fargate
    Aurora | postgres
    ElastiCache | redis
  }
  SQS | queue
}
CloudFront => ALB: /api
ALB => API => Aurora
API -> ElastiCache: cache
API -> SQS: jobs
SQS -> Worker: poll
Worker -> Aurora
```
---
## How a change gets there
```arch
Developer -> GitHub: push
GitHub => GitHub Actions => ECR [docker] => ECS: rolling update
GitHub Actions --> Slack: result
```
---
## When traffic grows
:::cards cols=3
- arrows-out | API service | Adds tasks at 60% CPU, up to 40
- stack | Worker | Adds tasks when 500 jobs wait
- database | Aurora | One more reader above 70% load
:::
