---
degree: MSc Environmental Science
---
<!-- layout: center -->
^ ${degree}
# Do street trees cool a city?
Your name · Supervisor: Dr. Name · University

---

## The question

:::cards style=iconLeft cols=1
- question | Question | How much do street trees lower summer temperatures at walking height?
- magnifying-glass | Gap | Earlier studies used satellite data, which only sees rooftops and treetops
- lightbulb | Hypothesis | Streets with over 40% canopy are at least 2 °C cooler at 3 pm
:::

Note: One minute. Say why walking height matters for health.

---

## How I measured it

:::flow style=steps
- map-pin | Choose | 24 streets, matched by width
- thermometer | Measure | Sensors at 1.5 m for 60 days
- tree | Classify | Canopy share from street photos
- chart-line | Model | Mixed-effects regression
:::

---

## The model

:::math
T_{ij} = \beta_0 + \beta_1 \, canopy_i + \beta_2 \, width_i + u_j + \varepsilon_{ij}
:::

- Street and day are random effects
- Wind and cloud cover are controls

---

## More canopy, cooler streets

:::chart style=column
- 10–25% canopy | 0.9
- 25–40% canopy | 2.1
- Over 40% canopy | 2.9
:::

Degrees Celsius cooler at 3 pm than streets with less than 10% canopy.

Note: Point at the last bar, then give the confidence interval.

---

## What limits the result

| Limit | Effect | What I did |
|---|---|---|
| One summer | May not hold in mild years | Compared with 10-year weather data |
| One city | Dry climate only | Discussed humid cities separately |
| Parked cars | Local heat near sensors | Removed 3% of readings |

---

## What this adds

- Street-level evidence, not satellite estimates
- A simple canopy target planners can use
- An open data set of 1.2 million readings

---

<!-- layout: statement -->
^ Conclusion
# Trees cool streets by up to 2.9 °C
Thank you. I am happy to take questions.
