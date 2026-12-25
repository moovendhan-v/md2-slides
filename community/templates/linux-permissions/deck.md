<!-- layout: center; titleSize: 8 -->
^ Permission denied
# Says who?
Nine letters decide it. Let's read them

---
<!-- layout: custom:pattern-dissected -->
^ ls -l deploy.sh
# Read it in groups of three
The first sign is the kind: a dash for a file, a d for a folder. In the groups, a dash means “not allowed”.
:::cards
- - | A file
- rwx | The owner
- r-x | The group
- r-- | Everybody else
:::

---
^ The letters
# On a folder they mean something else

| | On a file | On a folder |
|---|---|---|
| r | Read it | See the names inside |
| w | Change it | Add and delete files |
| x | Start it | Go in |

> [!NOTE] So you can delete a file you may not even read.

---
^ The numbers
# 4 + 2 + 1

:::stats style=boxed
- 7 | 4+2+1, everything
- 6 | 4+2, read and write
- 5 | 4+1, read and start
- 4 | only read
:::

755 is 7 for me, 5 for the group and 5 for the rest.

---
^ In practice
# Four you will really use

```bash permissions.sh
chmod +x deploy.sh        # let me start it
chmod 644 index.html      # a normal file
chmod 600 ~/.ssh/id_ed25519   # only I may read it
chown -R web:web /srv/shop    # it belongs to the web user
```

---
<!-- layout: custom:traffic-light -->
^ It still says no
# What to do now
:::cards
- Look | id, then ls -l. Who am I, and whose is it?
- Give it to the right group | Add the user, not the whole world.
- chmod 777 | It works, for you and for everyone who gets in.
:::
