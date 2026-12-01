const assert = require("node:assert/strict");
const test = require("node:test");
const loadTs = require("./helpers/load-ts.cjs");
const {createFileOcr} = loadTs("viewer/file-ocr.ts");

test("only the current OCR request can open a result after leaving and revisiting a file", async () => {
  const entry = {path: "page.png"};
  const jobs = [], saved = [], shown = [];
  const ocr = createFileOcr({
    show() {}, ready: async () => true, displayed: () => entry,
    recognize: () => new Promise(resolve => jobs.push(resolve)),
    setResult: (path, result) => saved.push([path, result.text]),
    openResult: image => shown.push(image), translate: key => key, toast() {},
  });
  const first = ocr.run(entry);
  await new Promise(resolve => setImmediate(resolve));
  ocr.cancel();
  const second = ocr.run(entry);
  await new Promise(resolve => setImmediate(resolve));
  jobs[0]({text: "old"});
  await first;
  assert.deepEqual(saved, []);
  jobs[1]({text: "current"});
  await second;
  assert.deepEqual(saved, [["page.png", "current"]]);
  assert.deepEqual(shown, [entry]);
});
