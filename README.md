# SketchSync

A real-time collaborative whiteboard. Open it in two browser windows and draw —
strokes appear instantly in both, and you can see the other person's cursor
moving live. Anyone who joins late sees everything that's already been drawn.

Built with **Flask** + **Flask-SocketIO** on the server and vanilla
JavaScript + `<canvas>` on the client. No build step, no frontend framework.

![demo](docs/demo.gif) <!-- record a short GIF of two windows drawing together and drop it here -->

## Features

- **Live strokes** — every line segment is broadcast to all other participants in real time.
- **Late-join replay** — the server remembers the whole board, so a new tab is caught up instantly.
- **Live cursors** — see everyone else's pointer, colour-coded and labelled.
- **Colour + brush picker** — preset swatches, a custom colour picker, and an adjustable brush size.
- **HiDPI-crisp canvas** that redraws correctly when you resize the window.

## Quick start (Windows / PowerShell)

```powershell
# 1. clone and enter
git clone https://github.com/VRurs1606/sketchSync.git
cd sketchSync

# 2. create + activate a virtual environment
py -m venv .venv
.\.venv\Scripts\Activate.ps1

# 3. install (editable, with test extras)
py -m pip install -e ".[dev]"

# 4. run
sketchSync
```

Then open <http://localhost:5000> in **two** browser windows and draw in one —
you'll see it appear in the other. (Put them side by side to watch the cursors.)

To try it across devices on your network, open `http://<your-LAN-ip>:5000` on a
phone on the same Wi-Fi.

### Run the tests

```powershell
py -m pytest
```

### Run with Docker

```powershell
docker compose up --build
# open http://localhost:5000
```

## How it works — a Socket.IO primer

If you've only used `requests` and Flask routes before, the mental shift is
this: a normal HTTP request is **one question, one answer, then the connection
closes**. That can't power a whiteboard, because the *server* needs to push a
stroke to you the moment *someone else* draws it — with plain HTTP the server
has no way to speak unless you ask first.

**WebSockets** fix that: the browser and server open one long-lived connection
that either side can send messages over at any time. **Socket.IO** is a library
built on top of WebSockets that adds the ergonomics you actually want:

- **Named events** instead of one raw message stream. We `emit("draw", ...)`
  and `emit("cursor", ...)`; each side registers a handler per event name.
- **Automatic reconnection** if the network hiccups.
- **Easy broadcasting** — "send this to everyone except me" is one argument.
- **Transport fallback** — if WebSockets are blocked it degrades gracefully.

The Python side (`flask_socketio`) and the browser side (the `socket.io` client
script) speak the same protocol, so they line up out of the box.

### The event flow

browser A SERVER (app.py) browser B
| | |
| connect ------------------> | |
| <-- emit("init", board) ---- | (replay: you + all strokes) |
| | --- emit("user_joined") ---> |
| | |
| emit("draw", segment) -----> | store in board.strokes |
| | --- emit("draw", segment) -> | (paints it)
| | |
| emit("cursor", {x,y}) -----> | (not stored) |
| | --- emit("cursor", {..}) --> | (moves dot)


Two ideas do most of the work:

1. **`emit()` inside a handler replies to the current client only.** That's how
   `init` sends the board to *just* the browser that connected. Add
   `broadcast=True, include_self=False` and it goes to *everyone except the
   sender* — exactly what you want for relaying a stroke.

2. **The server is the source of truth for replay.** Strokes are appended to an
   in-memory list (`BoardState.strokes`). Cursors are *not* stored — they're
   ephemeral, so we just relay them. That single decision is why a late joiner
   sees the drawing but doesn't inherit stale cursors.

### Why normalised coordinates?

Every point is sent as a fraction (0.0–1.0) of the canvas size rather than a
pixel. So a stroke drawn at the middle of a 2560px monitor arrives as `0.5` and
lands in the middle of a 1366px laptop too — and we can redraw the whole board
after a window resize without it drifting.

## Architecture

src/sketchsync/
├── app.py # Flask app factory + Socket.IO event handlers + state
└── static/
├── index.html # toolbar + canvas + cursor overlay
├── style.css
└── canvas.js # drawing, coordinate math, socket wiring
tests/
└── test_app.py # pytest, using flask-socketio's test client


The committed drawing lives on the `<canvas>`; other people's cursors live on a
separate DOM overlay layered on top. Keeping them apart means moving a cursor
never disturbs the painted pixels.

## Limitations & next steps

Honest about the tradeoffs, since this is a demo:

- **State is in-memory and single-board.** Restart the server and the board is
  gone; everyone shares one canvas. Next step: rooms by code, and persistence
  (SQLite or Redis) so boards survive a restart.
- **`async_mode="threading"` + the Werkzeug dev server** is great for local dev
  but not for real load. For production, run under `gunicorn` with a `gevent`
  worker (`gunicorn -k gevent -w 1 "sketchsync.app:create_app"`), and note that
  scaling past one process needs a message queue (Redis) so events fan out
  across workers.
- **No auth / no undo / no clear.** All reasonable next features.

## License

MIT
