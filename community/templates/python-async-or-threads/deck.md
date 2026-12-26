^ Python
# It is slow. Async, threads or processes?
First find out: does it wait, or does it work?

---
^ The question
# Waiting or working?

:::cards style=iconLeft cols=2
- hourglass | It waits | For a website, a database, a file. The processor has nothing to do
- cpu | It works | It resizes pictures or counts words. The processor is at 100%
:::

---
^ The answer
# Three tools

| Your program | Use | Why |
|---|---|---|
| Waits for thousands of things | asyncio | One thread, no cost per wait |
| Waits, with a library that can't do async | Threads | Works with old code |
| Works hard | Processes | Each has its own Python, so all cores help |

---
^ Waiting
# Ask 200 addresses, 20 at a time

```python fetch.py {4|7|9}
import asyncio, httpx

async def main(urls):
    gate = asyncio.Semaphore(20)
    async with httpx.AsyncClient(timeout=10) as client:
        async def get(url):
            async with gate:
                return await client.get(url)
        return await asyncio.gather(*map(get, urls))
```

---
^ Working. To wait instead, use ThreadPoolExecutor
# Shrink pictures on all cores

```python shrink.py {8-9}
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

def shrink(path):
    ...  # open, resize, save

if __name__ == "__main__":
    with ProcessPoolExecutor() as pool:
        list(pool.map(shrink, Path("in").glob("*.jpg")))
```

---
^ Why don't threads help with work?
# One key for the whole kitchen

Python has one lock, the GIL. Only the thread that holds it can run Python code. While a thread waits, it gives the key away.

> [!NOTE] Newer versions of Python also come in a build without this lock. Check first that your libraries support it.

---
^ The most common mistake
# One slow line stops everyone

```python stop.py {2|5}
async def report():
    time.sleep(5)          # nobody else moves

async def report():
    await asyncio.sleep(5) # the others go on
```

Inside async code, everything slow needs an await. If it can't, use asyncio.to_thread.

---
^ In short
# Measure, then choose

:::flow style=steps
- magnifying-glass | Measure | py-spy or cProfile
- list-checks | Do less | One query instead of a hundred
- hourglass | It waits? | asyncio or threads
- cpu | It works? | Processes
:::
