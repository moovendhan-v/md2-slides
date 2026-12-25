// The relay without the app, for the screen tests (e2e/remote.spec.ts).
import { remote } from "./relay.js";

export { RemoteRoom } from "./relay.js";

const worker = { fetch: (request, env, ctx) => remote(request, ctx) ?? new Response("ok") };
export default worker;
