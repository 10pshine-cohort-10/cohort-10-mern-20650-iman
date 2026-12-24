// Runs once, when the mongo-data volume is first initialised.
// The backend signs in as this user, which can only read and write notes_db.
db.getSiblingDB("notes_db").createUser({
  user: process.env.MONGO_APP_USER,
  pwd: process.env.MONGO_APP_PASSWORD,
  roles: [{ role: "readWrite", db: "notes_db" }],
});
