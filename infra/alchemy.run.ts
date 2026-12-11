import * as Alchemy from "alchemy";
import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Effect from "effect/Effect";

const domain = "unstoppablemango.io";
const redirects = ["unstoppablemang.io"];

export default Alchemy.Stack(
  "UnstoppableMangoIo",
  {
    providers: Cloudflare.providers(),
    state: Cloudflare.state(),
  },
  Effect.gen(function* () {
    for (const name of [domain, ...redirects]) {
      const zone = yield* Cloudflare.Zone.Zone(name, { name });

      yield* Cloudflare.Zone.Setting(`${name}-ssl`, {
        zoneId: zone.zoneId,
        settingId: "ssl",
        value: "strict",
      });

      yield* Cloudflare.Zone.Setting(`${name}-https`, {
        zoneId: zone.zoneId,
        settingId: "automatic_https_rewrites",
        value: "on",
      });
    }

    const worker = yield* Cloudflare.Worker("Site", {
      // Matches the Worker Pulumi created, so the first deploy adopts it in place.
      name: "unstoppablemango-io",
      assets: {
        directory: "../public",
        notFoundHandling: "404-page",
      },
      compatibility: { date: "2025-12-06" },
      domain: { name: domain, redirects },
    });

    return { url: worker.url };
  }),
);
