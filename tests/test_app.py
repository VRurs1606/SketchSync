"""Tests for the SketchSync server. Run: py -m pytest"""
import pytest
from sketchsync.app import create_app, sanitize_segment


@pytest.fixture()
def sio():
    app, socketio = create_app()
    app.config["TESTING"] = True
    return app, socketio


def events_by_name(received):
    out = {}
    for msg in received:
        out.setdefault(msg["name"], []).append(msg["args"])
    return out


def test_connect_sends_init_with_empty_board(sio):
    app, socketio = sio
    client = socketio.test_client(app)
    assert client.is_connected()
    received = events_by_name(client.get_received())
    assert "init" in received
    payload = received["init"][0][0]
    assert payload["strokes"] == []
    assert payload["you"]["sid"]
    assert payload["you"]["color"].startswith("#")


def test_late_joiner_receives_prior_strokes(sio):
    app, socketio = sio
    first = socketio.test_client(app)
    first.get_received()
    seg = {"x0": 0.1, "y0": 0.1, "x1": 0.2, "y1": 0.2, "color": "#e6194b", "width": 5}
    first.emit("draw", seg)
    late = socketio.test_client(app)
    init = events_by_name(late.get_received())["init"][0][0]
    assert len(init["strokes"]) == 1
    stored = init["strokes"][0]
    assert stored["x0"] == 0.1 and stored["x1"] == 0.2
    assert stored["color"] == "#e6194b"


def test_draw_is_broadcast_to_others_not_sender(sio):
    app, socketio = sio
    a = socketio.test_client(app)
    b = socketio.test_client(app)
    a.get_received()
    b.get_received()
    seg = {"x0": 0.0, "y0": 0.0, "x1": 0.5, "y1": 0.5, "color": "#3cb44b", "width": 3}
    a.emit("draw", seg)
    a_events = events_by_name(a.get_received())
    b_events = events_by_name(b.get_received())
    assert "draw" not in a_events
    assert "draw" in b_events
    relayed = b_events["draw"][0][0]
    assert relayed["x1"] == 0.5
    assert "sid" in relayed


def test_cursor_is_relayed_but_not_stored(sio):
    app, socketio = sio
    a = socketio.test_client(app)
    b = socketio.test_client(app)
    a.get_received()
    b.get_received()
    a.emit("cursor", {"x": 0.3, "y": 0.7})
    b_events = events_by_name(b.get_received())
    assert "cursor" in b_events
    payload = b_events["cursor"][0][0]
    assert payload["x"] == 0.3 and payload["y"] == 0.7
    assert app.board.strokes == []


def test_join_and_leave_notifications(sio):
    app, socketio = sio
    a = socketio.test_client(app)
    a.get_received()
    b = socketio.test_client(app)
    a_events = events_by_name(a.get_received())
    assert "user_joined" in a_events
    b.disconnect()
    a_after = events_by_name(a.get_received())
    assert "user_left" in a_after


def test_sanitize_rejects_out_of_range_and_clamps_width():
    assert sanitize_segment({"x0": 2.0, "y0": 0.1, "x1": 0.2, "y1": 0.2}, "#000000") is None
    assert sanitize_segment({"x0": 0.1}, "#000000") is None
    seg = sanitize_segment(
        {"x0": 0.1, "y0": 0.1, "x1": 0.2, "y1": 0.2, "width": 9999, "color": "nope"},
        "#123456",
    )
    assert seg is not None
    assert seg["width"] <= 40
    assert seg["color"] == "#123456"