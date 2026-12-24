# Underground fluids: how long a field lasts

From GT5U 5.09.54.279 (`UndergroundOil`, `MTEOilDrillBase`) and the GTNH 2.9.3 dataset.

## How it works

- Each 8 x 8 chunk field rolls one fluid and one vein size; each chunk in it varies by 0.75 to 1.25 times that.
- A prospector reading R means the chunk holds R x 5000 units. Each operation pumps `floor(R now x speed)` L and removes `5 x speed` units, so output falls in a straight line to nothing.
- The average over a whole field life is half the fresh rate. A chunk gives about 500 x R x R litres in all, whatever the rig.
- At its minimum hatch every draining rig runs an 8 tick cycle, so **lifetime does not depend on the rig**. A bigger rig only drains more chunks at once.
- A higher hatch tier drains faster: at one tier over the minimum a field lasts a third as long, at two tiers an eighth.
- The Infinite rig never drains.

## Lifetime per litre of reading

| Hatch | Rig I | Rig II | Rig III | Rig IV | Life per 100 L of reading |
|---|---|---|---|---|---|
| minimum | MV | HV | EV | IV | 22 h |
| one tier over | HV | EV | IV | LuV | 7.3 h |
| two tiers over | EV | IV | LuV | ZPM | 2.8 h |

## By dimension

Reading is what a fresh chunk shows: **average** is the mean, **top 10%** is a vein better than nine in ten of that fluid (its middle chunk), **best** is the largest possible. Times are at the rig's minimum hatch; divide by 3 for one tier over and by 8 for two.

| Dimension | Fluid | Reading: average / top 10% / best | Lasts: average | Lasts: top 10% | Lasts: best |
|---|---|---|---|---|---|
| BarnardC | Very Heavy Oil | 133 / 472 / 1000 L | 29 h | 4.4 d | 9.2 d |
| BarnardC | Unknown Liquid | 50 / 177 / 375 L | 11 h | 39 h | 3.5 d |
| BarnardE | Liquid Air | 67 / 236 / 500 L | 14 h | 2.2 d | 4.6 d |
| BarnardF | Molten Tin | 67 / 236 / 500 L | 14 h | 2.2 d | 4.6 d |
| Callisto | Liquid Air | 33 / 118 / 250 L | 6.9 h | 26 h | 2.3 d |
| Callisto | Oxygen | 33 / 118 / 250 L | 6.9 h | 26 h | 2.3 d |
| CentauriA | Molten Copper | 50 / 177 / 375 L | 11 h | 39 h | 3.5 d |
| Europa | Distilled Water | 583 / 2067 / 4375 L | 5.4 d | 19.1 d | 40.5 d |
| Europa | Very Heavy Oil | 33 / 118 / 250 L | 6.9 h | 26 h | 2.3 d |
| Europa | Salt Water | 133 / 472 / 1000 L | 29 h | 4.4 d | 9.2 d |
| Io | Carbon Dioxide | 125 / 443 / 938 L | 27 h | 4.1 d | 8.7 d |
| Io | Molten Lead | 108 / 384 / 812 L | 24 h | 3.5 d | 7.5 d |
| Io | Sulfuric Acid | 58 / 207 / 438 L | 12 h | 46 h | 4.0 d |
| MakeMake | Hydrofluoric Acid | 50 / 177 / 375 L | 11 h | 39 h | 3.5 d |
| Mars | Chlorobenzene | 67 / 236 / 500 L | 14 h | 2.2 d | 4.6 d |
| Mars | Salt Water | 67 / 236 / 500 L | 14 h | 2.2 d | 4.6 d |
| Mercury | Helium-3 | 133 / 472 / 1000 L | 29 h | 4.4 d | 9.2 d |
| Mercury | Molten Iron | 67 / 236 / 500 L | 14 h | 2.2 d | 4.6 d |
| Miranda | Hydrogen Sulfide | 150 / 531 / 1125 L | 33 h | 4.9 d | 10.4 d |
| Moon | Helium-3 | 71 / 251 / 531 L | 15 h | 2.3 d | 4.9 d |
| Moon | Salt Water | 33 / 118 / 250 L | 6.9 h | 26 h | 2.3 d |
| Oberon | Carbon Monoxide | 333 / 1181 / 2500 L | 3.1 d | 10.9 d | 23.1 d |
| Overworld | Natural Gas | 62 / 207 / 438 L | 13 h | 46 h | 4.0 d |
| Overworld | Heavy Oil | 104 / 369 / 781 L | 23 h | 3.4 d | 7.2 d |
| Overworld | Light Oil | 62 / 207 / 438 L | 13 h | 46 h | 4.0 d |
| Overworld | Raw Oil | 104 / 369 / 781 L | 23 h | 3.4 d | 7.2 d |
| Overworld | Oil | 104 / 369 / 781 L | 23 h | 3.4 d | 7.2 d |
| Pluto | Fluorine | 134 / 472 / 1000 L | 29 h | 4.4 d | 9.2 d |
| Pluto | Liquid Air | 51 / 177 / 375 L | 11 h | 39 h | 3.5 d |
| Pluto | Nitrogen | 133 / 472 / 1000 L | 29 h | 4.4 d | 9.2 d |
| Pluto | Oxygen | 133 / 472 / 1000 L | 29 h | 4.4 d | 9.2 d |
| Proteus | Deuterium | 117 / 413 / 875 L | 26 h | 3.8 d | 8.1 d |
| Ross128b | Natural Gas | 104 / 369 / 781 L | 23 h | 3.4 d | 7.2 d |
| Ross128b | Distilled Water | 833 / 2952 / 6250 L | 7.7 d | 27.3 d | 57.9 d |
| Ross128b | Lava | 137 / 484 / 1025 L | 30 h | 4.5 d | 9.5 d |
| Ross128b | Very Heavy Oil | 104 / 369 / 781 L | 23 h | 3.4 d | 7.2 d |
| Ross128ba | Helium-3 | 208 / 738 / 1562 L | 46 h | 6.8 d | 14.4 d |
| Ross128ba | Salt Water | 208 / 738 / 1562 L | 46 h | 6.8 d | 14.4 d |
| TcetiE | Hydrogen | 117 / 413 / 875 L | 26 h | 3.8 d | 8.1 d |
| TcetiE | Distilled Water | 1667 / 5905 / 12500 L | 15.4 d | 54.7 d | 115.7 d |
| TcetiE | Very Heavy Oil | 33 / 118 / 250 L | 6.9 h | 26 h | 2.3 d |
| Titan | Ethane | 33 / 118 / 250 L | 6.9 h | 26 h | 2.3 d |
| Titan | Methane | 133 / 472 / 1000 L | 29 h | 4.4 d | 9.2 d |
| Triton | Ethylene | 133 / 472 / 1000 L | 29 h | 4.4 d | 9.2 d |
| Triton | Nitrogen | 133 / 472 / 1000 L | 29 h | 4.4 d | 9.2 d |
| Venus | Carbon Dioxide | 250 / 886 / 1875 L | 2.3 d | 8.2 d | 17.3 d |
| Venus | Molten Lead | 267 / 945 / 2000 L | 2.5 d | 8.7 d | 18.5 d |
| Venus | Sulfuric Acid | 42 / 148 / 312 L | 8.9 h | 32 h | 2.9 d |

## Not counted

Maintenance, batch mode, a work area smaller than the rig allows, and the time to lower the pipe.
