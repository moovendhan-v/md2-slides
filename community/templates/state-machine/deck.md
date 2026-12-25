<!-- layout: custom:state-machine -->
^ The upload button
# It can only be one thing at a time
No more “loading” and “failed” at once.
:::cards
- Ready | somebody picks a file
- Sending | the last byte is out
- Checking | the server says yes or no
- Done | after three seconds, start again
:::
