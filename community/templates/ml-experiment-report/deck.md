---
model: churn-v3
---
<!-- layout: center -->
^ Experiment report
# Can we predict who will cancel?
Results for `${model}`

---

## Setup

:::cards style=outline cols=2
- target | Goal | Flag customers likely to cancel within 30 days
- database | Data | 210k accounts, 14 months, 6% cancelled
- scissors | Split | By time: train on 12 months, test on 2
- ruler | Metric | Recall at 20% precision, as each call costs money
:::

---

## Three models, same data

| Model | Recall | AUC | Training time |
|---|---|---|---|
| Rules we use today | 0.31 | 0.64 | none |
| Logistic regression | 0.48 | 0.77 | 1 min |
| **Gradient boosting** | **0.61** | **0.85** | 9 min |

> [!NOTE] Numbers are from the test months, which no model saw in training.

---

## What drives a prediction

:::chart style=bar
- Last login | 34
- Tickets | 22
- Payments | 18
- Seats | 15
- Plan age | 11
:::

Share of the model's decisions, in percent.

---

## Where it fails

- Seasonal customers look like cancellations
- Accounts under 30 days old have too little data
- Large customers cancel for reasons we don't record

|||

:::terminal evaluate
$ python evaluate.py --slice new_accounts
recall     0.22
precision  0.09
rows       8,412
:::

---

## Before we ship

- [x] Checked results per country and plan
- [x] No personal data among the features
- [ ] Alert when the input data shifts
- [ ] Two-week test against today's rules

---

<!-- layout: statement -->
^ Recommendation
# Ship it to 10% of accounts, skip new ones
