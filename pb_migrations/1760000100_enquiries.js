/// <reference path="../pb_data/types.d.ts" />
// Contact-form enquiries. Written only by pb_hooks/cardeal.pb.js, readable by superusers only.
migrate((app) => {
  app.save(new Collection({
    type: "base", name: "enquiries",
    fields: [
      { name: "name", type: "text", max: 120 },
      { name: "email", type: "text", max: 200 },
      { name: "need", type: "text", max: 120 },
      { name: "message", type: "text", max: 5000 },
      { name: "emailed", type: "bool" },
      { name: "vid", type: "text", max: 40 },
      { name: "created", type: "autodate", onCreate: true },
    ],
    indexes: ["CREATE INDEX idx_enquiries_created ON enquiries (created)"],
  }));
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("enquiries")); } catch (e) {}
});
