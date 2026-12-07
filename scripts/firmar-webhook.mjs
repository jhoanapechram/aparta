import { Webhook } from "standardwebhooks";
const [secret, url, body] = process.argv.slice(2);
const id = "msg_" + Date.now(); const ts = new Date();
const sig = new Webhook(secret).sign(id, ts, body);
const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json", "webhook-id": id, "webhook-timestamp": String(Math.floor(ts/1000)), "webhook-signature": sig }, body });
console.log(r.status, await r.text());
