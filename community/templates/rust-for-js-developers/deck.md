<!-- layout: center -->
^ Language tour
# Rust, if you already know JavaScript
Three ideas that will feel strange, then useful
---
## 1. Every value has one owner
```rust main.rs {2|3}
let a = String::from("hello");
let b = a;            // a moved into b
println!("{a}");      // error: a was moved
```
In JavaScript both names would point to the same thing. Here the compiler asks who cleans up.
---
## 2. There is no null
### JavaScript
```js find.js
const u = users.find(byId);
u.name; // may crash
```
|||
### Rust
```rust find.rs
match users.iter().find(by_id) {
    Some(u) => println!("{}", u.name),
    None => println!("not found"),
}
```
---
## 3. Errors are values
```rust config.rs {1|2}
fn load(path: &str) -> Result<Config, Error> {
    let text = std::fs::read_to_string(path)?;
    Ok(toml::from_str(&text)?)
}
```
The `?` passes the error up. Nothing can throw behind your back.
---
## Where it pays off
:::cards cols=3
- lightning | Hot paths | Compile to WebAssembly, call it from JS
- terminal | Command line tools | One small file, starts at once
- hard-drives | Services | Steady memory, no pauses
:::
---
## Your first evening
1. Install with rustup
2. Read chapters 1 to 6 of the free book
3. Rewrite one small script you know well
