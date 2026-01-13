import express, { Request, Response } from "express";
import { Config } from "./config";
import { DynamoDbService } from "./dynamodb";
import { TokenGenerator } from "./token-generator";
import { ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";

export function createApp(config: Config): express.Application {
  const app = express();
  const dbService = new DynamoDbService(config);
  const tokenGenerator = new TokenGenerator(dbService, config.tokenLength);

  app.use(express.json());

  // POST route to create shortened URL
  app.post("/", async (req: Request, res: Response) => {
    try {
      // Check authorization if authKey is configured
      if (config.authKey) {
        const authHeader = req.headers.authorization;
        if (authHeader !== config.authKey) {
          res.status(401).json({ error: "Unauthorized" });
          return;
        }
      }

      const { redirectUrl, ttl } = req.body;

      // Validate redirectUrl
      if (!redirectUrl || typeof redirectUrl !== "string") {
        res.status(400).json({ error: "redirectUrl is required" });
        return;
      }

      // Calculate TTL
      let ttlSeconds: number | undefined;
      if (ttl !== undefined) {
        if (typeof ttl !== "number" || ttl <= 0) {
          res.status(400).json({ error: "ttl must be a positive number" });
          return;
        }
        ttlSeconds = Math.floor(Date.now() / 1000) + ttl;
      } else {
        // Use default TTL from config
        ttlSeconds =
          Math.floor(Date.now() / 1000) + config.defaultTtl.inSeconds;
      }

      // Generate unique token with retries
      let token: string;
      try {
        token = await tokenGenerator.generateUniqueToken(5);
      } catch (error) {
        res.status(500).json({ error: "Failed to generate unique token" });
        return;
      }

      // Save to database
      try {
        await dbService.saveUrl({
          token,
          redirectUrl,
          ttl: ttlSeconds,
        });
      } catch (error) {
        if (error instanceof ConditionalCheckFailedException) {
          res.status(500).json({ error: "Token collision occurred" });
          return;
        }
        throw error;
      }

      // Return shortened URL
      const shortUrl = `${config.domainBaseUri}/${token}`;
      res.status(201).json({ shortUrl, token });
    } catch (error) {
      console.error("Error creating short URL:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // GET route to redirect
  app.get("/:token", async (req: Request, res: Response) => {
    try {
      const token = req.params.token as string;

      if (!token) {
        res.status(400).json({ error: "Token is required" });
        return;
      }

      // Get URL from database
      const redirectUrl = await dbService.getUrl(token);

      if (redirectUrl) {
        // Redirect to the original URL
        res.redirect(302, redirectUrl);
        return;
      }

      // URL not found
      if (config.notFoundRedirectUri) {
        res.redirect(302, config.notFoundRedirectUri);
        return;
      }

      res.status(404).json({ error: "Not Found" });
    } catch (error) {
      console.error("Error redirecting:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  return app;
}
