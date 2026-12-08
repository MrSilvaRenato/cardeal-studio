/// <reference path="../pb_data/types.d.ts" />
// Adds a "human" flag: set when the page reports a real interaction (scroll, tap, key or mouse move). Bots rarely do.
migrate((app) => {
  const c = app.findCollectionByNameOrId("visits");
  c.fields.add(new BoolField({ name: "human" }));
  app.save(c);
}, (app) => {
  const c = app.findCollectionByNameOrId("visits");
  c.fields.removeByName("human");
  app.save(c);
});
