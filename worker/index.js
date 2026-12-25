// The site's Worker: the app (built by OpenNext) and the relay of the phone remote.
import app from "../.open-next/worker.js";
import { remote } from "./relay.js";

export { RemoteRoom } from "./relay.js";

const worker = {
  fetch(request, env, ctx) {
    return remote(request, ctx) ?? app.fetch(request, env, ctx);
  },
};
export default worker;
