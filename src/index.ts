import { createApp } from "./app";
import { Config } from "./config";

const config = new Config();
const app = createApp(config);

app.listen(config.port, () => {
  console.log(`URL Shortener service is running on port ${config.port}`);
  console.log(`Domain base URI: ${config.domainBaseUri}`);
  console.log(`Auth enabled: ${config.authKey ? "Yes" : "No"}`);
  console.log(
    `Not found redirect: ${config.notFoundRedirectUri || "Disabled"}`
  );
});
