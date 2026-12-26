^ File uploads
# 2 GB, on a train, in one piece
And without your server in the middle

---
^ It fills the memory, and ends with a timeout
# The file goes through your app twice

```mermaid
flowchart LR
  B[Browser] -->|2 GB| A[Your app]
  A -->|2 GB| S[(Storage)]
```

---
^ Better
# The app only hands out a ticket

```mermaid
sequenceDiagram
  Browser->>App: May I upload photo.jpg?
  App-->>Browser: A link, valid for 5 minutes
  Browser->>Storage: The file
  Browser->>App: It is there
  App->>Storage: Look at it
```

---
^ On the server
# The ticket says what is allowed

```ts upload.ts {1|4-5|7}
const key = `new/${userId}/${crypto.randomUUID()}`;

const { url, fields } = await createPresignedPost(s3, {
  Bucket: "uploads",
  Key: key,
  Conditions: [["content-length-range", 1, 20_000_000]],
  Expires: 300,
});
```

The name is made by you, never taken from the file.

---
^ In the browser
# Send the file, show the progress

```ts {2-3|5}
const form = new FormData();
Object.entries(fields).forEach(([k, v]) => form.append(k, v));
form.append("file", file);

const res = await fetch(url, { method: "POST", body: form });
if (!res.ok) showRetry();
```

For a progress bar, use XMLHttpRequest and its upload events.

---
^ Large files
# Cut it into pieces

:::cards style=iconLeft cols=2
- scissors | Parts of 10 MB | S3 calls this a multipart upload
- arrow-clockwise | Only the failed part again | Not all 2 GB
- stack | A few at the same time | Three or four are enough
- broom | Clean up | A rule deletes uploads that never ended
:::

---
^ Trust nothing
# “photo.jpg” can be anything

| Check | Because |
|---|---|
| The first bytes, not the name | A name is easily changed |
| Size after unpacking | A small zip can hold a huge file |
| Make pictures new | It removes location data and surprises |
| Serve from another domain | An HTML file must not run on yours |

---
^ Ready when
# Try these five yourself

:::list style=number
- Switch the Wi-Fi off at 50 percent
- Upload the same file twice
- Rename an .html file to .png
- Choose an empty file
- Close the tab, and look at what stays in storage
:::
