# Go Crew! 2 · Item review

The 435 numbered requests include **430 present**, **4 partial** and **1 requiring physical devices**. The 12 extras include **12 present** and **0 partial**. X1–X12 follow the order of the unnumbered extras.

Present means a corresponding feature exists in the game, including preserved features. Partial means the implementation or test covers only part of the request. Device check means hardware data is unavailable. These are code-review judgments. They do not certify visual quality, a tenfold improvement or a separate passing test for every row.

The bakery opens the truck campaign. Crash and ladder remain in slots 2 and 3 so existing saves keep their original sequence. Both campaigns retain easy and hard modes. The extra vehicles share harbor courses. Preview and live addresses have independent browser storage.

[Family guide](GO-CREW-2.md) · [Test methods](VERIFICATION.md) · [Automated checks](https://github.com/ajschaye/go-crew-game/actions?query=branch%3Amain)

## Truck · 1–28

| ID | Request | Status | Scope or remaining work | Source |
|---|---|---|---|---|
| 1 | NY proportions | Present | Six-wheel red and white engine with clear-coated panels, glass, grille and mirrors. | [vehicles.py](../art/vehicles.py), [assets.ts](../src/assets.ts) |
| 2 | Glossy red paint | Present | Six-wheel red and white engine with clear-coated panels, glass, grille and mirrors. | [vehicles.py](../art/vehicles.py), [assets.ts](../src/assets.ts) |
| 3 | Chrome bumpers mirrors and trim | Present | Six-wheel red and white engine with clear-coated panels, glass, grille and mirrors. | [vehicles.py](../art/vehicles.py), [assets.ts](../src/assets.ts) |
| 4 | Diamond plate | Present | Diamond tread tiles add raised ridges and metallic highlights to the front and rear steps. | [cab.ts](../src/cab.ts), [vehicles.ts](../src/vehicles.ts), [streetCall.ts](../src/streetCall.ts) |
| 5 | Tread rims and nuts | Present | Cab step, bolted hubs and raised rotating rubber tread. Speed mode omits extra tread. | [vehicles.py](../art/vehicles.py), [vehicles.ts](../src/vehicles.ts), [motion.ts](../src/motion.ts) |
| 6 | Headlights brakes and turns | Present | Rear brake and amber signals, roof lamps and safety chevrons. The reduced-flash setting keeps lamps steady. | [motion.ts](../src/motion.ts), [vehicles.ts](../src/vehicles.ts), [vehicles.py](../art/vehicles.py) |
| 7 | LED bars | Present | Rear brake and amber signals, roof lamps and safety chevrons. The reduced-flash setting keeps lamps steady. | [motion.ts](../src/motion.ts), [vehicles.ts](../src/vehicles.ts), [vehicles.py](../art/vehicles.py) |
| 8 | Reflective safety markings | Present | Cab and rear safety colors respond to camera angle. A shader brightens the rear red panels and yellow markings. | [assets.ts](../src/assets.ts), [models.ts](../src/models.ts) |
| 9 | Hoses valves gauges equipment | Present | The pump panel, mounted gear and numbered rear sign accompany the cab and dashboard views. | [vehicles.py](../art/vehicles.py), [vehicles.ts](../src/vehicles.ts), [motion.ts](../src/motion.ts) |
| 10 | Cab wheel seats dash | Present | Climb in at the fire station. Turn toward the other seat with Look around. The wheel and gauge respond while driving. | [vehicles.ts](../src/vehicles.ts), [cab.ts](../src/cab.ts), [expedition.ts](../src/expedition.ts) |
| 11 | Cab crew | Present | A seated partner waves beside the child in the station. Exterior windows still use shallow figures. | [expedition.ts](../src/expedition.ts), [person.ts](../src/person.ts), [vehicles.ts](../src/vehicles.ts) |
| 12 | Logo lettering and number | Present | The pump panel, mounted gear and numbered rear sign accompany the cab and dashboard views. | [vehicles.py](../art/vehicles.py), [vehicles.ts](../src/vehicles.ts), [motion.ts](../src/motion.ts) |
| 13 | Front wheel steering | Present | Wheel pivots use steering and travel distance. Speed, braking and lateral velocity drive pitch and roll. | [motion.ts](../src/motion.ts) |
| 14 | Wheel speed | Present | Wheel pivots use steering and travel distance. Speed, braking and lateral velocity drive pitch and roll. | [motion.ts](../src/motion.ts) |
| 15 | Suspension | Present | Each tire samples the crosswalk and road repair. The body eases into pitch, roll and bounce. | [motion.ts](../src/motion.ts), [road.ts](../src/road.ts), [upgrade.test.ts](../tests/upgrade.test.ts) |
| 16 | Lean | Present | Wheel pivots use steering and travel distance. Speed, braking and lateral velocity drive pitch and roll. | [motion.ts](../src/motion.ts) |
| 17 | Brake dip | Present | Wheel pivots use steering and travel distance. Speed, braking and lateral velocity drive pitch and roll. | [motion.ts](../src/motion.ts) |
| 18 | Acceleration weight | Present | Acceleration and braking limits, a curb approach and a damped chase camera. | [drive.ts](../src/drive.ts), [scene.ts](../src/scene.ts) |
| 19 | Emergency parking | Present | Over the last 26 m the engine brakes, steers and eases to a curb, checking for pulled-over traffic. | [scene.ts](../src/scene.ts), [drive.ts](../src/drive.ts), [motion.ts](../src/motion.ts) |
| 20 | Chase camera | Present | Acceleration and braking limits, a curb approach and a damped chase camera. | [drive.ts](../src/drive.ts), [scene.ts](../src/scene.ts) |
| 21 | Light spill | Present | Red and blue lights reach nearby walls and vehicles. Speed mode limits moving lights. | [motion.ts](../src/motion.ts), [streetCall.ts](../src/streetCall.ts) |
| 22 | Shutter and tools | Present | Open the side shutter, take equipment and follow the extending supports, rails and bucket. | [streetCall.ts](../src/streetCall.ts), [incident.ts](../src/incident.ts), [ladder.ts](../src/ladder.ts) |
| 23 | Stabilizers | Present | Open the side shutter, take equipment and follow the extending supports, rails and bucket. | [streetCall.ts](../src/streetCall.ts), [incident.ts](../src/incident.ts), [ladder.ts](../src/ladder.ts) |
| 24 | Ladder mechanisms | Present | Open the side shutter, take equipment and follow the extending supports, rails and bucket. | [streetCall.ts](../src/streetCall.ts), [incident.ts](../src/incident.ts), [ladder.ts](../src/ladder.ts) |
| 25 | Pump controls | Present | On later calls, hook up the supply, start the pump and watch the flexible attack line pressurize. | [bonus.ts](../src/bonus.ts), [hose.ts](../src/hose.ts), [arrival.ts](../src/arrival.ts), [equipment.ts](../src/equipment.ts) |
| 26 | Hose unroll and pressure | Present | On later calls, hook up the supply, start the pump and watch the flexible attack line pressurize. | [bonus.ts](../src/bonus.ts), [hose.ts](../src/hose.ts), [arrival.ts](../src/arrival.ts), [equipment.ts](../src/equipment.ts) |
| 27 | Air horn | Present | Tap Horn on the drive. In rain, try View to see the wiper. | [play.ts](../src/play.ts), [motion.ts](../src/motion.ts), [vehicles.ts](../src/vehicles.ts) |
| 28 | Wipers | Present | Tap Horn on the drive. In rain, try View to see the wiper. | [play.ts](../src/play.ts), [motion.ts](../src/motion.ts), [vehicles.ts](../src/vehicles.ts) |

## City · 29–57

| ID | Request | Status | Scope or remaining work | Source |
|---|---|---|---|---|
| 29 | Brownstones | Present | Brick fronts have stepped entries, trim, projecting windows, fabric, tables and lamps. Distant buildings use simpler surfaces. | [blocks.ts](../src/blocks.ts), [places.ts](../src/places.ts) |
| 30 | Midtown towers | Present | Compare the stoops, park, Midtown, elevated train, river edge, depots and bridge on levels 1 and 4 through 10. | [places.ts](../src/places.ts), [avenue.ts](../src/avenue.ts), [district.ts](../src/district.ts) |
| 31 | Shopping streets | Present | The shopping blocks add goods, display shelves, shoppers, awnings and shop lettering. | [blocks.ts](../src/blocks.ts), [places.ts](../src/places.ts) |
| 32 | Waterfront | Present | Compare the stoops, park, Midtown, elevated train, river edge, depots and bridge on levels 1 and 4 through 10. | [places.ts](../src/places.ts), [avenue.ts](../src/avenue.ts), [district.ts](../src/district.ts) |
| 33 | Warehouse blocks | Present | Compare the stoops, park, Midtown, elevated train, river edge, depots and bridge on levels 1 and 4 through 10. | [places.ts](../src/places.ts), [avenue.ts](../src/avenue.ts), [district.ts](../src/district.ts) |
| 34 | Park avenues | Present | Compare the stoops, park, Midtown, elevated train, river edge, depots and bridge on levels 1 and 4 through 10. | [places.ts](../src/places.ts), [avenue.ts](../src/avenue.ts), [district.ts](../src/district.ts) |
| 35 | Bridges tunnels elevated tracks | Present | The Harbor Tunnel on routes 6 and 10 adds an enclosed road with lighting and timed echoes. The bridge and elevated railway remain. | [blocks.ts](../src/blocks.ts), [district.ts](../src/district.ts), [road.ts](../src/road.ts), [play.ts](../src/play.ts) |
| 36 | Level layouts | Present | The route curves through several districts. Cars, tanks, the truck and camera follow the same bend. Four-lane safety calculations stay in road coordinates. Calm keeps roads straight. | [avenue.ts](../src/avenue.ts), [places.ts](../src/places.ts), [scene.ts](../src/scene.ts) |
| 37 | Storefront variety | Present | Eight shop sign choices, awnings, rooftop tanks and metal escape platforms. | [places.ts](../src/places.ts), [district.ts](../src/district.ts) |
| 38 | Coffee bakery pizza toys | Present | Eight shop sign choices, awnings, rooftop tanks and metal escape platforms. | [places.ts](../src/places.ts), [district.ts](../src/district.ts) |
| 39 | Water towers | Present | Eight shop sign choices, awnings, rooftop tanks and metal escape platforms. | [places.ts](../src/places.ts), [district.ts](../src/district.ts) |
| 40 | Fire escapes | Present | Eight shop sign choices, awnings, rooftop tanks and metal escape platforms. | [places.ts](../src/places.ts), [district.ts](../src/district.ts) |
| 41 | Vent steam | Present | Steam, scaffolds, drainage grates, road patches, crosswalks, street numbers, kiosks, carts and benches. | [district.ts](../src/district.ts), [avenue.ts](../src/avenue.ts), [places.ts](../src/places.ts) |
| 42 | Scaffolds | Present | Steam, scaffolds, drainage grates, road patches, crosswalks, street numbers, kiosks, carts and benches. | [district.ts](../src/district.ts), [avenue.ts](../src/avenue.ts), [places.ts](../src/places.ts) |
| 43 | Drains manholes curbs | Present | Steam, scaffolds, drainage grates, road patches, crosswalks, street numbers, kiosks, carts and benches. | [district.ts](../src/district.ts), [avenue.ts](../src/avenue.ts), [places.ts](../src/places.ts) |
| 44 | Repairs and wear | Present | Short and chipped paint sections break up the lane stripes alongside the repairs and road cracks. | [places.ts](../src/places.ts), [road.ts](../src/road.ts) |
| 45 | Signs markings | Present | Steam, scaffolds, drainage grates, road patches, crosswalks, street numbers, kiosks, carts and benches. | [district.ts](../src/district.ts), [avenue.ts](../src/avenue.ts), [places.ts](../src/places.ts) |
| 46 | Stands carts furniture | Present | Steam, scaffolds, drainage grates, road patches, crosswalks, street numbers, kiosks, carts and benches. | [district.ts](../src/district.ts), [avenue.ts](../src/avenue.ts), [places.ts](../src/places.ts) |
| 47 | Plant diversity | Present | Street trees, park plantings and lit apartment panels with curtains and silhouettes. | [places.ts](../src/places.ts), [avenue.ts](../src/avenue.ts) |
| 48 | Curtains silhouettes and lights | Present | Brick fronts have stepped entries, trim, projecting windows, fabric, tables and lamps. Distant buildings use simpler surfaces. | [blocks.ts](../src/blocks.ts), [places.ts](../src/places.ts) |
| 49 | Walkers | Present | The moving walker and dog stay on the sidewalk. Pass the bus shelter to see the waiting crowd. | [district.ts](../src/district.ts), [avenue.ts](../src/avenue.ts) |
| 50 | Dog walks | Present | The moving walker and dog stay on the sidewalk. Pass the bus shelter to see the waiting crowd. | [district.ts](../src/district.ts), [avenue.ts](../src/avenue.ts) |
| 51 | Bus queues | Present | The moving walker and dog stay on the sidewalk. Pass the bus shelter to see the waiting crowd. | [district.ts](../src/district.ts), [avenue.ts](../src/avenue.ts) |
| 52 | Waving pedestrians | Present | The moving walker and dog stay on the sidewalk. Pass the bus shelter to see the waiting crowd. | [district.ts](../src/district.ts), [avenue.ts](../src/avenue.ts) |
| 53 | Birds | Present | Moving gull, waving flag and falling leaves in Fall. | [avenue.ts](../src/avenue.ts), [district.ts](../src/district.ts) |
| 54 | Wind flags | Present | Moving gull, waving flag and falling leaves in Fall. | [avenue.ts](../src/avenue.ts), [district.ts](../src/district.ts) |
| 55 | Leaves | Present | Moving gull, waving flag and falling leaves in Fall. | [avenue.ts](../src/avenue.ts), [district.ts](../src/district.ts) |
| 56 | Onlookers | Present | Onlookers remain away from the work area. Side traffic crosses before the truck reaches the intersection. | [streetCall.ts](../src/streetCall.ts), [avenue.ts](../src/avenue.ts) |
| 57 | Cross traffic | Present | Some crossing taxis drive through and others round a corner into the curb lane. The route stays clear for the child. | [avenue.ts](../src/avenue.ts), [traffic.ts](../src/traffic.ts) |

## Traffic · 58–74

| ID | Request | Status | Scope or remaining work | Source |
|---|---|---|---|---|
| 58 | Taxi roof signs | Present | Taxi, bus, van, sedan, SUV, open bed, construction and cargo variants. Parked cars are scenery. | [vehicles.py](../art/vehicles.py), [models.ts](../src/models.ts), [district.ts](../src/district.ts), [avenue.ts](../src/avenue.ts) |
| 59 | City buses | Present | Taxi, bus, van, sedan, SUV, open bed, construction and cargo variants. Parked cars are scenery. | [vehicles.py](../art/vehicles.py), [models.ts](../src/models.ts), [district.ts](../src/district.ts), [avenue.ts](../src/avenue.ts) |
| 60 | Vans and box trucks | Present | Taxi, bus, van, sedan, SUV, open bed, construction and cargo variants. Parked cars are scenery. | [vehicles.py](../art/vehicles.py), [models.ts](../src/models.ts), [district.ts](../src/district.ts), [avenue.ts](../src/avenue.ts) |
| 61 | School buses | Present | Taxi, bus, van, sedan, SUV, open bed, construction and cargo variants. Parked cars are scenery. | [vehicles.py](../art/vehicles.py), [models.ts](../src/models.ts), [district.ts](../src/district.ts), [avenue.ts](../src/avenue.ts) |
| 62 | SUV pickup cars | Present | Taxi, bus, van, sedan, SUV, open bed, construction and cargo variants. Parked cars are scenery. | [vehicles.py](../art/vehicles.py), [models.ts](../src/models.ts), [district.ts](../src/district.ts), [avenue.ts](../src/avenue.ts) |
| 63 | Construction vehicles | Present | Taxi, bus, van, sedan, SUV, open bed, construction and cargo variants. Parked cars are scenery. | [vehicles.py](../art/vehicles.py), [models.ts](../src/models.ts), [district.ts](../src/district.ts), [avenue.ts](../src/avenue.ts) |
| 64 | Curb parking | Present | Taxi, bus, van, sedan, SUV, open bed, construction and cargo variants. Parked cars are scenery. | [vehicles.py](../art/vehicles.py), [models.ts](../src/models.ts), [district.ts](../src/district.ts), [avenue.ts](../src/avenue.ts) |
| 65 | Turn signals | Present | Indicators and brake lights use the turn schedule. Drivers vary the start and length of a move. | [avenue.ts](../src/avenue.ts), [traffic.ts](../src/traffic.ts) |
| 66 | Brake signals | Present | Brake lamps illuminate before drivers slow to a stop by the curb. Flight traffic keeps moving. | [avenue.ts](../src/avenue.ts), [traffic.ts](../src/traffic.ts), [upgrade.test.ts](../tests/upgrade.test.ts) |
| 67 | Pull over variation | Present | Indicators and brake lights use the turn schedule. Drivers vary the start and length of a move. | [avenue.ts](../src/avenue.ts), [traffic.ts](../src/traffic.ts) |
| 68 | Hesitation | Present | Indicators and brake lights use the turn schedule. Drivers vary the start and length of a move. | [avenue.ts](../src/avenue.ts), [traffic.ts](../src/traffic.ts) |
| 69 | Signal response | Present | Through cars wait at selected red lights and regain their route as the truck approaches. Air traffic never waits for a road signal. | [traffic.ts](../src/traffic.ts), [blocks.ts](../src/blocks.ts), [avenue.ts](../src/avenue.ts), [followup.test.ts](../tests/followup.test.ts) |
| 70 | Emergency corridor | Present | Crossings and yields follow the approaching truck. Lane changes use a smooth curve and each row leaves a safe lane. | [traffic.ts](../src/traffic.ts), [avenue.ts](../src/avenue.ts), [scene.ts](../src/scene.ts) |
| 71 | Steering animation | Present | Some crossing taxis drive through and others round a corner into the curb lane. The route stays clear for the child. | [avenue.ts](../src/avenue.ts), [traffic.ts](../src/traffic.ts) |
| 72 | Road curves | Present | The route curves through several districts. Cars, tanks, the truck and camera follow the same bend. Four-lane safety calculations stay in road coordinates. Calm keeps roads straight. | [avenue.ts](../src/avenue.ts), [places.ts](../src/places.ts), [scene.ts](../src/scene.ts) |
| 73 | Advance warnings | Present | An approaching conflict in the current lane shows a warning. Contact gives a sound and brief jolt unless motion is reduced. | [play.ts](../src/play.ts), [scene.ts](../src/scene.ts), [audio.ts](../src/audio.ts) |
| 74 | Impact feedback | Present | An approaching conflict in the current lane shows a warning. Contact gives a sound and brief jolt unless motion is reduced. | [play.ts](../src/play.ts), [scene.ts](../src/scene.ts), [audio.ts](../src/audio.ts) |

## Fire · 75–102

| ID | Request | Status | Scope or remaining work | Source |
|---|---|---|---|---|
| 75 | Varied flames | Present | Seeded flame motion, window glow, smoke, sparks and light intensity tied to remaining heat. | [fireground.ts](../src/fireground.ts), [effects.ts](../src/effects.ts) |
| 76 | Fire inside windows | Present | Recessed openings contain room details behind flames. Warehouse and rooftop structures distinguish the later incidents. | [fireground.ts](../src/fireground.ts), [job.ts](../src/job.ts) |
| 77 | Wind smoke | Present | Seeded flame motion, window glow, smoke, sparks and light intensity tied to remaining heat. | [fireground.ts](../src/fireground.ts), [effects.ts](../src/effects.ts) |
| 78 | Smoke density | Present | Seeded flame motion, window glow, smoke, sparks and light intensity tied to remaining heat. | [fireground.ts](../src/fireground.ts), [effects.ts](../src/effects.ts) |
| 79 | Glow | Present | Seeded flame motion, window glow, smoke, sparks and light intensity tied to remaining heat. | [fireground.ts](../src/fireground.ts), [effects.ts](../src/effects.ts) |
| 80 | Embers | Present | Seeded flame motion, window glow, smoke, sparks and light intensity tied to remaining heat. | [fireground.ts](../src/fireground.ts), [effects.ts](../src/effects.ts) |
| 81 | Shrinking flames | Present | Water reduces flame life and leaves a steaming, blackened window. | [incident.ts](../src/incident.ts), [fireground.ts](../src/fireground.ts), [job.ts](../src/job.ts) |
| 82 | Steam | Present | Water reduces flame life and leaves a steaming, blackened window. | [incident.ts](../src/incident.ts), [fireground.ts](../src/fireground.ts), [job.ts](../src/job.ts) |
| 83 | Scorch marks | Present | Water reduces flame life and leaves a steaming, blackened window. | [incident.ts](../src/incident.ts), [fireground.ts](../src/fireground.ts), [job.ts](../src/job.ts) |
| 84 | Controlled spread | Present | A later hard fire can add one target after eight seconds. Location varies by level. | [job.ts](../src/job.ts), [fireground.ts](../src/fireground.ts), [upgrade.test.ts](../tests/upgrade.test.ts) |
| 85 | Different fire locations | Present | Recessed openings contain room details behind flames. Warehouse and rooftop structures distinguish the later incidents. | [fireground.ts](../src/fireground.ts), [job.ts](../src/job.ts) |
| 86 | Continuous stream | Present | Curved spray, fine droplets, impact water, runoff, pressure and wet ground. | [effects.ts](../src/effects.ts), [hose.ts](../src/hose.ts), [incident.ts](../src/incident.ts), [arrival.ts](../src/arrival.ts), [equipment.ts](../src/equipment.ts) |
| 87 | Gravity | Present | Curved spray, fine droplets, impact water, runoff, pressure and wet ground. | [effects.ts](../src/effects.ts), [hose.ts](../src/hose.ts), [incident.ts](../src/incident.ts), [arrival.ts](../src/arrival.ts), [equipment.ts](../src/equipment.ts) |
| 88 | Mist | Present | Curved spray, fine droplets, impact water, runoff, pressure and wet ground. | [effects.ts](../src/effects.ts), [hose.ts](../src/hose.ts), [incident.ts](../src/incident.ts), [arrival.ts](../src/arrival.ts), [equipment.ts](../src/equipment.ts) |
| 89 | Splash | Present | Curved spray, fine droplets, impact water, runoff, pressure and wet ground. | [effects.ts](../src/effects.ts), [hose.ts](../src/hose.ts), [incident.ts](../src/incident.ts), [arrival.ts](../src/arrival.ts), [equipment.ts](../src/equipment.ts) |
| 90 | Runoff | Present | Curved spray, fine droplets, impact water, runoff, pressure and wet ground. | [effects.ts](../src/effects.ts), [hose.ts](../src/hose.ts), [incident.ts](../src/incident.ts), [arrival.ts](../src/arrival.ts), [equipment.ts](../src/equipment.ts) |
| 91 | Puddles | Present | Curved spray, fine droplets, impact water, runoff, pressure and wet ground. | [effects.ts](../src/effects.ts), [hose.ts](../src/hose.ts), [incident.ts](../src/incident.ts), [arrival.ts](../src/arrival.ts), [equipment.ts](../src/equipment.ts) |
| 92 | Pressure ramp | Present | The hose geometry and stream gain pressure while water flows. Flow eases down on release. | [arrival.ts](../src/arrival.ts), [hose.ts](../src/hose.ts), [effects.ts](../src/effects.ts), [equipment.ts](../src/equipment.ts) |
| 93 | Finger targeting | Present | Easier spray radius on easy, nozzle motion under load and a check when a flame goes out. | [job.ts](../src/job.ts), [arrival.ts](../src/arrival.ts), [incident.ts](../src/incident.ts) |
| 94 | Nozzle recoil | Present | Easier spray radius on easy, nozzle motion under load and a check when a flame goes out. | [job.ts](../src/job.ts), [arrival.ts](../src/arrival.ts), [incident.ts](../src/incident.ts), [equipment.ts](../src/equipment.ts) |
| 95 | Extinguish cue | Present | Easier spray radius on easy, nozzle motion under load and a check when a flame goes out. | [job.ts](../src/job.ts), [arrival.ts](../src/arrival.ts), [incident.ts](../src/incident.ts) |
| 96 | Hydrant hookup | Present | The compartment, hydrant, pump and air tank appear at the relevant steps. Early calls automate the supply. | [bonus.ts](../src/bonus.ts), [streetCall.ts](../src/streetCall.ts), [arrival.ts](../src/arrival.ts), [equipment.ts](../src/equipment.ts) |
| 97 | Equipment removal | Present | Open the shutter. The selected gear lifts from the shelf toward the firefighter’s hand. The cutters stay with the hand for the crash job. | [streetCall.ts](../src/streetCall.ts), [equipment.ts](../src/equipment.ts) |
| 98 | Partner pump | Present | The partner walks to the pump and uses both hands to turn the brass fitting as the child gets the hose. | [partner.ts](../src/partner.ts), [expression.ts](../src/expression.ts), [equipment.ts](../src/equipment.ts) |
| 99 | Protective gear | Present | The compartment, hydrant, pump and air tank appear at the relevant steps. Early calls automate the supply. | [bonus.ts](../src/bonus.ts), [streetCall.ts](../src/streetCall.ts), [arrival.ts](../src/arrival.ts), [equipment.ts](../src/equipment.ts) |
| 100 | Second hose | Present | A second line helps on easy. Inspect windows on later calls and hear thanks before the award. | [fireground.ts](../src/fireground.ts), [bonus.ts](../src/bonus.ts), [play.ts](../src/play.ts), [partner.ts](../src/partner.ts) |
| 101 | Final inspection | Present | Later fires end with a window check. Hard fires from level 7 require separate shop, apartment and roof checks. | [bonus.ts](../src/bonus.ts), [upgrade.spec.ts](../e2e/upgrade.spec.ts) |
| 102 | Celebration | Present | A second line helps on easy. Inspect windows on later calls and hear thanks before the award. | [fireground.ts](../src/fireground.ts), [bonus.ts](../src/bonus.ts), [play.ts](../src/play.ts) |

## Ladder · 103–116

| ID | Request | Status | Scope or remaining work | Source |
|---|---|---|---|---|
| 103 | Preview stranded person | Present | A woman waves from the balcony during approach. A local English speech voice can announce her call. | [places.ts](../src/places.ts), [play.ts](../src/play.ts) |
| 104 | Wave and call | Present | A person waves before arrival. The balcony call and the rescue dialogue are stored locally. | [places.ts](../src/places.ts), [play.ts](../src/play.ts), [phrases.ts](../src/phrases.ts) |
| 105 | Outriggers | Present | Stabilizers and lifting mechanism run with the bucket action. The partner works the controls. | [ladder.ts](../src/ladder.ts), [incident.ts](../src/incident.ts), [arrival.ts](../src/arrival.ts), [play.ts](../src/play.ts), [partner.ts](../src/partner.ts) |
| 106 | Pistons and rails | Present | Stabilizers and lifting mechanism run with the bucket action. The partner works the controls. | [ladder.ts](../src/ladder.ts), [incident.ts](../src/incident.ts), [arrival.ts](../src/arrival.ts), [play.ts](../src/play.ts) |
| 107 | Mechanical sounds | Present | Stabilizers and lifting mechanism run with the bucket action. The partner works the controls. | [ladder.ts](../src/ladder.ts), [incident.ts](../src/incident.ts), [arrival.ts](../src/arrival.ts), [play.ts](../src/play.ts) |
| 108 | Large control | Present | Stabilizers and lifting mechanism run with the bucket action. The partner works the controls. | [ladder.ts](../src/ladder.ts), [incident.ts](../src/incident.ts), [arrival.ts](../src/arrival.ts), [play.ts](../src/play.ts), [partner.ts](../src/partner.ts) |
| 109 | Bucket view | Present | Switch to bucket view, assist boarding and descend to partner care. Longer waits support fast forward. | [rescueCamera.ts](../src/rescueCamera.ts), [arrival.ts](../src/arrival.ts), [expression.ts](../src/expression.ts) |
| 110 | Assisted boarding | Present | Arm targets guide the passenger into the bucket and onto the safety rail. The second firefighter approaches the landing and helps the passenger step down. Hands have a limited reach. | [arrival.ts](../src/arrival.ts), [ladder.ts](../src/ladder.ts), [person.ts](../src/person.ts), [expression.ts](../src/expression.ts) |
| 111 | Rail grip | Present | Arm targets guide the passenger into the bucket and onto the safety rail. The second firefighter approaches the landing and helps the passenger step down. Hands have a limited reach. | [arrival.ts](../src/arrival.ts), [ladder.ts](../src/ladder.ts), [person.ts](../src/person.ts), [expression.ts](../src/expression.ts) |
| 112 | Smooth descent | Present | Switch to bucket view, assist boarding and descend to partner care. Longer waits support fast forward. | [rescueCamera.ts](../src/rescueCamera.ts), [arrival.ts](../src/arrival.ts), [expression.ts](../src/expression.ts) |
| 113 | Ground assistance | Present | Arm targets guide the passenger into the bucket and onto the safety rail. The second firefighter approaches the landing and helps the passenger step down. Hands have a limited reach. | [arrival.ts](../src/arrival.ts), [ladder.ts](../src/ladder.ts), [person.ts](../src/person.ts), [expression.ts](../src/expression.ts) |
| 114 | Balcony variety | Present | Balcony height, rails, awnings and planters vary between calls. | [balconyCall.ts](../src/balconyCall.ts), [job.ts](../src/job.ts) |
| 115 | Pet rescue | Present | Higher hard-mode balconies and a cat call in Special calls. The rescued person thanks the crew. | [balconyCall.ts](../src/balconyCall.ts), [job.ts](../src/job.ts), [base.ts](../src/base.ts) |
| 116 | Reunion or thanks | Present | Higher hard-mode balconies and a cat call in Special calls. The rescued person thanks the crew. | [balconyCall.ts](../src/balconyCall.ts), [job.ts](../src/job.ts), [base.ts](../src/base.ts) |

## Crash · 117–129

| ID | Request | Status | Scope or remaining work | Source |
|---|---|---|---|---|
| 117 | Dented vehicles | Present | Different vehicle pairs, impact locations, dents and angles change the scene. A hinged panel creases as the cutter moves. | [incident.ts](../src/incident.ts), [crashCall.ts](../src/crashCall.ts) |
| 118 | Crumple damage | Present | Different vehicle pairs, impact locations, dents and angles change the scene. A hinged panel creases as the cutter moves. | [incident.ts](../src/incident.ts), [crashCall.ts](../src/crashCall.ts) |
| 119 | Hazards and steam | Present | Deformed car meshes, tilted door, hazard lights, debris and engine steam. | [crashCall.ts](../src/crashCall.ts), [incident.ts](../src/incident.ts) |
| 120 | Cones | Present | Partner drops cones. Cutters, sparks and a hinged panel respond to repeated cuts. | [arrival.ts](../src/arrival.ts), [gear.ts](../src/gear.ts), [crashCall.ts](../src/crashCall.ts), [partner.ts](../src/partner.ts) |
| 121 | Hydraulic cutters | Present | Partner drops cones. Cutters, sparks and a hinged panel respond to repeated cuts. | [arrival.ts](../src/arrival.ts), [gear.ts](../src/gear.ts), [crashCall.ts](../src/crashCall.ts), [equipment.ts](../src/equipment.ts) |
| 122 | Cut animation | Present | Partner drops cones. Cutters, sparks and a hinged panel respond to repeated cuts. | [arrival.ts](../src/arrival.ts), [gear.ts](../src/gear.ts), [crashCall.ts](../src/crashCall.ts), [equipment.ts](../src/equipment.ts) |
| 123 | Bending door | Present | Different vehicle pairs, impact locations, dents and angles change the scene. A hinged panel creases as the cutter moves. | [incident.ts](../src/incident.ts), [crashCall.ts](../src/crashCall.ts) |
| 124 | Passenger reassurance | Present | Reassurance, escort, bandaging, different second vehicles, thanks and a tow truck. Try the storm and family variants. | [crashCall.ts](../src/crashCall.ts), [arrival.ts](../src/arrival.ts), [play.ts](../src/play.ts) |
| 125 | Assisted exit | Present | The crew escorts the passenger away from the car. Arm targets link their hands when close. | [arrival.ts](../src/arrival.ts), [expression.ts](../src/expression.ts), [crashCall.ts](../src/crashCall.ts) |
| 126 | Bandages | Present | Reassurance, escort, bandaging, different second vehicles, thanks and a tow truck. Try the storm and family variants. | [crashCall.ts](../src/crashCall.ts), [arrival.ts](../src/arrival.ts), [play.ts](../src/play.ts), [partner.ts](../src/partner.ts) |
| 127 | Crash variety | Present | Different vehicle pairs, impact locations, dents and angles change the scene. A hinged panel creases as the cutter moves. | [incident.ts](../src/incident.ts), [crashCall.ts](../src/crashCall.ts) |
| 128 | Thanks | Present | Reassurance, escort, bandaging, different second vehicles, thanks and a tow truck. Try the storm and family variants. | [crashCall.ts](../src/crashCall.ts), [arrival.ts](../src/arrival.ts), [play.ts](../src/play.ts) |
| 129 | Tow arrival | Present | Reassurance, escort, bandaging, different second vehicles, thanks and a tow truck. Try the storm and family variants. | [crashCall.ts](../src/crashCall.ts), [arrival.ts](../src/arrival.ts), [play.ts](../src/play.ts) |

## Airplane · 130–157

| ID | Request | Status | Scope or remaining work | Source |
|---|---|---|---|---|
| 130 | Aircraft proportions | Present | White twin-engine airliner, cabin and cockpit glazing, modeled people and selectable trim. | [vehicles.py](../art/vehicles.py), [assets.ts](../src/assets.ts), [crew.ts](../src/crew.ts) |
| 131 | Paint and livery | Present | White twin-engine airliner, cabin and cockpit glazing, modeled people and selectable trim. | [vehicles.py](../art/vehicles.py), [assets.ts](../src/assets.ts), [crew.ts](../src/crew.ts) |
| 132 | Cockpit pilots | Present | Cockpit views include a 3D flight deck and pilot. Cabin exploration has four seated riders. Exterior windows use lighter passenger details at flying distance. | [walkabout.ts](../src/walkabout.ts), [expedition.ts](../src/expedition.ts), [cab.ts](../src/cab.ts), [airfield.ts](../src/airfield.ts) |
| 133 | Passengers | Present | Cockpit views include a 3D flight deck and pilot. Cabin exploration has four seated riders. Exterior windows use lighter passenger details at flying distance. | [walkabout.ts](../src/walkabout.ts), [expedition.ts](../src/expedition.ts), [cab.ts](../src/cab.ts), [airfield.ts](../src/airfield.ts) |
| 134 | Turbines | Present | The fan pivots, tips, beacon, landing lamps and control surfaces respond to travel, altitude or bank. | [motion.ts](../src/motion.ts), [vehicles.ts](../src/vehicles.ts) |
| 135 | Navigation lights | Present | The fan pivots, tips, beacon, landing lamps and control surfaces respond to travel, altitude or bank. | [motion.ts](../src/motion.ts), [vehicles.ts](../src/vehicles.ts) |
| 136 | Anti-collision lights | Present | The fan pivots, tips, beacon, landing lamps and control surfaces respond to travel, altitude or bank. | [motion.ts](../src/motion.ts), [vehicles.ts](../src/vehicles.ts) |
| 137 | Landing lights | Present | The fan pivots, tips, beacon, landing lamps and control surfaces respond to travel, altitude or bank. | [motion.ts](../src/motion.ts), [vehicles.ts](../src/vehicles.ts) |
| 138 | Flaps | Present | The fan pivots, tips, beacon, landing lamps and control surfaces respond to travel, altitude or bank. | [motion.ts](../src/motion.ts), [vehicles.ts](../src/vehicles.ts) |
| 139 | Ailerons | Present | The fan pivots, tips, beacon, landing lamps and control surfaces respond to travel, altitude or bank. | [motion.ts](../src/motion.ts), [vehicles.ts](../src/vehicles.ts) |
| 140 | Gear | Present | Animated gear and covers, with a vertex deformation on the outboard wing. | [motion.ts](../src/motion.ts), [vehicles.ts](../src/vehicles.ts) |
| 141 | Gear doors | Present | Animated gear and covers, with a vertex deformation on the outboard wing. | [motion.ts](../src/motion.ts), [vehicles.ts](../src/vehicles.ts) |
| 142 | Wing flex | Present | Animated gear and covers, with a vertex deformation on the outboard wing. | [motion.ts](../src/motion.ts), [vehicles.ts](../src/vehicles.ts) |
| 143 | Airport departure | Present | The tug follows the nose gear, pulls clear and the plane taxis to the runway. A landing turn and separate gate scene keep boarding short. | [vehicles.ts](../src/vehicles.ts), [scene.ts](../src/scene.ts), [groundOps.ts](../src/groundOps.ts) |
| 144 | Pushback | Present | The tug follows the nose gear, pulls clear and the plane taxis to the runway. A landing turn and separate gate scene keep boarding short. | [vehicles.ts](../src/vehicles.ts), [scene.ts](../src/scene.ts), [groundOps.ts](../src/groundOps.ts) |
| 145 | Taxi out | Present | The tug follows the nose gear, pulls clear at walking pace and the plane taxis to the runway. A landing turn and separate gate scene keep boarding short. | [vehicles.ts](../src/vehicles.ts), [scene.ts](../src/scene.ts), [groundOps.ts](../src/groundOps.ts) |
| 146 | Takeoff spool | Present | Automated roll-back, taxi turn, runway acceleration and pitch into the climb. | [scene.ts](../src/scene.ts), [vehicles.ts](../src/vehicles.ts), [places.ts](../src/places.ts) |
| 147 | Rotation and climb | Present | Automated roll-back, taxi turn, runway acceleration and pitch into the climb. | [scene.ts](../src/scene.ts), [vehicles.ts](../src/vehicles.ts), [places.ts](../src/places.ts) |
| 148 | Bank | Present | Filtered bank, light buffeting and translucent cloud passes above the runway. | [motion.ts](../src/motion.ts), [places.ts](../src/places.ts) |
| 149 | Turbulence | Present | Filtered bank, light buffeting and translucent cloud passes above the runway. | [motion.ts](../src/motion.ts), [places.ts](../src/places.ts) |
| 150 | Cloud passages | Present | Filtered bank, light buffeting and translucent cloud passes above the runway. | [motion.ts](../src/motion.ts), [places.ts](../src/places.ts) |
| 151 | Descent | Present | Altitude, gear, alignment and ground roll are automatic. Smoke, spoilers and sound mark touchdown. | [vehicles.ts](../src/vehicles.ts), [motion.ts](../src/motion.ts), [scene.ts](../src/scene.ts) |
| 152 | Gear extension | Present | Altitude, gear, alignment and ground roll are automatic. Smoke, spoilers and sound mark touchdown. | [vehicles.ts](../src/vehicles.ts), [motion.ts](../src/motion.ts), [scene.ts](../src/scene.ts) |
| 153 | Alignment | Present | Altitude, gear, alignment and ground roll are automatic. Smoke, spoilers and sound mark touchdown. | [vehicles.ts](../src/vehicles.ts), [motion.ts](../src/motion.ts), [scene.ts](../src/scene.ts) |
| 154 | Smoke at touchdown | Present | Altitude, gear, alignment and ground roll are automatic. Smoke, spoilers and sound mark touchdown. | [vehicles.ts](../src/vehicles.ts), [motion.ts](../src/motion.ts), [scene.ts](../src/scene.ts) |
| 155 | Spoilers | Present | Altitude, gear, alignment and ground roll are automatic. Smoke, spoilers and sound mark touchdown. | [vehicles.ts](../src/vehicles.ts), [motion.ts](../src/motion.ts), [scene.ts](../src/scene.ts) |
| 156 | Reverse thrust | Present | After touchdown, engine sleeves slide back, the landing sound plays and the plane slows automatically. | [vehicles.ts](../src/vehicles.ts), [drive.ts](../src/drive.ts), [audio.ts](../src/audio.ts) |
| 157 | Taxi to gate | Present | The tug follows the nose gear, pulls clear and the plane taxis to the runway. A landing turn and separate gate scene keep boarding short. | [vehicles.ts](../src/vehicles.ts), [scene.ts](../src/scene.ts), [groundOps.ts](../src/groundOps.ts) |

## Flight world · 158–175

| ID | Request | Status | Scope or remaining work | Source |
|---|---|---|---|---|
| 158 | Countryside | Present | Field tiles, rounded hills, rivers and lakes, coastal sand, wooded slopes and islands. | [district.ts](../src/district.ts), [discovery.ts](../src/discovery.ts), [places.ts](../src/places.ts) |
| 159 | Rivers lakes | Present | Field tiles, rounded hills, rivers and lakes, coastal sand, wooded slopes and islands. | [district.ts](../src/district.ts), [discovery.ts](../src/discovery.ts), [places.ts](../src/places.ts) |
| 160 | Beaches | Present | Field tiles, rounded hills, rivers and lakes, coastal sand, wooded slopes and islands. | [district.ts](../src/district.ts), [discovery.ts](../src/discovery.ts), [places.ts](../src/places.ts) |
| 161 | Mountains | Present | Field tiles, rounded hills, rivers and lakes, coastal sand, wooded slopes and islands. | [district.ts](../src/district.ts), [discovery.ts](../src/discovery.ts), [places.ts](../src/places.ts) |
| 162 | Forests | Present | Field tiles, rounded hills, rivers and lakes, coastal sand, wooded slopes and islands. | [district.ts](../src/district.ts), [discovery.ts](../src/discovery.ts), [places.ts](../src/places.ts) |
| 163 | Islands | Present | Field tiles, rounded hills, rivers and lakes, coastal sand, wooded slopes and islands. | [district.ts](../src/district.ts), [discovery.ts](../src/discovery.ts), [places.ts](../src/places.ts) |
| 164 | Skyline | Present | Skyline blocks, mountain caps and an ochre dune section on the final cross-country flight. | [district.ts](../src/district.ts), [discovery.ts](../src/discovery.ts) |
| 165 | Snow peaks | Present | Skyline blocks, mountain caps and an ochre dune section on the final cross-country flight. | [district.ts](../src/district.ts), [discovery.ts](../src/discovery.ts) |
| 166 | Desert | Present | Three consecutive tiles on the summer cross-country route have dunes, mesas and cacti. Look for lighthouses, step towers, pyramids or twin silos on different flights. | [discovery.ts](../src/discovery.ts), [district.ts](../src/district.ts), [places.ts](../src/places.ts) |
| 167 | Highway traffic | Present | Look down for highway traffic, moving trains, boats, bridge towers and wind turbines. | [discovery.ts](../src/discovery.ts), [district.ts](../src/district.ts) |
| 168 | Rail traffic | Present | Look down for highway traffic, moving trains, boats, bridge towers and wind turbines. | [discovery.ts](../src/discovery.ts), [district.ts](../src/district.ts) |
| 169 | Boats | Present | Look down for highway traffic, moving trains, boats, bridge towers and wind turbines. | [discovery.ts](../src/discovery.ts), [district.ts](../src/district.ts) |
| 170 | River bridges | Present | Look down for highway traffic, moving trains, boats, bridge towers and wind turbines. | [discovery.ts](../src/discovery.ts), [district.ts](../src/district.ts) |
| 171 | Wind farms | Present | Look down for highway traffic, moving trains, boats, bridge towers and wind turbines. | [discovery.ts](../src/discovery.ts), [district.ts](../src/district.ts) |
| 172 | Landmarks | Present | Three consecutive tiles on the summer cross-country route have dunes, mesas and cacti. Look for lighthouses, step towers, pyramids or twin silos on different flights. | [discovery.ts](../src/discovery.ts), [district.ts](../src/district.ts), [places.ts](../src/places.ts) |
| 173 | Elevation | Present | Periodic terrain varies in height across the outer fields and joins at tile boundaries. The airport and central corridor stay level. | [places.ts](../src/places.ts), [district.ts](../src/district.ts) |
| 174 | Cloud shadow | Present | Cloud banks drift with the weather. Selected clouds cast moving copies of their silhouettes on the ground. | [places.ts](../src/places.ts) |
| 175 | Atmospheric depth | Present | Whales, balloon festival, rotating landmarks, cloud shade and weather-dependent haze. | [discovery.ts](../src/discovery.ts), [district.ts](../src/district.ts), [sky.ts](../src/sky.ts) |

## Airport · 176–204

| ID | Request | Status | Scope or remaining work | Source |
|---|---|---|---|---|
| 176 | Distinct designs | Present | Regional, island, alpine and large hub scenery, terminal gates and a rotating radar. | [groundOps.ts](../src/groundOps.ts), [airfield.ts](../src/airfield.ts) |
| 177 | Regional | Present | Regional airports have a smaller apron. Hubs add gates, extra terminal wings, parked planes and boarding bridges. | [airfield.ts](../src/airfield.ts), [groundOps.ts](../src/groundOps.ts) |
| 178 | International | Present | Regional airports have a smaller apron. Hubs add gates, extra terminal wings, parked planes and boarding bridges. | [airfield.ts](../src/airfield.ts), [groundOps.ts](../src/groundOps.ts) |
| 179 | Coast and mountains | Present | Regional, island, alpine and large hub scenery, terminal gates and a rotating radar. | [groundOps.ts](../src/groundOps.ts), [airfield.ts](../src/airfield.ts) |
| 180 | Towers | Present | Regional, island, alpine and large hub scenery, terminal gates and a rotating radar. | [groundOps.ts](../src/groundOps.ts), [airfield.ts](../src/airfield.ts) |
| 181 | Taxi lights | Present | Edge lights, approach sequence, background traffic and aircraft at neighboring stands. | [places.ts](../src/places.ts), [airfield.ts](../src/airfield.ts), [incident.ts](../src/incident.ts) |
| 182 | Approach lights | Present | Edge lights, approach sequence, background traffic and aircraft at neighboring stands. | [places.ts](../src/places.ts), [airfield.ts](../src/airfield.ts), [incident.ts](../src/incident.ts) |
| 183 | Other flights | Present | Edge lights, approach sequence, background traffic and aircraft at neighboring stands. | [places.ts](../src/places.ts), [airfield.ts](../src/airfield.ts), [incident.ts](../src/incident.ts) |
| 184 | Neighbor aircraft | Present | Edge lights, approach sequence, background traffic and aircraft at neighboring stands. | [places.ts](../src/places.ts), [airfield.ts](../src/airfield.ts), [incident.ts](../src/incident.ts) |
| 185 | Buses | Present | Moving buses and meal trucks, fuel tankers, baggage equipment and a guide with lighted wands. | [groundOps.ts](../src/groundOps.ts), [airfield.ts](../src/airfield.ts), [bonus.ts](../src/bonus.ts), [people.py](../art/people.py) |
| 186 | Tractors | Present | Moving buses and meal trucks, fuel tankers, baggage equipment and a guide with lighted wands. | [groundOps.ts](../src/groundOps.ts), [airfield.ts](../src/airfield.ts), [bonus.ts](../src/bonus.ts), [people.py](../art/people.py) |
| 187 | Fuel trucks | Present | Moving buses and meal trucks, fuel tankers, baggage equipment and a guide with lighted wands. | [groundOps.ts](../src/groundOps.ts), [airfield.ts](../src/airfield.ts), [bonus.ts](../src/bonus.ts), [people.py](../art/people.py) |
| 188 | Catering | Present | Moving buses and meal trucks, fuel tankers, baggage equipment and a guide with lighted wands. | [groundOps.ts](../src/groundOps.ts), [airfield.ts](../src/airfield.ts), [bonus.ts](../src/bonus.ts), [people.py](../art/people.py) |
| 189 | Reflective workers | Present | Moving buses and meal trucks, fuel tankers, baggage equipment and a guide with lighted wands. | [groundOps.ts](../src/groundOps.ts), [airfield.ts](../src/airfield.ts), [bonus.ts](../src/bonus.ts), [people.py](../art/people.py) |
| 190 | Wands | Present | Moving buses and meal trucks, fuel tankers, baggage equipment and a guide with lighted wands. | [groundOps.ts](../src/groundOps.ts), [airfield.ts](../src/airfield.ts), [bonus.ts](../src/bonus.ts), [people.py](../art/people.py) |
| 191 | Park guidance | Present | Selected later stops require guiding the plane, showing the passengers their bus and checking the wheels and wing. Holiday routes keep their own jobs. | [routes.ts](../src/routes.ts), [groundOps.ts](../src/groundOps.ts), [bonus.ts](../src/bonus.ts), [airfield.ts](../src/airfield.ts), [upgrade.spec.ts](../e2e/upgrade.spec.ts) |
| 192 | Stairs positioning | Present | Select the gate, roll up the stairs on selected flights, open the door and watch people leave. | [groundOps.ts](../src/groundOps.ts), [bonus.ts](../src/bonus.ts), [airfield.ts](../src/airfield.ts) |
| 193 | Aircraft door | Present | Select the gate, roll up the stairs on selected flights, open the door and watch people leave. | [groundOps.ts](../src/groundOps.ts), [bonus.ts](../src/bonus.ts), [airfield.ts](../src/airfield.ts) |
| 194 | Disembark | Present | Selected later stops require guiding the plane, showing the passengers their bus and checking the wheels and wing. Holiday routes keep their own jobs. | [routes.ts](../src/routes.ts), [groundOps.ts](../src/groundOps.ts), [bonus.ts](../src/bonus.ts), [airfield.ts](../src/airfield.ts), [upgrade.spec.ts](../e2e/upgrade.spec.ts) |
| 195 | Belt | Present | Belt, moving luggage, tag choices, the missing star bag and rotating cargo tasks. | [airfield.ts](../src/airfield.ts), [bonus.ts](../src/bonus.ts), [play.ts](../src/play.ts) |
| 196 | Individual bags | Present | Belt, moving luggage, tag choices, the missing star bag and rotating cargo tasks. | [airfield.ts](../src/airfield.ts), [bonus.ts](../src/bonus.ts), [play.ts](../src/play.ts) |
| 197 | Shape sorting | Present | Belt, moving luggage, tag choices, the missing star bag and rotating cargo tasks. | [airfield.ts](../src/airfield.ts), [bonus.ts](../src/bonus.ts), [play.ts](../src/play.ts) |
| 198 | Missing suitcase | Present | Choose the star suitcase. It meets the waiting passenger’s hand and leaves with her. | [bonus.ts](../src/bonus.ts), [person.ts](../src/person.ts), [base.spec.ts](../e2e/base.spec.ts) |
| 199 | Special cargo | Present | A three-dimensional toy, snack, instrument, clothing item or pet rides on the matching cart. | [freight.ts](../src/freight.ts), [bonus.ts](../src/bonus.ts) |
| 200 | Refueling | Present | A fuel hose, boarding between stops, hatch checks and an all-clear signal. Task mix varies by route. | [bonus.ts](../src/bonus.ts), [airfield.ts](../src/airfield.ts), [groundOps.ts](../src/groundOps.ts) |
| 201 | Boarding | Present | A fuel hose, boarding between stops, hatch checks and an all-clear signal. Task mix varies by route. | [bonus.ts](../src/bonus.ts), [airfield.ts](../src/airfield.ts), [groundOps.ts](../src/groundOps.ts) |
| 202 | Cargo hatch | Present | On selected calls, close the hold before the all-clear. The cargo hatch changes angle on the plane. | [airfield.ts](../src/airfield.ts), [bonus.ts](../src/bonus.ts) |
| 203 | Departure prep | Present | Selected later stops require guiding the plane, showing the passengers their bus and checking the wheels and wing. Holiday routes keep their own jobs. | [routes.ts](../src/routes.ts), [groundOps.ts](../src/groundOps.ts), [bonus.ts](../src/bonus.ts), [airfield.ts](../src/airfield.ts), [upgrade.spec.ts](../e2e/upgrade.spec.ts) |
| 204 | All clear | Present | A fuel hose, boarding between stops, hatch checks and an all-clear signal. Task mix varies by route. | [bonus.ts](../src/bonus.ts), [airfield.ts](../src/airfield.ts), [groundOps.ts](../src/groundOps.ts) |

## People · 205–221

| ID | Request | Status | Scope or remaining work | Source |
|---|---|---|---|---|
| 205 | Expressive face | Present | The crew turns toward speakers, blinks, reacts to danger and smiles afterwards. The recorded speech waveform drives mouth opening. | [audio.ts](../src/audio.ts), [person.ts](../src/person.ts), [expression.ts](../src/expression.ts), [arrival.ts](../src/arrival.ts) |
| 206 | Eye hair skin surfaces | Present | Rest-mesh eye highlights and cheek color accompany strand shading on the scalp and varied surface roughness. The models remain stylized. | [expression.ts](../src/expression.ts), [person.ts](../src/person.ts), [people.py](../art/people.py) |
| 207 | People and clothes | Present | Separate crew and civilian models, color variation and animated expression poses. | [people.py](../art/people.py), [expression.ts](../src/expression.ts), [person.ts](../src/person.ts) |
| 208 | Helmets | Present | Ribbed fire helmets, workwear, boots and distinct pilot and ramp uniforms. | [people.py](../art/people.py), [person.ts](../src/person.ts) |
| 209 | Reflective jackets | Present | Ribbed fire helmets, workwear, boots and distinct pilot and ramp uniforms. | [people.py](../art/people.py), [person.ts](../src/person.ts) |
| 210 | Gloves boots air tank | Present | Ribbed fire helmets, workwear, boots and distinct pilot and ramp uniforms. | [people.py](../art/people.py), [person.ts](../src/person.ts), [equipment.ts](../src/equipment.ts) |
| 211 | Pilot and ground uniforms | Present | Ribbed fire helmets, workwear, boots and distinct pilot and ramp uniforms. | [people.py](../art/people.py), [person.ts](../src/person.ts) |
| 212 | Gait | Present | Walk and run animation rates follow distance traveled and ease in turns. The engine uses animation clips, so planted feet may still slide. | [person.ts](../src/person.ts), [footwork.ts](../src/footwork.ts), [followup.test.ts](../tests/followup.test.ts) |
| 213 | Kneeling and lifting | Present | The partner kneels for first aid. The crew lifts luggage, grips fittings and holds rails using animated arms and hand targets. Small tools attach to hand bones. | [person.ts](../src/person.ts), [expression.ts](../src/expression.ts), [arrival.ts](../src/arrival.ts), [partner.ts](../src/partner.ts), [equipment.ts](../src/equipment.ts) |
| 214 | Hand grip | Present | The partner kneels for first aid. The crew lifts luggage, grips fittings and holds rails using animated arms and hand targets. Small tools attach to hand bones. | [person.ts](../src/person.ts), [expression.ts](../src/expression.ts), [arrival.ts](../src/arrival.ts), [partner.ts](../src/partner.ts), [equipment.ts](../src/equipment.ts) |
| 215 | Eye contact | Present | The crew turns toward speakers, blinks, reacts to danger and smiles afterwards. The recorded speech waveform drives mouth opening. | [audio.ts](../src/audio.ts), [person.ts](../src/person.ts), [expression.ts](../src/expression.ts), [arrival.ts](../src/arrival.ts) |
| 216 | Blink and breathe | Present | Speaker gaze, blinks, breathing, lip movement, emotional poses and pointing. | [expression.ts](../src/expression.ts), [person.ts](../src/person.ts), [arrival.ts](../src/arrival.ts) |
| 217 | Changing emotions | Present | The crew turns toward speakers, blinks, reacts to danger and smiles afterwards. The recorded speech waveform drives mouth opening. | [audio.ts](../src/audio.ts), [person.ts](../src/person.ts), [expression.ts](../src/expression.ts), [arrival.ts](../src/arrival.ts) |
| 218 | Speech animation | Present | The crew turns toward speakers, blinks, reacts to danger and smiles afterwards. The recorded speech waveform drives mouth opening. | [audio.ts](../src/audio.ts), [person.ts](../src/person.ts), [expression.ts](../src/expression.ts), [arrival.ts](../src/arrival.ts) |
| 219 | Pointing | Present | Speaker gaze, blinks, breathing, lip movement, emotional poses and pointing. | [expression.ts](../src/expression.ts), [person.ts](../src/person.ts), [arrival.ts](../src/arrival.ts), [partner.ts](../src/partner.ts) |
| 220 | Avoid overlap | Present | The partner steps aside, passengers queue on stairs and walkers steer around people on the apron. Tight groups can still clip. | [footwork.ts](../src/footwork.ts), [arrival.ts](../src/arrival.ts), [airfield.ts](../src/airfield.ts), [followup.test.ts](../tests/followup.test.ts) |
| 221 | Farewell wave | Present | Partner separation, queued passengers and farewell gestures. | [arrival.ts](../src/arrival.ts), [airfield.ts](../src/airfield.ts), [expression.ts](../src/expression.ts) |

## Lighting · 222–240

| ID | Request | Status | Scope or remaining work | Source |
|---|---|---|---|---|
| 222 | Dawn | Present | Truck and airplane level 4 are at dawn. In Make a mission choose Dawn, Day, Sunset, Dusk or Night. Sky color, sun and exposure respond. | [sky.ts](../src/sky.ts), [base.ts](../src/base.ts) |
| 223 | Midday | Present | In Make a mission choose Dawn, Day, Sunset, Dusk or Night. Sky color, sun and exposure respond. | [sky.ts](../src/sky.ts), [base.ts](../src/base.ts) |
| 224 | Sunset | Present | Truck and airplane level 5 are at sunset. In Make a mission choose Dawn, Day, Sunset, Dusk or Night. Sky color, sun and exposure respond. | [sky.ts](../src/sky.ts), [base.ts](../src/base.ts) |
| 225 | Blue hour | Present | In Make a mission choose Dawn, Day, Sunset, Dusk or Night. Sky color, sun and exposure respond. | [sky.ts](../src/sky.ts), [base.ts](../src/base.ts) |
| 226 | Night sky | Present | In Make a mission choose Dawn, Day, Sunset, Dusk or Night. Sky color, sun and exposure respond. | [sky.ts](../src/sky.ts), [base.ts](../src/base.ts) |
| 227 | Soft shadows | Present | Directional shadows, vehicle ground shading, sky reflections on paint and glazing. | [sky.ts](../src/sky.ts), [motion.ts](../src/motion.ts), [assets.ts](../src/assets.ts) |
| 228 | Contact shadows | Present | Ground shadows follow vehicles in turns. Small contact shadows stay under standing characters, even without full scene shadows. | [person.ts](../src/person.ts), [motion.ts](../src/motion.ts), [scene.ts](../src/scene.ts) |
| 229 | Reflections | Present | Directional shadows, vehicle ground shading, sky reflections on paint and glazing. | [sky.ts](../src/sky.ts), [motion.ts](../src/motion.ts), [assets.ts](../src/assets.ts) |
| 230 | Wet road | Present | Wet asphalt reflects the sky and colored lights. Instanced droplets rise from spreading impact rings. These are simplified mobile effects. | [dispatch.ts](../src/dispatch.ts), [places.ts](../src/places.ts), [motion.ts](../src/motion.ts) |
| 231 | Rain splash | Present | Wet asphalt reflects the sky and colored lights. Instanced droplets rise from spreading impact rings. These are simplified mobile effects. | [dispatch.ts](../src/dispatch.ts), [places.ts](../src/places.ts), [motion.ts](../src/motion.ts) |
| 232 | Tire spray | Present | Roughness, splashes, two tire plumes and colored wet-road highlights during rain. | [dispatch.ts](../src/dispatch.ts), [places.ts](../src/places.ts) |
| 233 | Emergency reflections | Present | Roughness, splashes, two tire plumes and colored wet-road highlights during rain. | [dispatch.ts](../src/dispatch.ts), [places.ts](../src/places.ts) |
| 234 | Fog | Present | Haze, winter flurries, moving cloud views and cloud shade. | [sky.ts](../src/sky.ts), [district.ts](../src/district.ts), [places.ts](../src/places.ts) |
| 235 | Snow | Present | Haze, winter flurries, moving cloud views and cloud shade. | [sky.ts](../src/sky.ts), [district.ts](../src/district.ts), [places.ts](../src/places.ts) |
| 236 | Moving clouds | Present | Cloud banks drift with the weather. Selected clouds cast moving copies of their silhouettes on the ground. | [places.ts](../src/places.ts) |
| 237 | Street lights | Present | Warm pavement pools, apartment lights, emergency spill and headlamp projection. Detail is limited in Speed. | [places.ts](../src/places.ts), [avenue.ts](../src/avenue.ts), [scene.ts](../src/scene.ts), [motion.ts](../src/motion.ts) |
| 238 | Apartment lighting | Present | Warm pavement pools, apartment lights, emergency spill and headlamp projection. Detail is limited in Speed. | [places.ts](../src/places.ts), [avenue.ts](../src/avenue.ts), [scene.ts](../src/scene.ts), [motion.ts](../src/motion.ts) |
| 239 | Emergency light spill | Present | Warm pavement pools, apartment lights, emergency spill and headlamp projection. Detail is limited in Speed. | [places.ts](../src/places.ts), [avenue.ts](../src/avenue.ts), [scene.ts](../src/scene.ts), [motion.ts](../src/motion.ts) |
| 240 | Headlight beams | Present | Warm pavement pools, apartment lights, emergency spill and headlamp projection. Detail is limited in Speed. | [places.ts](../src/places.ts), [avenue.ts](../src/avenue.ts), [scene.ts](../src/scene.ts), [motion.ts](../src/motion.ts) |

## Sound · 241–274

| ID | Request | Status | Scope or remaining work | Source |
|---|---|---|---|---|
| 241 | Diesel | Present | Original diesel, brake, rotor and electronic siren clips layer over the engine and gears. Wheel position drives road cues. The long echo follows the tunnel roof. | [audio.ts](../src/audio.ts), [play.ts](../src/play.ts), [road.ts](../src/road.ts), [followup.test.ts](../tests/followup.test.ts) |
| 242 | Acceleration | Present | Original diesel, brake, rotor and electronic siren clips layer over the engine and gears. Wheel position drives road cues. The long echo follows the tunnel roof. | [audio.ts](../src/audio.ts), [play.ts](../src/play.ts), [road.ts](../src/road.ts), [followup.test.ts](../tests/followup.test.ts) |
| 243 | Gear shifts | Present | Original diesel, brake, rotor and electronic siren clips layer over the engine and gears. Wheel position drives road cues. The long echo follows the tunnel roof. | [audio.ts](../src/audio.ts), [play.ts](../src/play.ts), [road.ts](../src/road.ts), [followup.test.ts](../tests/followup.test.ts) |
| 244 | Air brakes | Present | Original diesel, brake, rotor and electronic siren clips layer over the engine and gears. Wheel position drives road cues. The long echo follows the tunnel roof. | [audio.ts](../src/audio.ts), [play.ts](../src/play.ts), [road.ts](../src/road.ts), [followup.test.ts](../tests/followup.test.ts) |
| 245 | Mechanical siren | Present | Original diesel, brake, rotor and electronic siren clips layer over the engine and gears. Wheel position drives road cues. The long echo follows the tunnel roof. | [audio.ts](../src/audio.ts), [play.ts](../src/play.ts), [road.ts](../src/road.ts), [followup.test.ts](../tests/followup.test.ts) |
| 246 | Electronic siren | Present | Original diesel, brake, rotor and electronic siren clips layer over the engine and gears. Wheel position drives road cues. The long echo follows the tunnel roof. | [audio.ts](../src/audio.ts), [play.ts](../src/play.ts), [road.ts](../src/road.ts), [followup.test.ts](../tests/followup.test.ts) |
| 247 | Horn | Present | Horn button, tire rumble and a stronger echo under elevated structures. | [audio.ts](../src/audio.ts), [play.ts](../src/play.ts) |
| 248 | Road surface | Present | Original diesel, brake, rotor and electronic siren clips layer over the engine and gears. Wheel position drives road cues. The long echo follows the tunnel roof. | [audio.ts](../src/audio.ts), [play.ts](../src/play.ts), [road.ts](../src/road.ts), [followup.test.ts](../tests/followup.test.ts) |
| 249 | Echoes | Present | Original diesel, brake, rotor and electronic siren clips layer over the engine and gears. Wheel position drives road cues. The long echo follows the tunnel roof. | [audio.ts](../src/audio.ts), [play.ts](../src/play.ts), [road.ts](../src/road.ts), [followup.test.ts](../tests/followup.test.ts) |
| 250 | Compartment | Present | Shutter, hydraulics, pump, spray, crackle, steam and cutting cues respond to job actions. | [audio.ts](../src/audio.ts), [arrival.ts](../src/arrival.ts), [streetCall.ts](../src/streetCall.ts), [fireground.ts](../src/fireground.ts) |
| 251 | Hydraulics | Present | Local sound layers accompany the ladder, pump, fire, cutters, takeoff, flaps and baggage equipment. The game still synthesizes supporting sounds. | [audio.ts](../src/audio.ts), [arrival.ts](../src/arrival.ts), [play.ts](../src/play.ts), [vehicles.ts](../src/vehicles.ts) |
| 252 | Pump | Present | Local sound layers accompany the ladder, pump, fire, cutters, takeoff, flaps and baggage equipment. The game still synthesizes supporting sounds. | [audio.ts](../src/audio.ts), [arrival.ts](../src/arrival.ts), [play.ts](../src/play.ts), [vehicles.ts](../src/vehicles.ts) |
| 253 | Hose | Present | Shutter, hydraulics, pump, spray, crackle, steam and cutting cues respond to job actions. | [audio.ts](../src/audio.ts), [arrival.ts](../src/arrival.ts), [streetCall.ts](../src/streetCall.ts), [fireground.ts](../src/fireground.ts) |
| 254 | Crackle and sizzle | Present | Local sound layers accompany the ladder, pump, fire, cutters, takeoff, flaps and baggage equipment. The game still synthesizes supporting sounds. | [audio.ts](../src/audio.ts), [arrival.ts](../src/arrival.ts), [play.ts](../src/play.ts), [vehicles.ts](../src/vehicles.ts) |
| 255 | Cutters | Present | Local sound layers accompany the ladder, pump, fire, cutters, takeoff, flaps and baggage equipment. The game still synthesizes supporting sounds. | [audio.ts](../src/audio.ts), [arrival.ts](../src/arrival.ts), [play.ts](../src/play.ts), [vehicles.ts](../src/vehicles.ts) |
| 256 | Startup | Present | Flight startup, rising whine, louder acceleration, softer cruise and filtered airflow. | [audio.ts](../src/audio.ts), [play.ts](../src/play.ts) |
| 257 | Spool | Present | Flight startup, rising whine, louder acceleration, softer cruise and filtered airflow. | [audio.ts](../src/audio.ts), [play.ts](../src/play.ts) |
| 258 | Takeoff | Present | Local sound layers accompany the ladder, pump, fire, cutters, takeoff, flaps and baggage equipment. The game still synthesizes supporting sounds. | [audio.ts](../src/audio.ts), [arrival.ts](../src/arrival.ts), [play.ts](../src/play.ts), [vehicles.ts](../src/vehicles.ts) |
| 259 | Cruise | Present | Flight startup, rising whine, louder acceleration, softer cruise and filtered airflow. | [audio.ts](../src/audio.ts), [play.ts](../src/play.ts) |
| 260 | Wind | Present | Flight startup, rising whine, louder acceleration, softer cruise and filtered airflow. | [audio.ts](../src/audio.ts), [play.ts](../src/play.ts) |
| 261 | Landing gear | Present | Gear, control surfaces, landing, ground announcements and bag equipment have timed cues. | [vehicles.ts](../src/vehicles.ts), [audio.ts](../src/audio.ts), [play.ts](../src/play.ts), [airfield.ts](../src/airfield.ts) |
| 262 | Flaps | Present | Local sound layers accompany the ladder, pump, fire, cutters, takeoff, flaps and baggage equipment. The game still synthesizes supporting sounds. | [audio.ts](../src/audio.ts), [arrival.ts](../src/arrival.ts), [play.ts](../src/play.ts), [vehicles.ts](../src/vehicles.ts) |
| 263 | Touchdown reversers | Present | Gear, control surfaces, landing, ground announcements and bag equipment have timed cues. | [vehicles.ts](../src/vehicles.ts), [audio.ts](../src/audio.ts), [play.ts](../src/play.ts), [airfield.ts](../src/airfield.ts) |
| 264 | Airport announcements | Present | The game includes local English dispatches, flight announcements, equipment directions and character reactions. Custom combinations can still use local speech. | [phrases.ts](../src/phrases.ts), [audio.ts](../src/audio.ts), [play.ts](../src/play.ts), [followup.test.ts](../tests/followup.test.ts) |
| 265 | Conveyor and carts | Present | Local sound layers accompany the ladder, pump, fire, cutters, takeoff, flaps and baggage equipment. The game still synthesizes supporting sounds. | [audio.ts](../src/audio.ts), [arrival.ts](../src/arrival.ts), [play.ts](../src/play.ts), [vehicles.ts](../src/vehicles.ts) |
| 266 | Traffic | Present | Ambient road noise, bird calls, passing traffic and weather effects. | [play.ts](../src/play.ts), [audio.ts](../src/audio.ts) |
| 267 | Birds and activity | Present | Ambient road noise, bird calls, passing traffic and weather effects. | [play.ts](../src/play.ts), [audio.ts](../src/audio.ts) |
| 268 | Rain wind | Present | Ambient road noise, bird calls, passing traffic and weather effects. | [play.ts](../src/play.ts), [audio.ts](../src/audio.ts) |
| 269 | Dispatch | Present | The game includes local English dispatches, flight announcements, equipment directions and character reactions. Custom combinations can still use local speech. | [phrases.ts](../src/phrases.ts), [audio.ts](../src/audio.ts), [play.ts](../src/play.ts), [followup.test.ts](../tests/followup.test.ts) |
| 270 | Radio | Present | The game includes local English dispatches, flight announcements, equipment directions and character reactions. Custom combinations can still use local speech. | [phrases.ts](../src/phrases.ts), [audio.ts](../src/audio.ts), [play.ts](../src/play.ts), [followup.test.ts](../tests/followup.test.ts) |
| 271 | Rescue voices | Present | The game includes local English dispatches, flight announcements, equipment directions and character reactions. Custom combinations can still use local speech. | [phrases.ts](../src/phrases.ts), [audio.ts](../src/audio.ts), [play.ts](../src/play.ts), [followup.test.ts](../tests/followup.test.ts) |
| 272 | Praise variety | Present | The game includes local English dispatches, flight announcements, equipment directions and character reactions. Custom combinations can still use local speech. | [phrases.ts](../src/phrases.ts), [audio.ts](../src/audio.ts), [play.ts](../src/play.ts), [followup.test.ts](../tests/followup.test.ts) |
| 273 | Spatial audio | Present | Stereo positioning separates fire, water, lifting tools, flaps, baggage and other nearby sources. Dialogue stays centered. | [audio.ts](../src/audio.ts), [arrival.ts](../src/arrival.ts) |
| 274 | Four sliders | Present | Adjust four sliders or listen to driving, flight and voice samples under More settings. | [controls.ts](../src/controls.ts), [audio.ts](../src/audio.ts) |

## Gameplay · 275–294

| ID | Request | Status | Scope or remaining work | Source |
|---|---|---|---|---|
| 275 | Dispatch | Present | Station start, named destination, illustrated mission grid and stop-specific call. | [play.ts](../src/play.ts), [dispatch.ts](../src/dispatch.ts), [crew.ts](../src/crew.ts) |
| 276 | Destination announcement | Present | Station start, named destination, illustrated mission grid and stop-specific call. | [play.ts](../src/play.ts), [dispatch.ts](../src/dispatch.ts), [crew.ts](../src/crew.ts) |
| 277 | Pre-departure glimpse | Present | Illustrated level cards show the first call. A tappable strip previews all stops in order and repeats the route during travel. | [insignia.ts](../src/insignia.ts), [screens.ts](../src/screens.ts), [play.ts](../src/play.ts) |
| 278 | Recognizable stops | Present | Station start, named destination, illustrated mission grid and stop-specific call. | [play.ts](../src/play.ts), [dispatch.ts](../src/dispatch.ts), [crew.ts](../src/crew.ts) |
| 279 | Pickup feedback | Present | Floating blue water drops and orange fuel handles, lit rings and filling gauge. | [models.ts](../src/models.ts), [play.ts](../src/play.ts), [scene.ts](../src/scene.ts) |
| 280 | Distinct pickups | Present | Floating blue water drops and orange fuel handles, lit rings and filling gauge. | [models.ts](../src/models.ts), [play.ts](../src/play.ts), [scene.ts](../src/scene.ts) |
| 281 | Gauge | Present | Floating blue water drops and orange fuel handles, lit rings and filling gauge. | [models.ts](../src/models.ts), [play.ts](../src/play.ts), [scene.ts](../src/scene.ts) |
| 282 | Pickup warning | Present | Next pickup direction, stop count and approach scene linked to the final pickup. | [play.ts](../src/play.ts), [drive.ts](../src/drive.ts), [scene.ts](../src/scene.ts) |
| 283 | Route guidance | Present | Illustrated level cards show the first call. A tappable strip previews all stops in order and repeats the route during travel. | [insignia.ts](../src/insignia.ts), [screens.ts](../src/screens.ts), [play.ts](../src/play.ts) |
| 284 | Reveal emergency | Present | Next pickup direction, stop count and approach scene linked to the final pickup. | [play.ts](../src/play.ts), [drive.ts](../src/drive.ts), [scene.ts](../src/scene.ts) |
| 285 | Help marker | Present | A tappable arrow beside the walker points along the dotted path around vehicles to the circle. Zoom out moves the camera up and back for an overview. | [wayfinder.ts](../src/wayfinder.ts), [rescueCamera.ts](../src/rescueCamera.ts), [job.ts](../src/job.ts), [navigation.spec.ts](../e2e/navigation.spec.ts) |
| 286 | One instruction | Present | Next-action marker, one prompt, direct interaction at the target or Walk here. | [arrival.ts](../src/arrival.ts), [play.ts](../src/play.ts) |
| 287 | Tap equipment | Present | A nearby tool or person can start an action. The partner points and demonstrates motion. Matching puzzles still require the correct choice. | [arrival.ts](../src/arrival.ts), [bonus.ts](../src/bonus.ts), [play.ts](../src/play.ts), [guidance.ts](../src/guidance.ts) |
| 288 | Demonstration | Present | A nearby tool or person can start an action. The partner points and demonstrates motion. Matching puzzles still require the correct choice. | [arrival.ts](../src/arrival.ts), [bonus.ts](../src/bonus.ts), [play.ts](../src/play.ts), [guidance.ts](../src/guidance.ts) |
| 289 | Adaptive hints | Present | Two wrong choices prompt a pointing hand and verbal direction. Missed spray brings an arrow over the flame. New speech needs an installed English voice. | [guidance.ts](../src/guidance.ts), [fireground.ts](../src/fireground.ts), [job.ts](../src/job.ts), [base.spec.ts](../e2e/base.spec.ts), [upgrade.test.ts](../tests/upgrade.test.ts) |
| 290 | Short waits | Present | Accelerated passenger waits, fast forward, bucket view and a transition to the crew. | [play.ts](../src/play.ts), [job.ts](../src/job.ts), [rescueCamera.ts](../src/rescueCamera.ts) |
| 291 | Skip animations | Present | Accelerated passenger waits, fast forward, bucket view and a transition to the crew. | [play.ts](../src/play.ts), [job.ts](../src/job.ts), [rescueCamera.ts](../src/rescueCamera.ts) |
| 292 | Transition | Present | A firefighter steps off the truck at the start of the stop. The first movement input can interrupt this entrance. | [arrival.ts](../src/arrival.ts), [rescueCamera.ts](../src/rescueCamera.ts) |
| 293 | Mission ending | Present | Thanks, award, album and highlights. Free ride has no final stop or restart. | [play.ts](../src/play.ts), [base.ts](../src/base.ts), [missions.ts](../src/missions.ts) |
| 294 | Free ride | Present | Thanks, award, album and highlights. Free ride has no final stop or restart. | [play.ts](../src/play.ts), [base.ts](../src/base.ts), [missions.ts](../src/missions.ts) |

## Difficulty · 295–312

| ID | Request | Status | Scope or remaining work | Source |
|---|---|---|---|---|
| 295 | Easy pickup radius | Present | Wider easy collection radius, slight assistance for deliberate tilt, stronger cues and a helping partner. | [drive.ts](../src/drive.ts), [levels.ts](../src/levels.ts), [play.ts](../src/play.ts), [fireground.ts](../src/fireground.ts) |
| 296 | Assist | Present | Wider easy collection radius, slight assistance for deliberate tilt, stronger cues and a helping partner. | [drive.ts](../src/drive.ts), [levels.ts](../src/levels.ts), [play.ts](../src/play.ts), [fireground.ts](../src/fireground.ts) |
| 297 | Reaction time | Present | Wider easy collection radius, slight assistance for deliberate tilt, stronger cues and a helping partner. | [drive.ts](../src/drive.ts), [levels.ts](../src/levels.ts), [play.ts](../src/play.ts), [fireground.ts](../src/fireground.ts) |
| 298 | Guidance | Present | Wider easy collection radius, slight assistance for deliberate tilt, stronger cues and a helping partner. | [drive.ts](../src/drive.ts), [levels.ts](../src/levels.ts), [play.ts](../src/play.ts), [fireground.ts](../src/fireground.ts) |
| 299 | Partner help | Present | Wider easy collection radius, slight assistance for deliberate tilt, stronger cues and a helping partner. | [drive.ts](../src/drive.ts), [levels.ts](../src/levels.ts), [play.ts](../src/play.ts), [fireground.ts](../src/fireground.ts), [partner.ts](../src/partner.ts) |
| 300 | Visual separation | Present | Wider easy collection radius, slight assistance for deliberate tilt, stronger cues and a helping partner. | [drive.ts](../src/drive.ts), [levels.ts](../src/levels.ts), [play.ts](../src/play.ts), [fireground.ts](../src/fireground.ts) |
| 301 | Intentional early steering | Present | Routes require steering. Parked hazards start at level 3 and lane changes start at 5. | [levels.ts](../src/levels.ts), [traffic.ts](../src/traffic.ts), [drive.test.ts](../tests/drive.test.ts) |
| 302 | Staged learning | Present | Traffic challenges arrive by stage. Later stops add signal guidance, passenger escort, inspection and more difficult fire checks in separate levels. | [levels.ts](../src/levels.ts), [routes.ts](../src/routes.ts), [bonus.ts](../src/bonus.ts), [followup.test.ts](../tests/followup.test.ts) |
| 303 | Hard patterns | Present | Hard raises speed and density, delays pull-over and tightens collection. | [levels.ts](../src/levels.ts), [traffic.ts](../src/traffic.ts), [drive.ts](../src/drive.ts) |
| 304 | Precision | Present | Hard raises speed and density, delays pull-over and tightens collection. | [levels.ts](../src/levels.ts), [traffic.ts](../src/traffic.ts), [drive.ts](../src/drive.ts) |
| 305 | Pull-over delay | Present | Hard raises speed and density, delays pull-over and tightens collection. | [levels.ts](../src/levels.ts), [traffic.ts](../src/traffic.ts), [drive.ts](../src/drive.ts) |
| 306 | Fire challenge | Present | Regrowth and bounded spread, higher rescues, extra cutting, shape matching and ground checks. | [job.ts](../src/job.ts), [bonus.ts](../src/bonus.ts), [play.ts](../src/play.ts) |
| 307 | High rescues | Present | Regrowth and bounded spread, higher rescues, extra cutting, shape matching and ground checks. | [job.ts](../src/job.ts), [bonus.ts](../src/bonus.ts), [play.ts](../src/play.ts) |
| 308 | Complex cuts | Present | Regrowth and bounded spread, higher rescues, extra cutting, shape matching and ground checks. | [job.ts](../src/job.ts), [bonus.ts](../src/bonus.ts), [play.ts](../src/play.ts) |
| 309 | Bag sort | Present | Regrowth and bounded spread, higher rescues, extra cutting, shape matching and ground checks. | [job.ts](../src/job.ts), [bonus.ts](../src/bonus.ts), [play.ts](../src/play.ts) |
| 310 | Ground equipment | Present | Regrowth and bounded spread, higher rescues, extra cutting, shape matching and ground checks. | [job.ts](../src/job.ts), [bonus.ts](../src/bonus.ts), [play.ts](../src/play.ts) |
| 311 | Bonus goals | Present | Try the first-three challenge on hard. Rescue work varies with difficulty. | [crew.ts](../src/crew.ts), [play.ts](../src/play.ts), [base.ts](../src/base.ts) |
| 312 | Challenge throughout | Present | Traffic challenges arrive by stage. Later stops add signal guidance, passenger escort, inspection and more difficult fire checks in separate levels. | [levels.ts](../src/levels.ts), [routes.ts](../src/routes.ts), [bonus.ts](../src/bonus.ts), [followup.test.ts](../tests/followup.test.ts) |

## Rewards · 313–327

| ID | Request | Status | Scope or remaining work | Source |
|---|---|---|---|---|
| 313 | Trophy room | Present | Open Crew Base and Badges for the picture’s awards and graduation certificate. | [base.ts](../src/base.ts), [crew.ts](../src/crew.ts) |
| 314 | Badges | Present | Open Crew Base and Badges for the picture’s awards and graduation certificate. | [base.ts](../src/base.ts), [crew.ts](../src/crew.ts) |
| 315 | Wings | Present | Open Crew Base and Badges for the picture’s awards and graduation certificate. | [base.ts](../src/base.ts), [crew.ts](../src/crew.ts) |
| 316 | Picture certificates | Present | Finish a ten-level route and open Badges. Each certificate shows the profile picture, role and difficulty. | [base.ts](../src/base.ts), [style.css](../src/style.css), [base.spec.ts](../e2e/base.spec.ts) |
| 317 | First rescue | Present | A completed truck call counts even if it is a custom crash. Older campaign progress also earns the badge. | [main.ts](../src/main.ts), [base.ts](../src/base.ts), [crew.ts](../src/crew.ts), [base.spec.ts](../e2e/base.spec.ts) |
| 318 | Clean driving | Present | Finish a run with zero hits. Practice jobs without driving are excluded. | [play.ts](../src/play.ts), [main.ts](../src/main.ts), [base.spec.ts](../e2e/base.spec.ts) |
| 319 | Night reward | Present | First call, clean run, night, ten helpers and completion awards use separate progress counters. | [base.ts](../src/base.ts), [main.ts](../src/main.ts) |
| 320 | People goal | Present | First call, clean run, night, ten helpers and completion awards use separate progress counters. | [base.ts](../src/base.ts), [main.ts](../src/main.ts) |
| 321 | Difficulty rewards | Present | Complete ten levels on either vehicle for the difficulty badge. Each vehicle and difficulty also gets its own certificate. | [base.ts](../src/base.ts), [base.spec.ts](../e2e/base.spec.ts) |
| 322 | Helmets | Present | My gear unlocks helmet and suit colors, truck numbers and aircraft trim. | [base.ts](../src/base.ts), [crew.ts](../src/crew.ts), [person.ts](../src/person.ts), [motion.ts](../src/motion.ts) |
| 323 | Truck numbers | Present | My gear unlocks helmet and suit colors, truck numbers and aircraft trim. | [base.ts](../src/base.ts), [crew.ts](../src/crew.ts), [person.ts](../src/person.ts), [motion.ts](../src/motion.ts) |
| 324 | Liveries | Present | My gear unlocks helmet and suit colors, truck numbers and aircraft trim. | [base.ts](../src/base.ts), [crew.ts](../src/crew.ts), [person.ts](../src/person.ts), [motion.ts](../src/motion.ts) |
| 325 | Album | Present | The latest six photos, graduation screen and local totals stay with the selected picture. | [replay.ts](../src/replay.ts), [base.ts](../src/base.ts), [play.ts](../src/play.ts), [main.ts](../src/main.ts) |
| 326 | Graduation | Present | The final celebration includes a personalized gold medal with wings, a star shower and a certificate. Calm mode reduces the animation. | [insignia.ts](../src/insignia.ts), [play.ts](../src/play.ts), [style.css](../src/style.css) |
| 327 | Stats | Present | The latest six photos, graduation screen and local totals stay with the selected picture. | [replay.ts](../src/replay.ts), [base.ts](../src/base.ts), [play.ts](../src/play.ts), [main.ts](../src/main.ts) |

## Little kids · 328–342

| ID | Request | Status | Scope or remaining work | Source |
|---|---|---|---|---|
| 328 | Big balloons | Present | Large and giant balloons can be collected or popped by touch for a burst of paper. | [party.ts](../src/party.ts), [scene.ts](../src/scene.ts), [little.ts](../src/little.ts) |
| 329 | Pop | Present | Large and giant balloons can be collected or popped by touch for a burst of paper. | [party.ts](../src/party.ts), [scene.ts](../src/scene.ts), [little.ts](../src/little.ts) |
| 330 | Giant balloons | Present | Large and giant balloons can be collected or popped by touch for a burst of paper. | [party.ts](../src/party.ts), [scene.ts](../src/scene.ts), [little.ts](../src/little.ts) |
| 331 | Animals | Present | Waving cat, passing train, balloon festival and illuminated arches. | [discovery.ts](../src/discovery.ts), [district.ts](../src/district.ts), [avenue.ts](../src/avenue.ts) |
| 332 | Trains | Present | Waving cat, passing train, balloon festival and illuminated arches. | [discovery.ts](../src/discovery.ts), [district.ts](../src/district.ts), [avenue.ts](../src/avenue.ts) |
| 333 | Sky balloons | Present | Waving cat, passing train, balloon festival and illuminated arches. | [discovery.ts](../src/discovery.ts), [district.ts](../src/district.ts), [avenue.ts](../src/avenue.ts) |
| 334 | Light tunnels | Present | Waving cat, passing train, balloon festival and illuminated arches. | [discovery.ts](../src/discovery.ts), [district.ts](../src/district.ts), [avenue.ts](../src/avenue.ts) |
| 335 | Rainbows | Present | Every sixth balloon brings a double rainbow with clouds and stars. Passing through it sets off two confetti bursts when motion is enabled. | [party.ts](../src/party.ts), [little.ts](../src/little.ts), [scene.ts](../src/scene.ts) |
| 336 | Bubbles stars | Present | Six pops bring a rainbow. Look for floating bubbles, star pickups, chimes and horn reactions. | [discovery.ts](../src/discovery.ts), [little.ts](../src/little.ts), [party.ts](../src/party.ts), [scene.ts](../src/scene.ts) |
| 337 | Horn response | Present | Six pops bring a rainbow. Look for floating bubbles, star pickups, chimes and horn reactions. | [discovery.ts](../src/discovery.ts), [little.ts](../src/little.ts), [party.ts](../src/party.ts), [scene.ts](../src/scene.ts) |
| 338 | Chimes | Present | Six pops bring a rainbow. Look for floating bubbles, star pickups, chimes and horn reactions. | [discovery.ts](../src/discovery.ts), [little.ts](../src/little.ts), [party.ts](../src/party.ts), [scene.ts](../src/scene.ts) |
| 339 | Shapes | Present | Six pops bring a rainbow. Look for floating bubbles, star pickups, chimes and horn reactions. | [discovery.ts](../src/discovery.ts), [little.ts](../src/little.ts), [party.ts](../src/party.ts), [scene.ts](../src/scene.ts) |
| 340 | Celebrations | Present | Six pops bring a rainbow. Look for floating bubbles, star pickups, chimes and horn reactions. | [discovery.ts](../src/discovery.ts), [little.ts](../src/little.ts), [party.ts](../src/party.ts), [scene.ts](../src/scene.ts) |
| 341 | Assisted steering | Present | Optional Balloon helper, cycling scenery and endless play behind a hold-to-exit control. | [little.ts](../src/little.ts), [controls.ts](../src/controls.ts), [discovery.ts](../src/discovery.ts) |
| 342 | Changing scenery | Present | The endless loop travels across residential, commercial, park and waterfront blocks. The plane cycles through five landscapes. | [places.ts](../src/places.ts), [little.ts](../src/little.ts) |

## Interface · 343–367

| ID | Request | Status | Scope or remaining work | Source |
|---|---|---|---|---|
| 343 | Logo | Present | The winged wordmark, eight picture portraits and the illustrated route cards use original scalable drawings. | [insignia.ts](../src/insignia.ts), [screens.ts](../src/screens.ts) |
| 344 | Station | Present | The first picture screen opens on the station and hangar. The two crew members prepare a hose roll and a bag as the models finish loading. | [showroom.ts](../src/showroom.ts), [main.ts](../src/main.ts), [screens.ts](../src/screens.ts) |
| 345 | Hangar | Present | The first picture screen opens on the station and hangar. The two crew members prepare a hose roll and a bag as the models finish loading. | [showroom.ts](../src/showroom.ts), [main.ts](../src/main.ts), [screens.ts](../src/screens.ts) |
| 346 | Featured vehicles | Present | Go Crew wordmark, vehicle bays, both models and moving crew on vehicle selection. | [screens.ts](../src/screens.ts), [style.css](../src/style.css), [depot.ts](../src/depot.ts), [showroom.ts](../src/showroom.ts) |
| 347 | Preparing crew | Present | The first picture screen opens on the station and hangar. The two crew members prepare a hose roll and a bag as the models finish loading. | [showroom.ts](../src/showroom.ts), [main.ts](../src/main.ts), [screens.ts](../src/screens.ts) |
| 348 | Illustrated slots | Present | The winged wordmark, eight picture portraits and the illustrated route cards use original scalable drawings. | [insignia.ts](../src/insignia.ts), [screens.ts](../src/screens.ts) |
| 349 | Picture variety | Present | The winged wordmark, eight picture portraits and the illustrated route cards use original scalable drawings. | [insignia.ts](../src/insignia.ts), [screens.ts](../src/screens.ts) |
| 350 | Transitions | Present | Screen changes fade in. The curtain covers scene changes and reduced motion removes transitions. | [main.ts](../src/main.ts), [style.css](../src/style.css), [play.ts](../src/play.ts) |
| 351 | Loading | Present | Illustrated picture slots, transitions, active level cue and loading animation. | [screens.ts](../src/screens.ts), [style.css](../src/style.css) |
| 352 | City map | Present | The two route maps show mission icons, completed stars and profile awards. | [screens.ts](../src/screens.ts), [style.css](../src/style.css) |
| 353 | Flight map | Present | The two route maps show mission icons, completed stars and profile awards. | [screens.ts](../src/screens.ts), [style.css](../src/style.css) |
| 354 | Mission images | Present | The winged wordmark, eight picture portraits and the illustrated route cards use original scalable drawings. | [insignia.ts](../src/insignia.ts), [screens.ts](../src/screens.ts) |
| 355 | Completion marks | Present | The two route maps show mission icons, completed stars and profile awards. | [screens.ts](../src/screens.ts), [style.css](../src/style.css) |
| 356 | Earned badges | Present | The two route maps show mission icons, completed stars and profile awards. | [screens.ts](../src/screens.ts), [style.css](../src/style.css) |
| 357 | Continue | Present | Continue uses the next open level and starts a spoken briefing. | [screens.ts](../src/screens.ts), [play.ts](../src/play.ts) |
| 358 | Spoken briefing | Present | Continue uses the next open level and starts a spoken briefing. | [screens.ts](../src/screens.ts), [play.ts](../src/play.ts) |
| 359 | Gauges | Present | Fill gauge, hearts, multi-stop text, Stop button and context-sensitive controls. | [play.ts](../src/play.ts), [style.css](../src/style.css) |
| 360 | Hearts | Present | Fill gauge, hearts, multi-stop text, Stop button and context-sensitive controls. | [play.ts](../src/play.ts), [style.css](../src/style.css) |
| 361 | Stop progress | Present | Fill gauge, hearts, multi-stop text, Stop button and context-sensitive controls. | [play.ts](../src/play.ts), [style.css](../src/style.css) |
| 362 | Pause | Present | Fill gauge, hearts, multi-stop text, Stop button and context-sensitive controls. | [play.ts](../src/play.ts), [style.css](../src/style.css) |
| 363 | Large actions | Present | Fill gauge, hearts, multi-stop text, Stop button and context-sensitive controls. | [play.ts](../src/play.ts), [style.css](../src/style.css) |
| 364 | Instruction space | Present | One large action, equipment pictures, the moving direction arrow and a hand after misses support silent play. Tap the instruction to hear it again. Some custom labels use local speech. | [wayfinder.ts](../src/wayfinder.ts), [guidance.ts](../src/guidance.ts), [play.ts](../src/play.ts), [insignia.ts](../src/insignia.ts), [routes.ts](../src/routes.ts) |
| 365 | Motion cues | Present | One large action, equipment pictures, the moving direction arrow and a hand after misses support silent play. Tap the instruction to hear it again. Some custom labels use local speech. | [wayfinder.ts](../src/wayfinder.ts), [guidance.ts](../src/guidance.ts), [play.ts](../src/play.ts), [insignia.ts](../src/insignia.ts), [routes.ts](../src/routes.ts) |
| 366 | Contrast | Present | Animated marker, high-contrast surfaces, award and replay. | [arrival.ts](../src/arrival.ts), [play.ts](../src/play.ts), [style.css](../src/style.css) |
| 367 | Win screen | Present | Animated marker, high-contrast surfaces, award and replay. | [arrival.ts](../src/arrival.ts), [play.ts](../src/play.ts), [style.css](../src/style.css) |

## Controls · 368–384

| ID | Request | Status | Scope or remaining work | Source |
|---|---|---|---|---|
| 368 | Tilt | Present | Tilt dead zone, smoothing, grip measurement, recalibration, personal sensitivity and touch choice. | [steering.ts](../src/input/steering.ts), [tilt.ts](../src/input/tilt.ts), [controls.ts](../src/controls.ts), [base.ts](../src/base.ts) |
| 369 | Filtering | Present | Tilt dead zone, smoothing, grip measurement, recalibration, personal sensitivity and touch choice. | [steering.ts](../src/input/steering.ts), [tilt.ts](../src/input/tilt.ts), [controls.ts](../src/controls.ts), [base.ts](../src/base.ts) |
| 370 | Recalibration | Present | Tilt dead zone, smoothing, grip measurement, recalibration, personal sensitivity and touch choice. | [steering.ts](../src/input/steering.ts), [tilt.ts](../src/input/tilt.ts), [controls.ts](../src/controls.ts), [base.ts](../src/base.ts) |
| 371 | Personal sensitivity | Present | Tilt dead zone, smoothing, grip measurement, recalibration, personal sensitivity and touch choice. | [steering.ts](../src/input/steering.ts), [tilt.ts](../src/input/tilt.ts), [controls.ts](../src/controls.ts), [base.ts](../src/base.ts) |
| 372 | Holding position | Present | Tilt dead zone, smoothing, grip measurement, recalibration, personal sensitivity and touch choice. | [steering.ts](../src/input/steering.ts), [tilt.ts](../src/input/tilt.ts), [controls.ts](../src/controls.ts), [base.ts](../src/base.ts) |
| 373 | Touch fallback | Present | Tilt dead zone, smoothing, grip measurement, recalibration, personal sensitivity and touch choice. | [steering.ts](../src/input/steering.ts), [tilt.ts](../src/input/tilt.ts), [controls.ts](../src/controls.ts), [base.ts](../src/base.ts) |
| 374 | Force touch | Present | Tilt dead zone, smoothing, grip measurement, recalibration, personal sensitivity and touch choice. | [steering.ts](../src/input/steering.ts), [tilt.ts](../src/input/tilt.ts), [controls.ts](../src/controls.ts), [base.ts](../src/base.ts) |
| 375 | Tap targets | Present | Tap the ground, the yellow arrow or Walk here. Near the circle, tap the equipment or the action button. Ground taps and hose aim follow the camera zoom. | [arrival.ts](../src/arrival.ts), [job.ts](../src/job.ts), [play.ts](../src/play.ts), [wayfinder.ts](../src/wayfinder.ts) |
| 376 | Tool and people selection | Present | Near-target snapping, equipment action, automatic Walk here and vehicle obstacles. | [arrival.ts](../src/arrival.ts), [job.ts](../src/job.ts), [play.ts](../src/play.ts) |
| 377 | Obstacle paths | Present | Near-target snapping, equipment action, automatic Walk here and vehicle obstacles. | [arrival.ts](../src/arrival.ts), [job.ts](../src/job.ts), [play.ts](../src/play.ts) |
| 378 | Reduced motion | Present | Motion and flash options, picture and shape cues, written prompts and replayable lines. | [crew.ts](../src/crew.ts), [controls.ts](../src/controls.ts), [play.ts](../src/play.ts) |
| 379 | Reduced flashing | Present | Motion and flash options, picture and shape cues, written prompts and replayable lines. | [crew.ts](../src/crew.ts), [controls.ts](../src/controls.ts), [play.ts](../src/play.ts) |
| 380 | Shape cues | Present | One large action, equipment pictures, the moving direction arrow and a hand after misses support silent play. Tap the instruction to hear it again. Some custom labels use local speech. | [wayfinder.ts](../src/wayfinder.ts), [guidance.ts](../src/guidance.ts), [play.ts](../src/play.ts), [insignia.ts](../src/insignia.ts), [routes.ts](../src/routes.ts) |
| 381 | Muted play | Present | One large action, equipment pictures, the moving direction arrow and a hand after misses support silent play. Tap the instruction to hear it again. Some custom labels use local speech. | [wayfinder.ts](../src/wayfinder.ts), [guidance.ts](../src/guidance.ts), [play.ts](../src/play.ts), [insignia.ts](../src/insignia.ts), [routes.ts](../src/routes.ts) |
| 382 | Repeat guidance | Present | One large action, equipment pictures, the moving direction arrow and a hand after misses support silent play. Tap the instruction to hear it again. Some custom labels use local speech. | [wayfinder.ts](../src/wayfinder.ts), [guidance.ts](../src/guidance.ts), [play.ts](../src/play.ts), [insignia.ts](../src/insignia.ts), [routes.ts](../src/routes.ts) |
| 383 | Screen sizes | Partial | Sizes from 390 by 844 to 1024 by 768 include short landscape layouts. The full ring and aircraft door are tested in both camera views. Hand position and physical screens remain to be checked. | [style.css](../src/style.css), [framing.test.ts](../tests/framing.test.ts), [navigation.spec.ts](../e2e/navigation.spec.ts) |
| 384 | Safari insets | Partial | The canvas follows dynamic viewport height. Touch checks in Linux WebKit cover the guidance arrow in both orientations. Physical Safari controls and rotation still need checking. | [style.css](../src/style.css), [navigation.spec.ts](../e2e/navigation.spec.ts), [upgrade.spec.ts](../e2e/upgrade.spec.ts) |

## Performance · 385–405

| ID | Request | Status | Scope or remaining work | Source |
|---|---|---|---|---|
| 385 | Timing by scene | Present | The frame report separates truck, plane, fire, rescue, crash and airport by active phase. Measurements depend on the device and settings. | [main.ts](../src/main.ts), [diagnostics.ts](../src/diagnostics.ts) |
| 386 | Physical device measurements | Device check | No physical iPad mini or iPhone Duo was available. Sustained 30 FPS and the 60 FPS target remain unverified. | [diagnostics.ts](../src/diagnostics.ts), [main.ts](../src/main.ts) |
| 387 | LOD | Present | Simplified distant traffic, culled shop details, merged street meshes and vehicle reuse. | [scene.ts](../src/scene.ts), [avenue.ts](../src/avenue.ts), [bake.ts](../src/bake.ts), [models.ts](../src/models.ts) |
| 388 | Distant simplification | Present | Blocks behind the camera are skipped and small round parts use fewer triangles. Distant facades switch to a combined silhouette. Vehicles use proxies and small shop details disappear in the fog. | [places.ts](../src/places.ts), [avenue.ts](../src/avenue.ts), [scene.ts](../src/scene.ts) |
| 389 | Batching | Present | Simplified distant traffic, culled shop details, merged street meshes and vehicle reuse. | [scene.ts](../src/scene.ts), [avenue.ts](../src/avenue.ts), [bake.ts](../src/bake.ts), [models.ts](../src/models.ts) |
| 390 | Reuse | Present | Simplified distant traffic, culled shop details, merged street meshes and vehicle reuse. | [scene.ts](../src/scene.ts), [avenue.ts](../src/avenue.ts), [bake.ts](../src/bake.ts), [models.ts](../src/models.ts) |
| 391 | Textures over geometry | Present | Compressed models, WebP walls, cached sky illumination, fake light pools and quality-based shadow limits. | [assets.ts](../src/assets.ts), [sky.ts](../src/sky.ts), [places.ts](../src/places.ts), [pack.sh](../art/pack.sh) |
| 392 | Compression | Present | Compressed models, WebP walls, cached sky illumination, fake light pools and quality-based shadow limits. | [assets.ts](../src/assets.ts), [sky.ts](../src/sky.ts), [places.ts](../src/places.ts), [pack.sh](../art/pack.sh) |
| 393 | Shadow cost | Present | Compressed models, WebP walls, cached sky illumination, fake light pools and quality-based shadow limits. | [assets.ts](../src/assets.ts), [sky.ts](../src/sky.ts), [places.ts](../src/places.ts), [pack.sh](../art/pack.sh) |
| 394 | Prelighting | Present | Compressed models, WebP walls, cached sky illumination, fake light pools and quality-based shadow limits. | [assets.ts](../src/assets.ts), [sky.ts](../src/sky.ts), [places.ts](../src/places.ts), [pack.sh](../art/pack.sh) |
| 395 | Reflection budget | Present | Compressed models, WebP walls, cached sky illumination, fake light pools and quality-based shadow limits. | [assets.ts](../src/assets.ts), [sky.ts](../src/sky.ts), [places.ts](../src/places.ts), [pack.sh](../art/pack.sh) |
| 396 | Adaptive rendering | Present | Adaptive resolution, recovery, pooled objects, stable tube buffers and scene cleanup. | [main.ts](../src/main.ts), [scene.ts](../src/scene.ts), [hose.ts](../src/hose.ts), [diagnostics.ts](../src/diagnostics.ts) |
| 397 | Recovery | Present | Adaptive resolution, recovery, pooled objects, stable tube buffers and scene cleanup. | [main.ts](../src/main.ts), [scene.ts](../src/scene.ts), [hose.ts](../src/hose.ts), [diagnostics.ts](../src/diagnostics.ts) |
| 398 | Allocations | Present | Arm targets, pointing rays, hand positions, hose buffers, spray and rain instances reuse memory between frames. Some transient allocations remain. | [expression.ts](../src/expression.ts), [arrival.ts](../src/arrival.ts), [equipment.ts](../src/equipment.ts), [dispatch.ts](../src/dispatch.ts) |
| 399 | Hose buffers | Present | Adaptive resolution, recovery, pooled objects, stable tube buffers and scene cleanup. | [main.ts](../src/main.ts), [scene.ts](../src/scene.ts), [hose.ts](../src/hose.ts), [diagnostics.ts](../src/diagnostics.ts), [equipment.ts](../src/equipment.ts) |
| 400 | Mission cleanup | Present | Adaptive resolution, recovery, pooled objects, stable tube buffers and scene cleanup. | [main.ts](../src/main.ts), [scene.ts](../src/scene.ts), [hose.ts](../src/hose.ts), [diagnostics.ts](../src/diagnostics.ts), [equipment.ts](../src/equipment.ts) |
| 401 | Load selected first | Present | Selecting a vehicle starts a shared load immediately. On the next visit its model loads first. On first use the two models load together. | [assets.ts](../src/assets.ts), [main.ts](../src/main.ts) |
| 402 | Prefetch | Present | Vehicle priority, background crew loading, versioned asset cache and Auto, Speed and Detail options. | [assets.ts](../src/assets.ts), [main.ts](../src/main.ts), [cache-worker.js](../scripts/cache-worker.js), [controls.ts](../src/controls.ts) |
| 403 | Asset cache | Present | Vehicle priority, background crew loading, versioned asset cache and Auto, Speed and Detail options. | [assets.ts](../src/assets.ts), [main.ts](../src/main.ts), [cache-worker.js](../scripts/cache-worker.js), [controls.ts](../src/controls.ts) |
| 404 | Offline | Present | Vehicle priority, background crew loading, versioned asset cache that resumes a cut-off download and takes a new release between drives and Auto, Speed and Detail options. | [assets.ts](../src/assets.ts), [main.ts](../src/main.ts), [cache-worker.js](../scripts/cache-worker.js), [controls.ts](../src/controls.ts) |
| 405 | Graphics settings | Present | Vehicle priority, background crew loading, versioned asset cache and Auto, Speed and Detail options. | [assets.ts](../src/assets.ts), [main.ts](../src/main.ts), [cache-worker.js](../scripts/cache-worker.js), [controls.ts](../src/controls.ts) |

## Engineering · 406–423

| ID | Request | Status | Scope or remaining work | Source |
|---|---|---|---|---|
| 406 | Three.js | Present | Shared Three.js engine with scene builders, character animation and camera modules. | [arrival.ts](../src/arrival.ts), [streetCall.ts](../src/streetCall.ts), [fireground.ts](../src/fireground.ts), [balconyCall.ts](../src/balconyCall.ts), [crashCall.ts](../src/crashCall.ts), [airfield.ts](../src/airfield.ts), [rescueCamera.ts](../src/rescueCamera.ts) |
| 407 | Split arrival | Present | Arrival now coordinates input and the stop. Equipment, partner actions, camera, street incidents and airport work have separate modules. | [arrival.ts](../src/arrival.ts), [equipment.ts](../src/equipment.ts), [partner.ts](../src/partner.ts), [rescueCamera.ts](../src/rescueCamera.ts) |
| 408 | Separate rescue scenes | Present | Separate modules build the fire, balcony, crash and airport scenes. Arrival still directs shared transitions. | [fireground.ts](../src/fireground.ts), [balconyCall.ts](../src/balconyCall.ts), [crashCall.ts](../src/crashCall.ts), [airfield.ts](../src/airfield.ts), [arrival.ts](../src/arrival.ts) |
| 409 | Separate animation | Present | Shared Three.js engine with scene builders, character animation and camera modules. | [arrival.ts](../src/arrival.ts), [streetCall.ts](../src/streetCall.ts), [fireground.ts](../src/fireground.ts), [balconyCall.ts](../src/balconyCall.ts), [crashCall.ts](../src/crashCall.ts), [airfield.ts](../src/airfield.ts), [rescueCamera.ts](../src/rescueCamera.ts), [partner.ts](../src/partner.ts) |
| 410 | Camera module | Present | Shared Three.js engine with scene builders, character animation and camera modules. | [arrival.ts](../src/arrival.ts), [streetCall.ts](../src/streetCall.ts), [fireground.ts](../src/fireground.ts), [balconyCall.ts](../src/balconyCall.ts), [crashCall.ts](../src/crashCall.ts), [airfield.ts](../src/airfield.ts), [rescueCamera.ts](../src/rescueCamera.ts) |
| 411 | Mission data | Present | The operation matrix selects gate, equipment and inspection tasks by level. The terminal types and routes are reusable data. | [routes.ts](../src/routes.ts), [groundOps.ts](../src/groundOps.ts), [missions.ts](../src/missions.ts) |
| 412 | Reusable layouts | Present | Configurable routes, regional scenery, gear data and shared effects. | [missions.ts](../src/missions.ts), [levels.ts](../src/levels.ts), [crew.ts](../src/crew.ts), [groundOps.ts](../src/groundOps.ts), [district.ts](../src/district.ts), [effects.ts](../src/effects.ts) |
| 413 | Gear options | Present | Configurable routes, regional scenery, gear data and shared effects. | [missions.ts](../src/missions.ts), [levels.ts](../src/levels.ts), [crew.ts](../src/crew.ts), [groundOps.ts](../src/groundOps.ts), [district.ts](../src/district.ts), [effects.ts](../src/effects.ts) |
| 414 | Environment effects | Present | Configurable routes, regional scenery, gear data and shared effects. | [missions.ts](../src/missions.ts), [levels.ts](../src/levels.ts), [crew.ts](../src/crew.ts), [groundOps.ts](../src/groundOps.ts), [district.ts](../src/district.ts), [effects.ts](../src/effects.ts) |
| 415 | Interruptions | Present | Run tokens, frame interruption, resource disposal, load retry, background pause and graphics reset handling. | [play.ts](../src/play.ts), [main.ts](../src/main.ts), [scene.ts](../src/scene.ts) |
| 416 | Asset disposal | Present | Run tokens, frame interruption, resource disposal, load retry, background pause and graphics reset handling. | [play.ts](../src/play.ts), [main.ts](../src/main.ts), [scene.ts](../src/scene.ts) |
| 417 | Load retry | Present | Run tokens, frame interruption, resource disposal, load retry, background pause and graphics reset handling. | [play.ts](../src/play.ts), [main.ts](../src/main.ts), [scene.ts](../src/scene.ts) |
| 418 | Resume | Present | Run tokens, frame interruption, resource disposal, load retry, background pause and graphics reset handling. | [play.ts](../src/play.ts), [main.ts](../src/main.ts), [scene.ts](../src/scene.ts) |
| 419 | Save migration | Present | Version 4 saves migrate earlier progress. Local backup, restore and in-memory reporting stay on device. | [save.ts](../src/save.ts), [controls.ts](../src/controls.ts), [diagnostics.ts](../src/diagnostics.ts) |
| 420 | Versioning | Present | Version 4 saves migrate earlier progress. Local backup, restore and in-memory reporting stay on device. | [save.ts](../src/save.ts), [controls.ts](../src/controls.ts), [diagnostics.ts](../src/diagnostics.ts) |
| 421 | Backup | Present | Version 4 saves migrate earlier progress. Local backup, restore and in-memory reporting stay on device. | [save.ts](../src/save.ts), [controls.ts](../src/controls.ts), [diagnostics.ts](../src/diagnostics.ts) |
| 422 | Diagnostics | Present | Version 4 saves migrate earlier progress. Local backup, restore and in-memory reporting stay on device. | [save.ts](../src/save.ts), [controls.ts](../src/controls.ts), [diagnostics.ts](../src/diagnostics.ts) |
| 423 | Privacy | Present | Version 4 saves migrate earlier progress. Local backup, restore and in-memory reporting stay on device. | [save.ts](../src/save.ts), [controls.ts](../src/controls.ts), [diagnostics.ts](../src/diagnostics.ts) |

## Testing · 424–435

| ID | Request | Status | Scope or remaining work | Source |
|---|---|---|---|---|
| 424 | CI | Present | The production run 52868137383 passed. Preview checks also include the four new stop and exploration scenarios in WebKit. | [ci.yml](../.github/workflows/ci.yml) |
| 425 | Original tests | Present | Existing rule tests plus campaign, steering, traffic and separate hard-mode checks. | [drive.test.ts](../tests/drive.test.ts), [street.test.ts](../tests/street.test.ts), [job.test.ts](../tests/job.test.ts), [upgrade.test.ts](../tests/upgrade.test.ts) |
| 426 | Level solvability | Present | Existing rule tests plus campaign, steering, traffic and separate hard-mode checks. | [drive.test.ts](../tests/drive.test.ts), [street.test.ts](../tests/street.test.ts), [job.test.ts](../tests/job.test.ts), [upgrade.test.ts](../tests/upgrade.test.ts) |
| 427 | Steering required | Present | Existing rule tests plus campaign, steering, traffic and separate hard-mode checks. | [drive.test.ts](../tests/drive.test.ts), [street.test.ts](../tests/street.test.ts), [job.test.ts](../tests/job.test.ts), [upgrade.test.ts](../tests/upgrade.test.ts) |
| 428 | Hard progression | Present | Existing rule tests plus campaign, steering, traffic and separate hard-mode checks. | [drive.test.ts](../tests/drive.test.ts), [street.test.ts](../tests/street.test.ts), [job.test.ts](../tests/job.test.ts), [upgrade.test.ts](../tests/upgrade.test.ts) |
| 429 | Interaction tests | Present | Touch scenarios exercise the rescue tools, passenger, bucket, bandages, hydrant, pump and airport equipment. Special call checks jump to the cat and family steps. The ladder test directs the hose automatically. Some combinations remain untested. | [equipment.spec.ts](../e2e/equipment.spec.ts), [upgrade.spec.ts](../e2e/upgrade.spec.ts), [base.spec.ts](../e2e/base.spec.ts), [patrol.spec.ts](../e2e/patrol.spec.ts) |
| 430 | Screenshot comparisons | Present | Pixel comparisons cover two map illustrations and a rendered 3D equipment bay. The 3D baseline uses reduced resolution and Chromium software rendering. | [upgrade.spec.ts](../e2e/upgrade.spec.ts) |
| 431 | WebKit | Present | Playwright WebKit on Linux runs representative flows with touch and synthetic motion. Physical Safari testing is separate. | [playwright.config.ts](../playwright.config.ts), [ci.yml](../.github/workflows/ci.yml) |
| 432 | Screen dimensions | Present | Chromium and WebKit with simulated device sizes, synthetic tilt and touch. | [playwright.config.ts](../playwright.config.ts), [home.spec.ts](../e2e/home.spec.ts), [upgrade.spec.ts](../e2e/upgrade.spec.ts) |
| 433 | Memory soak | Partial | A repeatable 12-trip run logged no page errors. Heap after cleanup went from 11.41 to 12.29 MiB over 4.41 minutes. Longer sessions and native memory on the family devices still need checking. | [soak.mjs](../scripts/soak.mjs), [VERIFICATION.md](../docs/VERIFICATION.md), [trips.csv](../docs/trips.csv) |
| 434 | Audio balance | Partial | Web Audio tests cover gain levels and voice ducking. Listening on both devices is still needed. | [upgrade.spec.ts](../e2e/upgrade.spec.ts) |
| 435 | Save across deploys | Present | A synthetic two-profile save from the earlier site survived a real production reload in an isolated test browser. The offline service-worker upgrade also has an automated check. | [VERIFICATION.md](../docs/VERIFICATION.md), [upgrade.spec.ts](../e2e/upgrade.spec.ts) |

## Extras · X1–X12

| ID | Request | Status | Scope or remaining work | Source |
|---|---|---|---|---|
| X1 | First person | Present | Tap View when driving or flying. At the station or hangar, climb in and tap Look around to see the second crew member. | [scene.ts](../src/scene.ts), [cab.ts](../src/cab.ts), [expedition.ts](../src/expedition.ts), [upgrade.spec.ts](../e2e/upgrade.spec.ts) |
| X2 | Station exploration | Present | Walk into the gear room, terminal and passenger cabin. Inspect nine objects, then use Outside to return to the vehicle search. | [walkabout.ts](../src/walkabout.ts), [expedition.ts](../src/expedition.ts), [upgrade.spec.ts](../e2e/upgrade.spec.ts) |
| X3 | Airport exploration | Present | Walk into the gear room, terminal and passenger cabin. Inspect nine objects, then use Outside to return to the vehicle search. | [walkabout.ts](../src/walkabout.ts), [expedition.ts](../src/expedition.ts), [upgrade.spec.ts](../e2e/upgrade.spec.ts) |
| X4 | Training academy | Present | Practice steering, hose, ladder, crash tools and baggage jobs. | [base.ts](../src/base.ts), [drill.ts](../src/drill.ts) |
| X5 | Pet storm family calls | Present | Cat, storm damage and stranded-family reunion under Special calls. | [base.ts](../src/base.ts), [crashCall.ts](../src/crashCall.ts), [balconyCall.ts](../src/balconyCall.ts) |
| X6 | Mission creator | Present | Pick vehicle, place, season, weather and up to three stops. One favorite per profile. | [base.ts](../src/base.ts), [missions.ts](../src/missions.ts) |
| X7 | Family turns | Present | Take turns on the same device, alternate roles and credit both pictures. | [play.ts](../src/play.ts), [main.ts](../src/main.ts), [base.ts](../src/base.ts) |
| X8 | Cinematic replay | Present | Replay plays recent silent video clips with pause and resume on supported devices. Speed, Calm and unsupported browsers use captured highlights. | [film.ts](../src/film.ts), [replay.ts](../src/replay.ts), [play.ts](../src/play.ts), [expedition.ts](../src/expedition.ts) |
| X9 | Seasons | Present | Fall leaves, winter snow and holiday decorations in the mission editor. | [district.ts](../src/district.ts), [discovery.ts](../src/discovery.ts), [base.ts](../src/base.ts) |
| X10 | Customization | Present | Choose outfit, helmet, vehicle number and livery. | [base.ts](../src/base.ts), [crew.ts](../src/crew.ts), [person.ts](../src/person.ts) |
| X11 | Fireboat | Present | Crew Base → Rescue boat. Throw rings, put out fires and open the next harbor route. Boat records are separate per profile and difficulty. | [expedition.ts](../src/expedition.ts), [patrol.ts](../src/patrol.ts), [fleet.ts](../src/fleet.ts), [marine.ts](../src/marine.ts), [tide.ts](../src/tide.ts) |
| X12 | Helicopter | Present | Crew Base → Helicopter. Steer sideways to line up the winch. Height is automatic. The helicopter has its own progress on the same ten routes. | [expedition.ts](../src/expedition.ts), [patrol.ts](../src/patrol.ts), [fleet.ts](../src/fleet.ts), [marine.ts](../src/marine.ts), [tide.ts](../src/tide.ts) |
