<!-- layout: center -->
^ At home
# A house that runs without the internet
Every part, and how it talks
---
## Everything in one picture
```arch
House {
  Sensors [thermometer] | zigbee
  Cameras [video-camera] | garden, door
  Lights [lightbulb] | 14 lamps
  Raspberry Pi {
    MQTT | messages
    Home Assistant | rules
    InfluxDB | history
    Grafana | charts
  }
}
Sensors => MQTT => Home Assistant => Lights: on, off
Cameras -> Home Assistant: motion
Home Assistant -> InfluxDB -> Grafana
Phone <-> Home Assistant: Tailscale
```
---
## If the internet is gone
:::cards cols=2
- check | Still works | Lights, heating, sensors, charts at home
- x | Waits | Phone alerts and the view from outside
:::
---
## What it cost
:::csv style=bar
Part,EUR
Raspberry Pi and case,95
Sensors (9),118
Lamps (14),210
Cameras (2),140
:::
