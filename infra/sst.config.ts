// SST forbids imports in this file; the reference is how it supplies types.
// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="./.sst/platform/config.d.ts" />

const domain = "unstoppablemango.io";
const redirects = ["unstoppablemang.io"];

export default $config({
  app(input) {
    return {
      name: "unstoppablemango-io",
      home: "cloudflare",
      removal: input?.stage === "production" ? "retain" : "remove",
      protect: input?.stage === "production",
      providers: { cloudflare: "6.25.0" },
    };
  },
  async run() {
    for (const name of [domain, ...redirects]) {
      const zoneId = cloudflare
        .getZoneOutput({ filter: { name } })
        .zoneId.apply((id) => {
          if (!id) throw new Error(`Zone not found: ${name}`);
          return id;
        });

      new cloudflare.ZoneSetting(`${name}-ssl`, {
        zoneId,
        settingId: "ssl",
        value: "strict",
      });

      new cloudflare.ZoneSetting(`${name}-https`, {
        zoneId,
        settingId: "automatic_https_rewrites",
        value: "on",
      });
    }

    const site = new sst.cloudflare.StaticSiteV2("Site", {
      path: "../public",
      notFound: "404",
      domain: { name: domain, redirects },
    });

    return { url: site.url };
  },
});
