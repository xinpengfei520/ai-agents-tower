# Spatial Vision / 空间愿景

> Captured 2026-12-02. This is a product direction note, not an implementation plan.
> The data/credential architecture is in [integration.md](integration.md).
> The guiding rule: **the building mirrors reality; it does not invent it.**

## Decisions (2026-12-02)

1. **Desk, not floor.** An agent gets a desk on its department floor. No agent
   gets an exclusive floor.
2. **Organizer-driven meetings.** **Claude Code is the organizer** and emits the
   meeting event **through autoloop**. The tower does not invent meetings.
3. **Buildings.** Building 1 is the local Mac (worker/development environment).
   Building 2 is ECS, hosting the production Hermes and autoloop services.
4. **Onboarding queue.** New agents queue for onboarding, one ceremony at a time.
5. **Offboarding is required.** Triggered only by the source event
   `agent.removed`; transient offline is not offboarding. Removal during
   onboarding is rare and gets no special animation path.
6. **Department floor naming.** A full department gets a numbered floor:
   `Content 2`, then `Content 3`, and so on.
7. **Meeting capacity.** Hard maximum is **4 participants**. A meeting with more
   than 4 is rejected; the tower does not truncate it or open an overflow room.
8. **Growth caps and overview.** Maximum **10 floors per building** and **6
   buildings per campus**. No floor compression. At the cap, **reject new agent
   onboarding** and show a capacity warning; there is no manual override. At **3
   buildings**, the campus overview becomes **available**, but the app keeps the
   current building focused (no auto-switch).

## 1. One sentence

A live campus where every real agent or bot is a robot with a home, a commute, a
desk and a job — and the architecture grows as the fleet grows.

## 2. Spatial hierarchy

```text
Campus
└── Building        one machine / host
    ├── Lobby       arrival, reception, badge check
    ├── Floor       department / team
    │   ├── Desk    one agent per desk
    │   └── Meeting room
    └── Elevator    connects floors and the lobby
```

One building represents one machine. A campus can contain several buildings, one
per server or host. Each building has its own lobby, elevator, floors, meeting
rooms and agents.

Agents do not get an exclusive floor. An agent's home is a **desk on its
department floor**; the floor is shared with the rest of the department.

Hard caps: **10 floors per building**, **6 buildings per campus**. At **3
buildings**, the campus overview becomes available, but the current building
stays focused; the app does not auto-switch.

## 3. New agent = new robot, no frontend change

Adding a data source must not require editing the UI.

- A connector emits a new stable agent ID.
- The scene allocates a building, department floor and desk from `mapping.json`.
- A robot is created and the onboarding sequence starts.
- If no mapping exists, the allocator places the agent on the least-full
  compatible **department floor**. If that floor is full, the capacity policy
  adds another floor for that department; it never gives the agent an exclusive
  floor.

The same rule applies to a new bot, a new Hermes profile, or a new autoloop
worker. The frontend only knows the canonical `Agent` model.

## 4. Onboarding ritual

A new agent should feel like it joined the company, not like it popped into
existence.

Proposed sequence:

1. The roster detects an unseen stable agent ID.
2. A car pulls into the plaza and drops the robot at the lobby.
3. The robot walks through reception, checks in / gets a badge.
4. It takes the elevator to its assigned floor.
5. It walks to its desk, sits down, and the monitor boots.
6. Its first real task begins; a quiet toast says “X joined”.

Rules:

- Play once per agent; persist `onboardedAt` by stable ID.
- If several agents arrive at once, **queue** the ceremonies FIFO and play one at
  a time; live status updates continue in the background.
- Do not block live status updates while the ceremony plays.
- Provide “skip” and “replay” (replay is a local animation, not a data event).
- Respect reduced-motion and mobile: a shorter version, or a single floor-level
  arrival animation.

### Offboarding (required)

A removed or retired agent gets a move-out sequence:

1. The source emits `agent.removed`.
2. The robot packs its desk and returns its badge.
3. It takes the elevator down, crosses the lobby, and gets into a car.
4. The desk becomes available for the next agent.

Transient offline, rate-limit pause or a temporary disconnect is **not**
offboarding. Offboarding also queues behind onboarding rather than overlapping.

The ceremonies are presentation only. They must not create fake tasks or fake
events.

## 5. Meeting rooms

A meeting room is a first-class space, not a decoration.

- A room has a capacity (for example 4–8 seats), a table, a screen and a door.
- Multiple agents/bots can walk or take the elevator to the room.
- A meeting has a topic, participants, a start/end time and a source.
- A room holds at most 4 people. When it is full, a different meeting uses
  another room; a single meeting never grows beyond 4.
- After the meeting, agents return to their desks.

Meeting source:

- **Claude Code** is the organizer. It emits the meeting event **through
  autoloop** (autoloop is the transport, not the organizer).
- The event carries the organizer, participants, topic and time.
- The tower does not infer a meeting from idle agents, and does not create
  manual/fake meetings to fill the room.
- **Hard cap: 4 participants.** A meeting event with 5 or more participants is
  rejected; the tower does not truncate the list or open an overflow room.

Do not invent meetings when there is no source. An empty room is a valid state.

## 6. Vertical growth

Floors are not fixed.

- When a department runs out of desks, or meeting rooms are full, the building
  can add a floor.
- A short construction sequence (scaffolding, crane, new slab) makes the growth
  legible.
- The elevator shaft, floor signs, camera fit and lighting extend with it.
- **Layout decision:** agents sit on their department floor. New capacity means
  another department floor (or a meeting floor), never an exclusive agent floor.
- A department floor can be repeated (for example “Content 2”) if one floor is
  full; the department identity stays, the desk count grows.
