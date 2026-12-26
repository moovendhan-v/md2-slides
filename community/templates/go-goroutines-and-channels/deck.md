^ Go
# Many things at once, and still readable
For people who know the rest of Go

---
^ One word
# go: do this, and I'll carry on

```go main.go {2-4}
func main() {
    for _, url := range urls {
        go check(url)
    }
}
```

This prints nothing. The program is over before the first check is.

---
^ Mistake 1, fixed: say that one is coming before you start it
# Wait for all of them

```go main.go {1|3,5|8}
var wg sync.WaitGroup
for _, url := range urls {
    wg.Add(1)
    go func() {
        defer wg.Done()
        check(url)
    }()
}
wg.Wait()
```

---
^ Talking to each other
# A channel is a pipe with a type

:::cards style=accent cols=3
- arrow-right | Send | ch <- result waits until somebody takes it
- arrow-left | Receive | r := <-ch waits until something comes
- x-circle | Close | The sender closes, never the receiver
:::

---
^ Not a thousand at once. wg.Go came with Go 1.25
# Five workers share the list

```go workers.go {2|3-5|8}
jobs := make(chan string)
for range 5 {
    wg.Go(func() {
        for url := range jobs { check(url) }
    })
}
for _, url := range urls { jobs <- url }
close(jobs)
wg.Wait()
```

---
^ Knowing when to stop
# Give up after two seconds

```go fetch.go {1-2|4}
ctx, cancel := context.WithTimeout(ctx, 2*time.Second)
defer cancel()

req, err := http.NewRequestWithContext(ctx, "GET", url, nil)
if err != nil { return err }
res, err := http.DefaultClient.Do(req)
```

---
^ Mistake 2
# Two of them write to the same variable

:::terminal bash
$ go test -race ./...
WARNING: DATA RACE
Write at 0x00c0000b4010 by goroutine 8:
  shop.(*Cart).Add()  cart.go:21
:::

Let the race detector run with your tests. It only finds what really happens while it watches.

---
^ Which one?
# Channel or lock

| You want to | Use |
|---|---|
| Hand work over | A channel |
| Protect a map or a counter | sync.Mutex |
| Wait for a group | sync.WaitGroup |
| Stop a whole tree of work | context |
