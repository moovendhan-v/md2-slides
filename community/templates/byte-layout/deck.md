<!-- layout: custom:byte-layout -->
^ 20 bytes
# What travels before your message
The start of a TCP segment, without options. Two small numbers decide which program gets it.
:::cards
- Source port | 2 bytes
- Destination port | 2 bytes
- Sequence number | 4 bytes
- Acknowledgment | 4 bytes
- Length and flags | 2 bytes
- Window | 2 bytes
- Checksum | 2 bytes
- Urgent pointer | 2 bytes
:::