- **Hard cap: 10 floors per building.** No 11th floor, no floor compression. At
  the cap, place the agent in another building with capacity; if no building has
  capacity, **reject the onboarding** and show a capacity warning. No manual
  override.
- No floor compression is needed; the campus overview handles scale.

## 7. Multi-building campus

One building = one machine.

- **Building 1:** the local Mac, the worker/development environment.
- **Building 2:** the ECS host, carrying the production **Hermes and
  autoloop** services.
- Today the local Mac also runs a Hermes gateway and an autoloop worker. The
  bridge treats ECS as the authoritative production building; the local Mac
  building can show local worker/dev activity.
- The exact host label and source list live in config, not hardcoded in the UI.
- A campus holds at most **6 buildings**. A 7th building is rejected with a
  capacity warning; no manual override.
- With 1–2 buildings, the building view is the main view. At **3 buildings**, the
  campus overview becomes **available**, but the app stays on the current
  building; the user chooses when to switch.
- The campus view shows all buildings, their health, agent counts and spend.
- Click a building to enter its lobby and floors; zoom out to the campus.
- A new machine triggers a construction sequence and then move-in.
- Each building can have its own floor count (max 10) and meeting capacity.

This makes the dashboard match reality: agents are not floating in one abstract
tower; they run somewhere.

## 8. Data model additions

```ts
type Campus = { id: string; buildings: Building[] };

type Building = {
  id: string;
  name: string;
  host: string;              // machine / node label
  sourceIds: string[];       // connectors reporting into this building
  floors: Floor[];
};

type Floor = {
  id: string;
  buildingId: string;
  name: string;
  kind: 'department' | 'meeting' | 'lobby' | 'studio';
  rooms: Room[];
  desks: Desk[];
};

type Room = {
  id: string;
  floorId: string;
  kind: 'meeting' | 'lobby' | 'studio';
  capacity: number;          // meeting rooms: hard max 4
};

type Desk = {
  id: string;
  floorId: string;
  agentId?: string;
};

type AgentHome = {
  agentId: string;
  buildingId: string;
  floorId: string;
  deskId: string;
  lifecycle: 'arriving' | 'onboarding' | 'active' | 'leaving';
  onboardedAt?: number;
};

type Meeting = {
  id: string;
  buildingId: string;
  roomId: string;
  organizerId: string;       // Claude Code (emits through autoloop)
  topic: string;
  participantIds: string[];  // length <= 4; >4 is rejected
  startsAt: number;
  endsAt?: number;
  source: string;
};

type SpatialEvent =
  | { type: 'agent.removed'; agentId: string }      // source trigger
  | { type: 'agent.onboarded'; agentId: string }
  | { type: 'agent.offboarded'; agentId: string }   // ceremony complete
  | { type: 'floor.built'; buildingId: string; floorId: string }
  | { type: 'building.built'; buildingId: string }
  | { type: 'meeting.started'; meetingId: string }
  | { type: 'meeting.ended'; meetingId: string };
```

Stable IDs and a mapping file are the contract. The scene allocator is the only
place that turns an agent into a floor/desk.

## 9. Suggested roadmap

1. **Live read-only** — real agents, tasks, cards, routines, spend.
2. **Dynamic roster + onboarding** — new agent arrives by car, checks in, takes
   the elevator, sits at a department desk; ceremonies queue FIFO.
3. **Meeting rooms** — Claude Code emits a real meeting event through autoloop;
   hard max 4 participants; >4 rejected; no manual/fake meetings.
4. **Vertical growth** — add a numbered department floor (`Content 2`) when
   desks fill, or a meeting floor when rooms fill, up to **10 floors per
   building**; no floor compression. At the cap, reject new onboarding and show
   a capacity warning.
5. **Campus / multi-building** — local Mac building first, then the ECS building
   hosting Hermes and autoloop; campus overview **available** at **3 buildings**
   (no auto-switch); max **6 buildings**.
6. **Offboarding and construction polish** — required move-out ceremony triggered
   by `agent.removed`, new-building ceremony.

## 10. Non-negotiables

- No fake agents, meetings, tasks or numbers. The animation layer may be
  expressive, but every agent and every state has a real source.
- No exclusive agent floors. Agents sit at a desk on their department floor;
  capacity grows by adding numbered department floors (`Content 2`) or meeting
  floors, up to **10 floors per building**.
- Meetings come only from Claude Code (organizer) emitting a real event through
  autoloop; hard max **4 participants**; >4 is rejected; the tower does not
  invent meetings.
- Offboarding starts only from `agent.removed`; a transient offline is not a
  removal. Removal during onboarding is rare and gets no special path.
- Adding a source/agent must not require frontend code changes.
- Onboarding and offboarding are queued, skippable and replayable; they never
  block live data.
- Hard caps: **10 floors per building**, **6 buildings per campus**, no floor
  compression. At the cap, reject new onboarding and show a capacity warning;
  no manual override. The campus overview becomes available at **3 buildings**
  but does not auto-switch; the current building stays focused.
- The camera must still fit the building at 1440 / 1920 / phone widths, and the
  scene must stay smooth as floors and buildings grow.
- Mobile gets a compact campus/building view, not a squeezed desktop canvas.

## 11. Remaining questions

1. **ECS endpoints:** confirm the production Hermes and autoloop endpoints/auth
   for the ECS building; the local Mac building remains the dev/worker site.
2. **Autoloop meeting schema:** what event type and payload does Claude Code use
   through autoloop, and how is a >4 rejection returned to the organizer?

Both are external contracts; they do not block the read-only bridge or the
spatial work.
