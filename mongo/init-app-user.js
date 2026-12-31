// Runs once when the MongoDB volume is first created. [T3]
// Creates the account the backend uses: it can read and write the eventhub database only.
// It can't create users, read other databases or change server settings, so a compromised
// backend can do far less damage than if it used the root account (least privilege).
db.getSiblingDB("eventhub").createUser({
  user: process.env.MONGO_APP_USER,
  pwd: process.env.MONGO_APP_PASSWORD,
  roles: [{ role: "readWrite", db: "eventhub" }],
});
