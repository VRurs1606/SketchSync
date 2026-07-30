# Build guide — implement SketchSync yourself

The repo is scaffolded; everything marked `TODO` is yours to write. Tests are
your spec: `py -m pytest` should go from all-failing to all-passing as you fill
things in. Suggested order (each step makes specific tests pass):

## 0. Get it running (before writing any logic)
```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
py -m pip install -e ".[dev]"
py -m pytest        # everything fails with NotImplementedError — expected
sketchsync          # server boots; page loads at http://localhost:5000
```
The page loads because the Flask route is done. Drawing won't work yet — the
Socket.IO handlers are stubs.

## 1. `BoardState` methods  (`src/sketchsync/app.py`)
Implement `add_user`, `remove_user`, `add_stroke`. Small and pure — good warm-up.

## 2. `sanitize_segment()`
Makes `test_sanitize_rejects_out_of_range_and_clamps_width` pass. Pure function,
no sockets — easy to reason about. Read the docstring; it *is* the spec.

## 3. Server event handlers — the Socket.IO core
Implement `handle_connect`, `handle_draw`, `handle_cursor`, `handle_disconnect`.
These make the remaining tests pass:
- `test_connect_sends_init_with_empty_board`
- `test_late_joiner_receives_prior_strokes`   ← proves replay works
- `test_draw_is_broadcast_to_others_not_sender`
- `test_cursor_is_relayed_but_not_stored`
- `test_join_and_leave_notifications`

The only two Socket.IO tools you need:
- `emit("name", data)` inside a handler → replies to the **current** client only
- `emit("name", data, broadcast=True, include_self=False)` → **everyone except** the sender

At this point `py -m pytest` should be all green. The backend is done.

## 4. Client painting  (`static/canvas.js`, section A)
Implement `drawSegment` and `redrawAll`. Now open the page in one window and you
should be able to draw locally.

## 5. Client → server  (section B)
Uncomment/add the two `socket.emit(...)` calls (draw + cursor).

## 6. Server → client  (section C)
Implement the `socket.on("init" | "draw" | "cursor" | "user_joined" | "user_left")`
handlers. Now open **two** windows — strokes and cursors sync live, and a window
opened late replays the board.

## Done → polish
- `docker compose up --build` to run it containerised
- Record a short GIF of two windows drawing → `docs/demo.gif` for the README
- `git init`, commit, push to `github.com/VRurs1606/sketchsync`

If you get stuck on any single `TODO`, paste me the function + the test output
and I'll walk you through just that piece — not hand you the answer.
