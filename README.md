# cohort-10-mern-20650-iman
Cohort 10 — MERN (NodeJS+ReactJS) assignment for Iman Imran

## Local MongoDB

Copy `.env.example` to `.env` in the repository root and set both passwords, then run `docker compose up -d`. Wrap the passwords in the root `.env` in single quotes, such as `MONGO_APP_PASSWORD='...'`, so Docker Compose does not treat `$` as a variable.

The credentials in `.env` only apply when the `mongo-data` volume is first created. An earlier `.env.example` published the password `change_me`, so a volume created with it still accepts that password until you fix it.

**Option 1: recreate the volume.** This deletes all local MongoDB data.
```powershell
docker compose down -v
docker compose up -d
```

**Option 2: keep the data.** Open a root shell with the username and password the volume was created with (`admin` unless `MONGO_ROOT_USER` was different):
```powershell
docker exec -it notes-mongodb mongosh -u <root_username> -p
```
Replace `<app_username>` with `MONGO_APP_USER` from `.env` (`notes_app` by default). If `db.getUser` prints `null`, create the user. Otherwise run `updateUser`, which resets both its password and its roles, so it ends up with only `readWrite` on `notes_db` (the role the backend needs to read, write and build its indexes):
```js
use notes_db
db.getUser("<app_username>")
db.createUser({ user: "<app_username>", pwd: passwordPrompt(), roles: [{ role: "readWrite", db: "notes_db" }] })
db.updateUser("<app_username>", { pwd: passwordPrompt(), roles: [{ role: "readWrite", db: "notes_db" }] })
```
Run `db.getUser("<app_username>")` again and check that `roles` lists only `readWrite` on `notes_db`.
If the root password was ever `change_me`, change it too:
```js
use admin
db.changeUserPassword("<root_username>", passwordPrompt())
```
Enter the passwords from `.env` when prompted, then check that the app user works:
```powershell
docker exec -it notes-mongodb mongosh mongodb://localhost:27017/notes_db -u <app_username> -p --authenticationDatabase notes_db --eval "db.runCommand({ ping: 1 })"
```
An authentication error means the user or password does not match `.env`.

Then put the app username and password in `MONGODB_URI` in `backend/.env` and restart the backend. It reads the URI only at startup, so a running backend keeps retrying with the old password. Inside the URI, characters such as `@ : / ? # %` in the password must be percent-encoded; run `node -e "process.stdin.once('data', (d) => { console.log(encodeURIComponent(String(d).split(/\r?\n/)[0])); process.stdin.destroy(); })"`, type the password and press Enter to print the encoded form. This keeps the password out of the command and your shell history. A hex password like the one `.env.example` suggests needs no encoding.

After the restart, open http://localhost:5000/api/health and check that `database.status` is `connected`. If it is anything else, the backend log shows the error, such as `Authentication failed`.

If you changed `MONGO_APP_USER` to a new name, remove the old account once the backend works with the new one and nothing else uses it. In the root shell, `db.getUsers()` lists the users on `notes_db`:
```js
use notes_db
db.dropUser("<old_app_username>")
```
