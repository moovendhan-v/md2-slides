<!-- layout: custom:leaky-bucket -->
^ When everybody comes at once
# It drips at the same speed, always
The bucket takes the rush, so that the database never sees it.
:::cards
- In | 900 requests in one second, after the newsletter
- Inside | They wait. If it is full, we say “429, come back soon”
- Out | 100 a second, as long as it takes
:::
