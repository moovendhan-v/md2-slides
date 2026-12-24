<!-- layout: center -->
^ Serverless
# No servers to look after
An API that costs nothing while it sleeps
---
## One request
```arch
App [mobile] => API Gateway: HTTPS
AWS {
  API Gateway
  Lambda | handler
  DynamoDB | table
  EventBridge | events
  Emails [lambda] | lambda
  SES
}
Cognito | sign-in
App -> Cognito: token
API Gateway => Lambda => DynamoDB
Lambda -> EventBridge: order.created
EventBridge -> Emails -> SES
```
---
## Uploads never pass through the API
```arch
App [mobile] -> Lambda: ask for a link
App => S3: upload
S3 --> Resize [lambda]: on upload
Resize -> S3 thumbs [s3]: 3 sizes
```
---
## Cost per month
:::csv style=bar
Requests,USD
1 million,4
10 million,38
100 million,365
:::
