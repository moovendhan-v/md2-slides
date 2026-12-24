<!-- layout: center -->
^ Infrastructure as code
# Stop clicking in the console
A gentle start with Terraform
---
## What goes wrong with clicking
:::cards style=iconLeft cols=1
- question | Who changed that? | Nobody knows, and there is no history
- copy | Staging differs from production | By eleven settings we found so far
- fire | Rebuilding takes days | From memory and screenshots
:::
---
## Write it down
```hcl storage.tf {1|2|5-7}
resource "aws_s3_bucket" "reports" {
  bucket = "acme-reports"
}

resource "aws_s3_bucket_versioning" "reports" {
  bucket = aws_s3_bucket.reports.id
  versioning_configuration { status = "Enabled" }
}
```
---
## Look before you leap
:::terminal plan
$ terraform plan
  + aws_s3_bucket.reports
  ~ aws_instance.web   (t3.small -> t3.medium)
  - aws_eip.old
Plan: 1 to add, 1 to change, 1 to destroy.
:::
---
## State is the memory
- It links your code to real resources
- Keep it in shared, locked storage
- Never edit it by hand
|||
> [!DANGER] State can contain passwords in plain text. Limit who can read it.
---
## From today
:::timeline style=v
- Week 1 | Import one bucket, learn the commands
- Week 2 | Plans run on every pull request
- Week 4 | Staging fully in code
- Week 8 | Console is read-only
:::
