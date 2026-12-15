const assert = require("node:assert/strict");
const test = require("node:test");
const { resizeCursor, resizeShape } = require("../../.unit-test-dist/compiled/screenshot/resize.js");

const rect = {
  tool: "rect",
  start: { x: 10, y: 20 },
  end: { x: 110, y: 80 },
  color: "#cc0000",
  strokeWidth: 2,
};
const origin = { start: { ...rect.start }, end: { ...rect.end }, strokeWidth: rect.strokeWidth };

test("resize maps rectangle corner and edge handles without mutating the source", () => {
  const resizedCorner = resizeShape(rect, origin, 0, { x: 5, y: 6 }, 4);
  const resizedEdge = resizeShape(rect, origin, 5, { x: 0, y: 999 }, 4);

  assert.deepEqual(resizedCorner.start, { x: 5, y: 6 });
  assert.deepEqual(resizedCorner.end, origin.end);
  assert.deepEqual(resizedEdge.start, { x: 0, y: 20 });
  assert.deepEqual(resizedEdge.end, origin.end);
  assert.deepEqual(rect, { ...rect, start: { x: 10, y: 20 }, end: { x: 110, y: 80 } });
});

test("edge handles move only their own edge", () => {
  const cases = [
    [4, { x: 999, y: 5 }, { x: 10, y: 5 }, { x: 110, y: 80 }],
    [5, { x: 0, y: 999 }, { x: 0, y: 20 }, { x: 110, y: 80 }],
    [6, { x: 999, y: 90 }, { x: 10, y: 20 }, { x: 110, y: 90 }],
    [7, { x: 140, y: 999 }, { x: 10, y: 20 }, { x: 140, y: 80 }],
  ];
  for (const [handle, point, start, end] of cases) {
    const resized = resizeShape(rect, origin, handle, point, 4);
    assert.deepEqual(resized.start, start, `handle ${handle}`);
    assert.deepEqual(resized.end, end, `handle ${handle}`);
  }
});

test("resize works for rectangles drawn from bottom-right to top-left", () => {
  const reversed = { start: { x: 110, y: 80 }, end: { x: 10, y: 20 }, strokeWidth: 2 };
  const shape = { ...rect, ...reversed };
  const corner = resizeShape(shape, reversed, 0, { x: 0, y: 0 }, 4);
  assert.deepEqual(corner.start, { x: 0, y: 0 });
  assert.deepEqual(corner.end, { x: 110, y: 80 });
  const edge = resizeShape(shape, reversed, 7, { x: 150, y: 999 }, 4);
  assert.deepEqual(edge.start, { x: 10, y: 20 });
  assert.deepEqual(edge.end, { x: 150, y: 80 });
  const flipped = resizeShape(shape, reversed, 5, { x: 200, y: 999 }, 4);
  assert.deepEqual(flipped.start, { x: 110, y: 20 });
  assert.deepEqual(flipped.end, { x: 200, y: 80 });
});

test("resize cursors match window-style directions", () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6, 7].map((handle) => resizeCursor(rect, handle)),
    [
      "nwse-resize",
      "nesw-resize",
      "nwse-resize",
      "nesw-resize",
      "ns-resize",
      "ew-resize",
      "ns-resize",
      "ew-resize",
    ],
  );
  const arrow = (dx, dy) => ({ ...rect, tool: "arrow", start: { x: 0, y: 0 }, end: { x: dx, y: dy } });
  assert.equal(resizeCursor(arrow(100, 5), 0), "ew-resize");
  assert.equal(resizeCursor(arrow(-100, 5), 1), "ew-resize");
  assert.equal(resizeCursor(arrow(5, 100), 1), "ns-resize");
  assert.equal(resizeCursor(arrow(100, 100), 1), "nwse-resize");
  assert.equal(resizeCursor(arrow(-100, -100), 0), "nwse-resize");
  assert.equal(resizeCursor(arrow(100, -100), 1), "nesw-resize");
});

test("resize rejects unusably small annotations and resizes arrow endpoints", () => {
  assert.equal(resizeShape(rect, origin, 2, { x: 12, y: 23 }, 4), null);
  const arrow = { ...rect, tool: "arrow" };
  const resized = resizeShape(arrow, origin, 1, { x: 150, y: 100 }, 4);

  assert.deepEqual(resized.start, origin.start);
  assert.deepEqual(resized.end, { x: 150, y: 100 });
});

test("text resizing normalizes its bounds and scales its font size within limits", () => {
  const text = { ...rect, tool: "text", strokeWidth: 12, text: "hello" };
  const textOrigin = { start: { ...text.start }, end: { ...text.end }, strokeWidth: text.strokeWidth };
  const resized = resizeShape(text, textOrigin, 2, { x: 60, y: 50 }, 4);

  assert.deepEqual(resized.start, { x: 60, y: 50 });
  assert.deepEqual(resized.end, { x: 110, y: 80 });
  assert.equal(resized.strokeWidth, 12);
  assert.equal(resized.fontSize, 22);
});

test("arrow endpoint resizing accepts axis-aligned lines and checks segment length", () => {
  const arrow = { ...rect, tool: "arrow" };
  for (const [handle, fixed] of [[0, origin.end], [1, origin.start]]) {
    for (const offset of [{ x: 40, y: 0 }, { x: 0, y: 40 }, { x: -40, y: 0 }, { x: 0, y: -40 }, { x: 3, y: 3 }]) {
      const point = { x: fixed.x + offset.x, y: fixed.y + offset.y };
      const resized = resizeShape(arrow, origin, handle, point, 4);
      assert.ok(resized);
      assert.deepEqual(handle === 0 ? resized.start : resized.end, point);
      assert.deepEqual(handle === 0 ? resized.end : resized.start, fixed);
    }
    assert.equal(resizeShape(arrow, origin, handle, fixed, 4), null);
    assert.equal(resizeShape(arrow, origin, handle, { x: fixed.x + 2, y: fixed.y + 2 }, 4), null);
  }
});
