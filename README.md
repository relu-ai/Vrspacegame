# Vrspacegame

A stealth game in space for VR headsets, running in the browser. You fly a small unarmed ship through an asteroid field. Something armed is looking for you.

**Play it:** open [relu-ai.github.io/Vrspacegame](https://relu-ai.github.io/Vrspacegame/) in the Quest browser and press **Enter VR**. It also runs on a flat screen for a quick look.

It is a prototype, built to find out what makes the idea frightening and fun before any move to Unity.

## Contents

- [How to play](#how-to-play)
- [First person](#first-person)
- [Drift](#drift)
- [Dark Run](#dark-run)
- [Tin Can](#tin-can)
- [The rules of the world](#the-rules-of-the-world)
- [What the hunters know, and every thumb on the scale](#what-the-hunters-know-and-every-thumb-on-the-scale)
- [Changing the rules](#changing-the-rules)
- [Getting started](#getting-started)
- [Project layout](#project-layout)
- [How it works](#how-it-works)
- [Tuning](#tuning)
- [Simulated fights](#simulated-fights)
- [Headset tests](#headset-tests)
- [Publishing](#publishing)
- [Known limits](#known-limits)

## How to play

Somewhere out there is a box. Find it, take it aboard, and carry it to the marker. Your ship has no weapons.

1. **Find it.** Ping (X) and the box pings back: a green arc on your sphere shows which way the reply came from, rock or no rock. The further away it is, the longer the reply takes, at most about four seconds. Up close, look for a very dim green light that blinks, and rocks can hide it. Hunters patrol round it, so their pulses tell you roughly where to look. The sphere round it appears once you are within 10 km.
2. **Take it.** Fly into the sphere round it and stop inside for three seconds while it is winched in. The sphere fills from the bottom up, and turns red if you are moving too fast. Taking it makes no noise anyone else can hear.
3. **Carry it** to the second sphere and stop inside for three seconds. While a sphere is far off it waits near the edge of your view, in the right direction. With the box aboard your ship is 1.6 times as heavy: slower to speed up, slower to stop and slower to turn.

The hunters start on patrol round the box, within about 30 km of it, and stay there until something gets their attention. Hunters are red, and so is everything they send. Your own ping (X) lights up the rocks and shows you the hunters, but any hunter within 125 km hears it and comes looking.

Then there is another box, and it gets harder. Die and you start the same run again with a new box.

| Run | Hunters |
|---|---|
| 1 | 1 |
| 2, 3 | 2 |
| 4, 5 | 3 |
| 6, 7 | 4 |
| 8 on | 5 |

However many hunters there are, only one torpedo is ever in the air.

### Controls (Quest controllers)

| Control | Does |
|---|---|
| Right trigger, half squeeze | Pull a line out of the ship. Its direction is the burn and its length is the power. Nothing happens yet |
| Right trigger, full squeeze | Burn along the line. Let go to stop burning |
| Left trigger | Brake. Up to half a squeeze is silent. Past that, hot thrusters join in: you feel a tap, the jets turn orange and hunters can hear it. From 9 km/s a full squeeze stops you in about 2 seconds and half a squeeze in about 4 |
| X | One ping, with a 2.5 second cooldown |
| Both grips | Hold the view like a ball: turn it, roll it, zoom it |
| Right thumbstick | Turn the view. Click to recentre |
| A | Switch between ways to fly. It remembers your choice |
| Y | Show frame rate and detail level |

**Reading the display.** Small arrows run along the way you are travelling now, further apart and quicker the faster you go. While you draw a burn, a second line of arrows shows where it would take you, with a red ring where it would hit a rock. Ticks on the line mark the power, and it goes red where the engine gets very loud.

The other ways to fly are Point and burn (each squeeze starts from where the ship points, and your wrist steers), Classic (the ship points along your hand and the view follows) and Thumbsticks. "Go there" now lives in its own game, [Vrspacegame-tactical](https://github.com/relu-ai/Vrspacegame-tactical).

With bare hands, pinch right to fly, left to brake, and both to hold the view. Pinging needs a controller.

### Flat screen

Drag from the ship to fly, drag space to turn, scroll or pinch to zoom, `G` to ping, `Space` to brake. `T` fires a test torpedo at you and `F` changes the flight model.

## First person

`/first-person/` is the same game from the pilot's seat: same hunters, physics and mission, built from the same source. Only the view and the controls differ.

| Control | Does |
|---|---|
| Right grip or trigger | Hold the stick. Wherever your wrist is when you take hold is the middle. Tilt left or right to turn, pull back to climb, push forward to dive, twist to roll. Let go and the turn stops |
| Left grip | Hold the speed lever and push it forward or pull it back. It stays where you leave it |
| Left trigger | Brake. Past half a squeeze it can be heard |
| B | Cut the engine and drift: tap to switch, or hold. You can still turn |
| A | Swap the stick between easy (tilt turns, twist rolls) and pilot (tilt rolls, twist turns) |
| X, Y | Ping, frame rate |
| Left thumbstick | Map range, 17 to 112 km |
| Right thumbstick click | Recentre |

**Flight assist** (`src/cockpit.js`). The lever sets the speed you want, along the nose. The ship keeps its real momentum, and the assist pushes away the difference. Up to the click on the lever it never pushes hard enough for anyone to hear, so it is slow. Past the click it pushes harder and louder. The lever turns red whenever your engine can be heard. With the engine cut there is no assist: you go where you were going.

**The view.** The cross is where the nose points. The ring is where you are really heading. The map shows rocks you have seen, hunters you have a clear line to, and the same arcs for pulses as the main game.

**What differs from the main game's rules**

- The assist pushes equally hard in every direction, not just out of the main engine.
- Turning speed is limited to about 50 degrees a second, and the ship slowly rolls itself level in the easy stick setting.
- The map shows a hunter in every direction you have a clear line to, including behind you.
- Nothing slows time.

On a flat screen: drag to steer, scroll or `W` and `S` for speed, `Q` and `E` to roll, `B` to cut the engine, `Space` to brake, `G` to ping.

## Drift

[`/drift/`](https://relu-ai.github.io/Vrspacegame/drift/) is a survey ship, the whole solar system at real scale, and one hunter sent to stop you. There is no window and no camera. You learn about the world through the dish and the screens. The cabin is a working module in the style of a space station: racks of lockers and switch panels, cables along the corners, cargo bags, handrails, LED strips that dim with the reactor. All the equipment and labels are made up. Survey every body, find seven things nobody went back for, and stay unseen.

**The job.** You start docked at Ceres Station with a load for Luna Docks, near Earth. Deliver it and you are paid and loaded for the run back, and so on. Luna Docks is already chosen on the map. The ship's voice talks you through the first run, and the next step is written along the bottom of the big screen. The GUIDE switch, bottom right of the right-hand panel, turns that off or starts it again. Surveying the planets and finding things is still there for anyone who wants it.

**Docking.** Arrive and the ship holds off the station. Lock the dish on the station's beacon and the berth approach starts: drive lever for forward, THRUSTERS to keep the square centred, under 2.1 m/s and inside 1.8 m.

**Moving about.** You float. Grip (the side button) near a wall, a console, a rung or the couch takes hold. Move your hand and you move. Let go and you drift at the speed you pushed, slowing a little, and you bounce off the walls. The thumbstick turns you 30 degrees. A or X puts you back in the couch, facing the scope. The survey log is on the bulkhead behind you. On a flat screen: click to use things, drag to look, WASD and Q E to float, R for the couch.

**The cockpit.** Every control works. Three displays run across the front. The left one shows MAP, NAV or JOB, the middle one is the scope, and the right one shows SYS (with breaker resets), SEEN, WPN or LOG. The small buttons under each screen choose the page. The lit buttons down the side change with the page and say on their caps what they do. On the scope page they set how wide the band is (20, 40 or 90 degrees), and DISH TO TGT swings the dish onto the target. Above the displays is the warning strip: amber is a caution, flashing red a warning, green is good news (LOCK, SAFE ZONE). The pedestal holds the flight buttons, RADAR, FLARE, the DISH dial, COURSE and the guarded TORP FIRE. The left console has the reactor, breakers and drive lever, the right one the thrusters and the GUIDE switch. The handles in front of the displays and along the consoles are good to push off from.

**The scope** is the big screen. The top band is 40 degrees of sky around the DISH dial, with newest at the top. The strip underneath is all 360 degrees, with a box showing where the dish is. Touch the strip to throw the dish round. Everything has a strength, and so does the noise. Your own lit drive raises the noise everywhere, and the sun drowns 14 degrees around it. Stations, known finds and the body you are holding at have names on the scope. The hunter never does. Hold the dish within 5 degrees of something louder than the noise and the lock fills: about 3 seconds for a strong contact, longer for a weak one, never for noise. Once LOCKED, the dish follows it by itself until it is under the noise for 3 seconds.

**Getting around.** Touch the map to choose a target. ZOOM switches between SYSTEM (distance from the sun squashed, direction kept), LOCAL (1.8 billion km across) and NEAR (60 million km across). GO THERE flies the ship there at the g on the lever: it accelerates, turns over and brakes, and goes round planets in the way. STOP kills your speed. FACE IT points at the nearest torpedo, then what the dish is on, then where you last saw the hunter. COURSE points the nose by hand. TIME sets a minute, an hour or a day for each second.

**Surveying.** Arrive close and slow and you hold station. Lock the dish on the body and hold it for 6 seconds. Some surveys point you to a find. Loud finds can also be heard if you pass near enough with the dish. Docking at a station repairs, rearms and saves.

**Being seen.** SEEN FROM is the distance at which you can be spotted, in every direction. A running reactor is seen at 2.5 million km (0.3 million with it off). A lit drive is seen at 200 million km at 1 g, rising with the square root of g, half as far from the front, and only 5% as far straight ahead of the nose. Flashes (reactor start, radar, launching) and firing the guns make you brighter for a while. With the reactor off, the cabin cools and at -18 °C you go to sleep. Planets and moons at least 1,000 km across block sight, hearing, radar and torpedoes. Anyone within 3 degrees of the sun, and nearer than it, cannot be seen.

**The hunter** plays by the same rules. It only knows where you are when you are inside your own SEEN FROM in its direction, with a clear line. Then it gets a 2,000 km fix. After that its guess spreads: about 63,000 km after an hour, 37 million km after a day. It hunts the guess at 1.5 g, standing 3 million km off. With no fix, or after 3 days, it searches stations and the bodies near where it last had you. It uses radar when it is within 40 million km and unsure. It fires a torpedo (12 g, 3 aboard, one at a time, at most one every 10 hours) only with a fix under an hour old, within 9 million km, and with a clear line. Inside 500,000 km it uses a railgun, which needs 18 seconds of you coasting straight. **Nobody fires within 3 million km of a station.** Kill it (two torpedo hits, one more for each hunter you have killed before, up to four) and another one comes from Earth 25 days later, knowing roughly where you were.

**Fighting.** Torpedoes show red on the scope. GUNS on, the torpedo within 130 degrees of the nose, and the dish LOCKED on it: the guns fire by themselves in the last 7 seconds. A FLARE fired while you are dark (side-on shine under 800,000 km) fools it. A moon also works. Your TORPEDO needs the dish LOCKED on the hunter and a clear line. It hits 50% of the time. With the dish on the hunter you can overhear its crew.

**Thumbs on the scale**

- There is no gravity. Orbits are perfect circles on a flat plane, and planets move on fixed timetables.
- GO THERE flies the trip for you, and the drive cuts itself when a job is done. Time slows by itself for arrivals, torpedoes, the railgun, holes, likely crashes, and while the nose swings during GO THERE.
- Arriving at a station with a torpedo still chasing you brings it to within 34 seconds.
- In port, time runs at 10 minutes a second.
- Nobody hunts you until your first delivery. The hunter then comes from near Jupiter two days later, knowing nothing. Your body is not pushed by the drive: floating about while it burns would make you sick.
- The numbers, SEEN FROM and the map's red ring are exact. The ring is how far the hunter could have flown at 1.5 g since you last had it. The map shows the hunter only where you last had it.

`src/drift/world.js` has the rules, with no drawing in it. `node tools/sim/drift.mjs 6 20` lets test explorers loose in it. Every screen is drawn into one 2048 x 1024 picture, then shown a dot at a time through an LCD shader with red, green and blue stripes.

## Dark Run

[`/dark-run/`](https://relu-ai.github.io/Vrspacegame/dark-run/) is a separate game. You own a small sealed ship with no windows, 600 credits and no instructions. There are seven ports round a ringed planet, five moons, and nine other ships with their own business. Buy, sell, smuggle, rob, salvage, hide. Nobody tells you what to do.

Point at or touch a control and pull the trigger. A or X recentres. It saves when you dock.

**The world**

- Haulers carry goods between ports and change the prices. Pirates wait cold behind moons and jump haulers. Patrols roam, answer maydays and fight pirates. All of it happens whether or not you are there.
- A destroyed ship leaves a wreck, with cargo, until somebody takes it. You can dock with one.
- Ports run out of things and pay double. You learn which by listening to ports and haulers with the dish. It then shows in the prices on the map.
- Moons and the planet block sight, hearing, radar and torpedoes. The rings hide 70% of you, and grind the hull above 14 km/s.

**At a port.** Touch something on the left screen and the map shows what every port pays for it. LOAD and UNLOAD. Orange goods are contraband. Anchorage and Kestrel Yard search you when you dock, take it, and fine you 150 a crate. Free ports sell new papers, torpedoes and better kit. Touch a place on the map, then CLAMPS.

**Flying.** You have one engine and real momentum. GO THERE points the nose so that a burn puts you on course, correcting any drift, and goes round anything solid. STOP points it so that a burn kills your speed. You decide how hard, how long and when. COURSE points it by hand. The bar on the right screen shows how far you need to stop, at 1 g and at 3. TIME runs at x20, x75 or x200. Get within 5,000 km at under 6 km/s and you dock by hand.

**Being seen.** The orange shape on the map is how far your light carries in each direction. The reactor makes it big, the drive huge. It is thinnest off the nose. With the reactor off the cabin freezes, and at -18 you go to sleep. RADAR shows you everyone within 340,000 km with a clear view, and tells them where you are.

**Trouble**

- **Patrols** hail you when they get curious. PAPERS always work if you are carrying nothing illegal and are not wanted. Otherwise you have one false set, which works once on each ship.
- **Pirates** want cargo. UNLOAD in flight throws out a crate. Empty the hold and they leave you alone. An empty ship is not worth their time.
- **Torpedoes:** GUNS on, within 130 degrees of the nose, and keep the dish on it for a track. Or a FLARE while you are dark. Or a moon.
- **Railguns** (patrols, inside 190,000 km) need about 18 seconds of you falling straight. Any shove with THRUSTERS spoils it.
- **Holes** cost 1.1% of your air a second each. Hand on it, hold for 1.5 seconds. Tripped breakers are on the left.
- You can fire back. TORPEDO goes for whatever the dish is on: it always kills a hauler, a pirate 65% of the time, a patrol 40%. A patrol that sees you do it makes you wanted.

**Thumbs on the scale**

- The numbers, the orange shape and the warnings are exact. The map shows others where you last had them, fading with age.
- STOP cuts the drive when you have stopped. Time slows by itself for torpedoes, hails, collisions, and the last of an approach.
- A torpedo still chasing you when you start docking is brought to within 34 seconds.
- Destroyed ships are replaced by new ones, pirates from far out. Patrols forget you when you dock, unless you are wanted.
- HINTS, on the right panel, makes the likely next control glow. It starts off.

`src/run/world.js` has the rules, with no drawing in it. `npm run sim:dark` lets different kinds of captain loose in it. The voices were made with [Kokoro](https://github.com/thewh1teagle/kokoro-onnx), from `tools/voices/`.

## Tin Can

[`/tin-can/`](https://relu-ai.github.io/Vrspacegame/tin-can/) is a separate game with the same premise and no window. You sit in a sealed cabin and know only what the screens say. Every control is a switch, lever, knob, button or touchscreen: point at it or touch it, and pull the trigger. Thumbsticks do nothing. A or X recentres.

Everything comes down to two things: **noise** and **heat**. The middle screen always shows how far each one carries.

| Where | What |
|---|---|
| Left panel | Battery, then a breaker each for pumps, reactor, gyro, sensors, drive. RUN SILENT. Cargo BAY, CLAMP, REEL |
| Front, left screen | Listening. Compass bearing across, time down. It says which way a sound is, never how far. Touch a trace, or turn LISTEN, to put your ear and the camera on it. MARK draws that bearing in the tank |
| Front, middle screen | The job, your noise and heat, and six lamps |
| Front, right screen | The camera. It looks along the nose while you fly. A green arrow at its edge says which way the target is. Choose a sound on the left and it looks there instead, finding the height by itself. NOSE brings it back. ZOOM. TRACK takes hold of what you are listening to |
| Table | The tank: solid rocks in a 12 cm deep box, with height lines. An orange band marks where a rock crosses your level. The white line is where you are going, with a tick every ten seconds, and it ends in a red mark at a rock you will hit |
| Right panel | SPEED lever, STICK, FLIP, BOOST, the STEADY switch, and the ball |
| Overhead | EJECT |

**The ball** shows every direction from where you sit. The middle is your nose, the ring is where you are going, green is the target.

**Flying.** Take hold of the STICK and turn or move your hand: the nose goes that way until you bring it back or let go. SPEED is how fast, and silent up to the green mark. With STEADY on, the stabiliser keeps the ship going where the nose points, stops it when the lever is OFF, and nudges it clear of a rock you would only brush. It does not steer, and you can still fly straight into things. FLIP swings the nose half round. BOOST is a short hard kick, very loud and very hot. Switch STEADY off for one engine and real momentum: to stop, lever off, FLIP, burn.

Running silent cuts the engine. You keep the speed you had, and the stick bends your path slowly with cold gas, which nobody hears.

**Heat.** The reactor makes it, and so does burning, boosting and shooting. Radiators throw it out, and any hunter with a clear view can feel that. RUN SILENT shuts the radiators: you almost vanish, and the heat builds inside until the reactor trips and the relief valves give you away. Switching the reactor off stops it building, but leaves you on the battery with no engine. SINK puts your heat into a lump of metal and throws it out of the side, with chaff. You have three.

**The job.** PING and the cargo answers with a direction. Move sideways and ping again: it is roughly where the lines cross. Stop within 3.5 km of it, under 2.4 km/s. BAY open, CLAMP on, hold REEL.

**The hole.** Cargo goes to a tunnel through a ring of boulders. A green line shows the way in. Its watchers notice noise or heat inside 55 km, if it lasts 3 seconds. Reach it unnoticed for full pay. If they notice you, you get half, and every hunter learns roughly where you are. The net draws you to the middle from 11 km out, and catches you under 7 km/s; faster, and you shoot out of the other side. So: line up outside 55 km, BOOST, RUN SILENT, glide.

**Hunters** are not the ones from the main game. They have no light and no laser.

- They dash, then drift. Dashing, they are loud and hear 40% as far. Drifting, they almost disappear from your listening screen, and that is when they hear best.
- When they suspect something they stop and ping. You hear it pass over you. If it bounces back, PINGED lights up. A rock in the way stops it. So does chaff. Within 1.5 km of a rock, or nose on to them, you are harder to find.
- They remember for about 30 seconds. What one is sure of, others nearby hear about roughly.
- Sure enough for 3 seconds, at 20 to 85 km, they fire a torpedo. One in the air at a time. Inside 29 km they use guns.

**Torpedoes** go for whatever is loudest and hottest in front of them. Go cold and quiet, or leave a sink behind. Or shoot: nothing warns you of one except a click for a new sound and a thin pale double line. Put your ear on it, TRACK, GUN on, wait for the lead to settle with your engine quiet, FIRE inside 37 km.

**Your gun** on a hunter will not sink it, but can knock out its ears for 25 seconds.

**Thumbs on the scale**

- In your favour: the lamps for HEARD, SEEN HOT and HAS YOU are always right, even through rock. The noise and heat distances are true. ROCK AHEAD knows about rocks you have not seen yet. Rocks within 19 km find their own way into the tank, and the cargo does, exactly, inside 17 km with a clear view. Until then its direction is out by up to about a degree. The gun hits by chance, which rises with the lead and as the target closes. The way into the hole has been cleared of rocks. A delivery refills sinks, mends 40% of the hull, and adds 200 rounds. On run 1 there is one hunter.
- Against you: all hunters start out round the cargo. They know it is there, though not where you are. When you take it, any that have not noticed you move to the hole, and from run 2 another waits there. Nothing mends itself between deliveries. Cargo makes you 15% slower. Damage trips breakers.
- Neither: hunters always know where rocks are. The hole's ring cannot be moved by blasts.

**Money.** Run 1 pays 100, run 2 pays 200, and so on, with up to four hunters. Eject and you keep it. Die and you lose it all and start again at run 1.

## The rules of the world

**Flight.** You keep all the speed you build up, in the direction you built it. Turning the ship does not turn its path. Nothing slows you down but the brakes, another burn or a rock. There is a top speed of about 13 km/s, to keep it playable.

**Ships are heavy objects.** Each hull is a solid box with a size, a main engine and small thrusters at each end (`HULLS` in `src/sim.js`). Hitting a rock off-centre knocks a ship into a turn. A hunter is about 2 km long and needs about 14 seconds to flip right round. Where it points and where it goes are separate, so it slides on its side thrusters while it searches and shoots, and only swings round to light its main engine when it has to chase.

**What gives you away**

- *Your engine*, by how hard you burn and which way. Up to about a third of full power is silent, whatever is listening. Side on, half power carries about 7 km, three quarters about 22 and full about 137. Multiply by 1.5 if your exhaust points straight at the hunter, and by 0.6 if you are flying at it. A rock in the way cuts the range by 40%. Drifting is silent.
- *Braking past half a squeeze.* A full squeeze carries about 8 km side on.
- *Your ping.* It carries 125 km. It travels at a fixed speed, so a hunter 85 km away hears it about a second and a half later. It gives only a rough direction and distance, rougher from further off, and nothing about which way you are moving. So ping, then be somewhere else.
- *Hitting a rock.* From about 30 km for a bump to 137 for a crash. Rocks do not muffle it.
- *Light.* A searchlight that stays on you for 0.8 seconds has you, however cold and quiet you are.
- *Being close.* Inside 8 km with a clear view a hunter notices you without the light.

**What you can see and hear.** Rocks and ships are dark shapes against a dark sky. A hunter is drawn like any other object and is hidden when a rock is in front of it. Your ping lights up what it touches for a few seconds, hunters included. You hear their pulses, quieter with distance, and a mark on your sphere shows where each came from.

**A hunter on patrol** has its light off. It works from rock to rock around the last trace it had, ever wider as that ages, and sends a pulse every 5 to 7 seconds. The pulse finds you only if your engine is lit as it passes. A faint noise makes it drift over for a look.

**A hunter that has heard something** turns on its light, which takes a second to warm up. The beam is 8 degrees wide and reaches 160 km. It imagines 120 places you could be, drifting the way you might be drifting. It crosses off the ones it can see are empty, and when most of those left are behind rock it flies round to look there. If it runs out of ideas it thinks wider. After 22 seconds with nothing it goes back to patrol.

**Torpedoes** are for beyond 42 km. After the light has you, the laser holds you for under a second and then one leaves. They keep their momentum like a ship, with a thruster slightly stronger than yours, and they lead your turns. The laser is what guides them: break the line and they fly to where they last had you and go off there. If your engine is still loud, the hunter keeps sending them to the noise. A rock stops one. About a second from impact they commit, and you hear the countdown. Inside 3.75 km of the fireball with nothing in between, you die. Further out the shock breaks and throws rocks, splinters wear down your hull, and the haze hides you from lights and lasers for a while.

**Guns** are for inside 72 km, so between 42 and 72 you can get both. They are at their best inside 27 km. At 55 km they scatter twice as widely. You hear the barrels spin up for a third of a second, then get bursts of up to 1.4 seconds, then about 0.7 seconds while they cool. Each burst starts wide and walks in on you. Every round is a real object: it can miss, and it can be dodged. From 40 km it takes a second to reach you, and close in hardly any time at all. Sit still and they will kill you, quickly inside 20 km. About 33 hits kill you. Rounds smash into rocks without breaking them, and dust does not stop them. The guns allow for your speed and for how fast you are speeding up, both about a fifth of a second out of date. Running in a straight line does not save you. Changing course does. They keep firing for half a second at the place where they lost you.

**What tends to work.** Against a torpedo, burn hard across its path. Against guns, get behind a rock, then keep going. Against the light, be behind something before it comes round. Then go cold.

## What the hunters know, and every thumb on the scale

No hunter reads your position and acts on it, except through the senses above. This is everything else: each place where the game tells a hunter something, rounds something off, or helps one side.

**Helps the hunters**

- Hunters start 12 to 30 km from the box and patrol round it. They are told where the box is, and nothing about you.
- One that has lost you leaves: after 17 quiet seconds if it is more than 275 km away, or after three quiet minutes if it is more than 120 km away. A new one arrives 17 seconds later near the place the box was, or about 85 km from you if you are still close to it.
- When one hears you, the game takes your true place and speed and adds an error. The fainter the sound, the bigger the error. A real listener could not tell your speed so easily.
- Light on you shows it your exact place and speed. So does a lock.
- A rock has to hide you for about a third of a second before a lock breaks.
- Hunters within 175 km of each other share what they know every 2 seconds, with an error of about 4.5 km.
- They never run out of torpedoes or rounds.

**Helps you**

- You start each life with one free ping that the hunters do not hear. The box does not reply to it.
- Only you can hear the box reply.
- When you deliver, every hunter disappears and new ones start round the next box.
- Your brakes are far stronger than they should be, and silent up to half a squeeze, so you can get the ship back under control.
- Time slows to about a third while you hold or turn the view. Hunters slow down too.
- Your hull repairs itself when nothing has hit you for a few seconds.
- The field is cleared and you are moved clear of rocks when you restart.
- Your ping marks the direction of every hunter within 190 km on your sphere, even through rock. You see the ship itself only with a clear view.
- A nuke going off close to where a hunter thinks you are makes it lose its lock and hold fire for a few seconds.
- The box and the marker are always placed in open space, near a rock to hide behind.

**Plain fudges**

- Everything happens 3.6 times faster than real time, and you can hear things in a vacuum.
- A round flies straight until it hits something, but is removed after about 110 km. It passes through other hunters.
- A round checks for rocks when it is fired, so a rock that moves into its way afterwards does not stop it.

If you find something that is not on this list, it is a bug.

## Changing the rules

[`/tune/`](https://relu-ai.github.io/Vrspacegame/tune/) has a slider for every number worth playing with: guns, torpedoes, hearing, the searchlight, hunters, your ship and the box. The numbers on this page describe the standard version.

- The game uses whatever is set there, saved or not.
- Save as many named versions as you like, switch between them, or go back to Standard.
- Versions live in the browser you made them in. **Copy link** puts one in a link, so you can open it on another device.

To make a version the standard one, change the built-in values listed under [Tuning](#tuning).

## Getting started

You need Node 18 or later. The tests also need Python 3 with Playwright.

```sh
npm install
npm run build     # writes index.html
npm run serve     # http://localhost:8000
```

WebXR needs `https` or `localhost`. To try a local build on a headset, forward the port over USB with `adb reverse tcp:8000 tcp:8000` and open `http://localhost:8000` on the Quest.

## Project layout

```
index.html            Built page, served by GitHub Pages. Do not edit by hand
src/
  main.js             Rendering, input, sound, scanning and the frame loop
  sim.js              Physics: ships, rocks, torpedoes, blasts, heat, line of sight, G
  enemy.js            The hunters: what they sense, decide and do
  guns.js             Their point defence guns, and every round in flight
  tune.js             Every tunable number, and saved versions of them
  tuner.js, tune.html The page for changing them
  cockpit.js          First person flying: stick, lever and flight assist
  mission.js          The box, the drop, and how the runs get harder
  page.html           Page shell that the build fills in
  run/                Dark Run: world.js (rules), run.js (the cabin), deck.js (controls), outside.js (the camera), voice.js
  can/                Tin Can
    ship.js           Everything aboard, and its rules. No drawing
    can.js            The cabin: panels, controls, screens, hands
    hunter.js         What the hunters hear, feel and do, and their torpedoes
    tank.js           The box of rocks in the table
    dress.js          Hoses, foil, worn paint, lit keys
    kit.js, sounds.js Lines, letters and metal. Noises
tools/
  build.mjs           Bundles src/ into index.html
  sim/                Simulated fights, run in Node with no graphics
tests/
  harness.py          Emulated Quest 3 in Chromium
  run.py              The headset tests
  can.py              The same for Tin Can: works every control with a controller
```

Everything but `main.js` stays off the screen, so whole fights can run in Node. They are also the parts worth carrying over to another engine.

## How it works

**Units.** One unit is 250 m. The simulation runs 3.6 times faster than real time, so the constants in `sim.js` are in simulation seconds.

**Several hunters.** `w.foes` holds them all, each with its own senses, beliefs, searchlight, laser, guns and torpedoes. `w.want` is how many there should be, and `arrive(w)` adds one. `w.foe` is only a shortcut to the one that matters most to you right now. Add `?hunters=3` to the address to try it (up to 6).

**The state** is one plain object, `w`: your ship `w.s`, the hunter `w.foe`, torpedoes `w.ts`, rocks `w.rocks`, moving rocks `w.loose`, splinters `w.shrap` and blast haze `w.clouds`. Each step queues events in `w.ev`, which `main.js` turns into sound, light and vibration.

**The asteroid field** is endless. Space is split into 6.5 km cells, and a hash decides whether each holds a rock, so the field is the same every time you pass. A rock always sits fully inside its own cell, which keeps line-of-sight checks cheap.

**Moving rocks.** A blast takes rocks out of the grid and into a capped list of moving bodies. They slow, come to rest, and freeze when far away.

**Drawing rocks.** Each shape is drawn in batches at several levels of detail. Inside visual range a rock shows the faces your ship has seen. Beyond it you get an outline. If the frame rate drops, detail goes first and then range.

**Torpedo guidance.** `meet()` in `sim.js` finds the one direction to burn in, held, that brings the torpedo to its target. The same sum covers closing in, overshooting and coming back.

`FOE.footsteps: true` in `src/enemy.js` switches on another rule: on patrol the hunter is deaf except as one of its pulses passes over you, so you can move between them.

**The hunter's** two moods are in `prowl()`. The older states in `decide()` only run when `FOE.bold` is off. `track()` is its hearing and its searchlight. `e.est` is where it believes you are, `e.fix` how good its hearing fix is, `e.ghosts` the 120 places it thinks you could be, `e.look` where the light points and `e.lock` whether it has you.

**Sound** is synthesised with Web Audio. There are no audio files.

## Tuning

| What | Where |
|---|---|
| Thrust, sensor ranges, torpedo speed and fuse | `K` in `src/sim.js` |
| How heat turns into range | `seenFrom` in `src/sim.js` |
| Fireball, shock reach and speed | `FIRE`, `BLAST`, `FRONT` in `src/sim.js` |
| Haze size and how long it hides you | `DUST` in `src/sim.js` |
| G tolerance | `GEE` in `src/sim.js` |
| Limits on moving rocks and splinters | `LOOSE`, `SHRAP` in `src/sim.js` |
| Hunter senses, patience and salvo | `FOE` in `src/enemy.js` |
| Guns | `GUN` in `src/guns.js` |
| Box distances, winch time, weight | `JOB` in `src/mission.js` |
| How the runs get harder | `threat` in `src/mission.js` |
| Scan range, visual range, scan speed | `RANGE`, `EYE`, `FAST` in `src/main.js` |

`FOE.bold: true` is the current hunter, which never hides. Set it to `false` to bring back an earlier one that goes cold, uses cover and has to build a firing solution.

## Simulated fights

Simple autopilots fly against the real rules, which is how the balance was set. Compare results before and after a change. They are not a guide to how a person will do.

| Command | Answers |
|---|---|
| `npm run sim` | How often do three kinds of pilot finish the job, and what kills the rest? |
| `npm run sim:torpedoes` | A hunter has just found you. What works? |
| `npm run sim:guns` | How deadly are the guns, by distance and flying? |
| `npm run sim:search` | How fast does it find you after a ping, and does it ever find a ship that stayed quiet? |
| `npm run sim:dark` | Do different captains survive in Dark Run, and who gets rich? |
| `npm run sim:can` | Can Tin Can be finished using only its controls? |
| `npm run sim:physics` | Do repeated blasts stay stable? |

Some take several minutes. The pilots cannot see, so they are told where the box is whenever they have a clear line to it. They play worse than a person in most ways: they do not listen, learn or plan.

## Headset tests

```sh
pip install playwright && playwright install chromium
npm run build && npm test
python3 tests/run.py scan     # only tests with "scan" in the name
```

They load the built page in an emulated Quest 3, work the controllers and check what happens. Screenshots go to `tests/out/`. Rendering is in software, so they are slow and say nothing about real frame rates.

Opening the page with `#test` exposes its internals as `G_` in the console.

## Publishing

GitHub Pages serves `index.html` from the `main` branch. Run `npm run build`, commit the result along with the source, and push. The site updates in a minute or two.

## Known limits

- Frame rate on a real Quest has not been measured. Press Y to see it.
- Enemy behaviour is tuned against autopilots, not people.
- In the Classic scheme the view turns to follow you under thrust, which some people will find uncomfortable.

## Built with

[three.js](https://threejs.org) for rendering, [esbuild](https://esbuild.github.io) for bundling, [IWER](https://github.com/meta-quest/immersive-web-emulation-runtime) for headset emulation, and the [Share Tech Mono](https://fonts.google.com/specimen/Share+Tech+Mono) typeface.
