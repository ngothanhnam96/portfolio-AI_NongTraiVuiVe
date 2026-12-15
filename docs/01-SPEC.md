# 01 · Spec

## Goal

A farming game for the web that feels like a premium mobile farm game, but with a Vietnamese
countryside heart: rice paddies, coconut palms, a buffalo, bánh xèo and a girl in a nón lá. It
must look polished with no image files, run on any phone without an install, and keep going
while the player is away.

## Game loop

1. Dig plots, sow seeds, water and fertilise.
2. Wait (or do other jobs) while crops grow through five stages. Catch pests, pull weeds.
3. Harvest. The goods go to the barn.
4. Feed animals and collect eggs, fertiliser and fish. Queue recipes in workshops.
5. Fill villagers' orders for coins and XP, or sell to the market.
6. Level up to unlock crops, buildings, decorations, plots, order slots and land.
7. Come back later: the farm has kept growing, up to 8 hours.

## Requirements

| # | Requirement |
|---|-------------|
| R1 | 9 crops with five growth stages, grow times from 45 s to 45 min; water and fertiliser speed them up |
| R2 | Pests that stop growth, a scarecrow that wards them off, weeds and stones on free grass |
| R3 | 4 animal pens (chickens, ducks, buffalo, fish) fed as a group, with a production timer |
| R4 | 3 workshops with 3-slot queues (5 from level 10) and 9 recipes |
| R5 | An orders board of villagers whose orders can always be made with what the farm owns |
| R6 | Coins, XP, 20 levels and unlocks; land bought in 4 × 4 parcels; decorations placed and moved |
| R13 | At level 10: one free action waters every planted, unripe, dry plot (`waterAll`), announced on the level-up card |
| R12 | At level 10: one action gathers the whole farm (never destroying what will not fit) and every workshop queue widens |
| R7 | Offline growth (capped at 8 h) with a welcome-back summary; daily gift with a streak; 12 achievements |
| R8 | Saved in localStorage; junk or tampered saves never crash the game |
| R9 | Mouse, touch (tap, swipe a tool across plots, drag to pan, pinch to zoom) and keyboard; phone layout; reduced motion |
| R10 | Visual quality first: isometric art, animated crops and animals, day/night, weather, juicy feedback, glassy HUD |
| R11 | All rules pure and deterministic (injectable clock, seeded RNG) so tests can replay anything |

## Out of scope (for now)

- Visiting friends' farms, trading or any server.
- Real payments.
