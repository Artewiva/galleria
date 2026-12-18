import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
const db = await PGlite.create();
const server = new PGLiteSocketServer({ db, port: 5555, host: "127.0.0.1" });
await server.start();
console.log("pglite tcp 5555 pronto");
