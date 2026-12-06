/// <reference path="../pb_data/types.d.ts" />
// Adds the visitor's IP, browser string and a "me" flag to visits. IPs are cleared after 30 days by pb_hooks/cardeal.pb.js.
migrate((app) => {
  const c = app.findCollectionByNameOrId("visits");
  c.fields.add(new TextField({ name: "ip", max: 64 }));
  c.fields.add(new TextField({ name: "ua", max: 200 }));
  c.fields.add(new BoolField({ name: "me" }));
  app.save(c);
}, (app) => {
  const c = app.findCollectionByNameOrId("visits");
  ["ip", "ua", "me"].forEach((n) => c.fields.removeByName(n));
  app.save(c);
});
