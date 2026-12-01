/// <reference path="../pb_data/types.d.ts" />
// Collections for Cardeal Studio. Needs PocketBase v0.23 or newer.
// visits: written only by pb_hooks/cardeal.pb.js. Nobody can read it except superusers.
// posts and content: readable by the public site build, written by superusers only.
migrate((app) => {
  app.save(new Collection({
    type: "base", name: "visits",
    fields: [
      { name: "path", type: "text", max: 300 },
      { name: "referrer", type: "text", max: 200 },
      { name: "source", type: "text", max: 80 },
      { name: "country", type: "text", max: 8 },
      { name: "region", type: "text", max: 80 },
      { name: "device", type: "text", max: 12 },
      { name: "vid", type: "text", max: 40 },
      { name: "created", type: "autodate", onCreate: true },
    ],
    indexes: ["CREATE INDEX idx_visits_created ON visits (created)", "CREATE INDEX idx_visits_path ON visits (path)"],
  }));

  app.save(new Collection({
    type: "base", name: "posts",
    listRule: "published = true", viewRule: "published = true",
    fields: [
      { name: "title", type: "text", required: true, max: 200 },
      { name: "slug", type: "text", required: true, max: 100, pattern: "^[a-z0-9-]+$" },
      { name: "seo_title", type: "text", max: 120 },
      { name: "description", type: "text", max: 300 },
      { name: "body", type: "text", max: 200000 },
      { name: "date", type: "text", max: 10 },
      { name: "read_min", type: "number", min: 1, max: 60 },
      { name: "published", type: "bool" },
      { name: "created", type: "autodate", onCreate: true },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_posts_slug ON posts (slug)"],
  }));

  app.save(new Collection({
    type: "base", name: "content",
    listRule: "", viewRule: "",
    fields: [
      { name: "key", type: "text", required: true, max: 60 },
      { name: "value", type: "text", max: 5000 },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_content_key ON content (key)"],
  }));
}, (app) => {
  ["visits", "posts", "content"].forEach((n) => { try { app.delete(app.findCollectionByNameOrId(n)); } catch (e) {} });
});
