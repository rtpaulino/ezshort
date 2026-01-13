import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../src/app";
import { Config } from "../src/config";
import type { Server } from "http";
import type { Application } from "express";
import { setupPromise } from "./setup";

describe("URL Shortener E2E Tests", () => {
  let app: Application;
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    // Wait for setup to complete
    await setupPromise;

    const config = new Config();
    app = createApp(config);

    // Start the server
    await new Promise<void>((resolve) => {
      server = app.listen(config.port, () => {
        baseUrl = `http://localhost:${config.port}`;
        console.log(`Test server running on ${baseUrl}`);
        resolve();
      });
    });
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => {
          if (err) reject(err);
          else resolve();
        });
      });
    }
  });

  describe("POST / - Create shortened URL", () => {
    it("should create a shortened URL with valid redirectUrl", async () => {
      const response = await request(app)
        .post("/")
        .send({ redirectUrl: "https://example.com" })
        .expect(201);

      expect(response.body).toHaveProperty("shortUrl");
      expect(response.body).toHaveProperty("token");
      expect(response.body.shortUrl).toMatch(
        /^http:\/\/localhost:3001\/[A-Za-z0-9]{6}$/
      );
      expect(response.body.token).toMatch(/^[A-Za-z0-9]{6}$/);
    });

    it("should create a shortened URL with custom TTL", async () => {
      const response = await request(app)
        .post("/")
        .send({ redirectUrl: "https://example.com/custom-ttl", ttl: 7200 })
        .expect(201);

      expect(response.body).toHaveProperty("shortUrl");
      expect(response.body).toHaveProperty("token");
    });

    it("should reject request without redirectUrl", async () => {
      const response = await request(app).post("/").send({}).expect(400);

      expect(response.body).toHaveProperty("error");
      expect(response.body.error).toBe("redirectUrl is required");
    });

    it("should reject request with invalid TTL", async () => {
      const response = await request(app)
        .post("/")
        .send({ redirectUrl: "https://example.com", ttl: -100 })
        .expect(400);

      expect(response.body).toHaveProperty("error");
      expect(response.body.error).toBe("ttl must be a positive number");
    });

    it("should reject request with non-numeric TTL", async () => {
      const response = await request(app)
        .post("/")
        .send({ redirectUrl: "https://example.com", ttl: "invalid" })
        .expect(400);

      expect(response.body).toHaveProperty("error");
    });
  });

  describe("POST / - Authentication", () => {
    let appWithAuth: Application;
    let serverWithAuth: Server;

    beforeAll(async () => {
      // Set up auth key
      process.env.AUTH_KEY = "test-secret-key";
      const config = new Config();
      appWithAuth = createApp(config);

      await new Promise<void>((resolve) => {
        serverWithAuth = appWithAuth.listen(3002, () => {
          resolve();
        });
      });
    });

    afterAll(async () => {
      if (serverWithAuth) {
        await new Promise<void>((resolve, reject) => {
          serverWithAuth.close((err) => {
            if (err) reject(err);
            else resolve();
          });
        });
      }
      // Clean up
      delete process.env.AUTH_KEY;
    });

    it("should reject request without Authorization header when authKey is set", async () => {
      const response = await request(appWithAuth)
        .post("/")
        .send({ redirectUrl: "https://example.com" })
        .expect(401);

      expect(response.body).toHaveProperty("error");
      expect(response.body.error).toBe("Unauthorized");
    });

    it("should reject request with wrong Authorization header", async () => {
      const response = await request(appWithAuth)
        .post("/")
        .set("Authorization", "wrong-key")
        .send({ redirectUrl: "https://example.com" })
        .expect(401);

      expect(response.body).toHaveProperty("error");
      expect(response.body.error).toBe("Unauthorized");
    });

    it("should accept request with correct Authorization header", async () => {
      const response = await request(appWithAuth)
        .post("/")
        .set("Authorization", "test-secret-key")
        .send({ redirectUrl: "https://example.com/auth-test" })
        .expect(201);

      expect(response.body).toHaveProperty("shortUrl");
      expect(response.body).toHaveProperty("token");
    });
  });

  describe("GET /:token - Redirect", () => {
    let testToken: string;

    beforeAll(async () => {
      // Create a URL to test redirection
      const response = await request(app)
        .post("/")
        .send({ redirectUrl: "https://example.com/redirect-test" });

      testToken = response.body.token;
    });

    it("should redirect to original URL when token exists", async () => {
      const response = await request(app).get(`/${testToken}`).expect(302);

      expect(response.headers.location).toBe(
        "https://example.com/redirect-test"
      );
    });

    it("should return 404 when token does not exist", async () => {
      const response = await request(app).get("/nonexistent123").expect(404);

      expect(response.body).toHaveProperty("error");
      expect(response.body.error).toBe("Not Found");
    });

    it("should handle multiple redirects correctly", async () => {
      // Create multiple URLs
      const url1Response = await request(app)
        .post("/")
        .send({ redirectUrl: "https://example.com/url1" });

      const url2Response = await request(app)
        .post("/")
        .send({ redirectUrl: "https://example.com/url2" });

      const token1 = url1Response.body.token;
      const token2 = url2Response.body.token;

      // Test both redirects
      const redirect1 = await request(app).get(`/${token1}`).expect(302);
      expect(redirect1.headers.location).toBe("https://example.com/url1");

      const redirect2 = await request(app).get(`/${token2}`).expect(302);
      expect(redirect2.headers.location).toBe("https://example.com/url2");
    });
  });

  describe("GET /:token - Redirect with fallback", () => {
    let appWithFallback: Application;
    let serverWithFallback: Server;

    beforeAll(async () => {
      // Set up fallback URL
      process.env.NOT_FOUND_REDIRECT_URI = "https://example.com/not-found";
      const config = new Config();
      appWithFallback = createApp(config);

      await new Promise<void>((resolve) => {
        serverWithFallback = appWithFallback.listen(3003, () => {
          resolve();
        });
      });
    });

    afterAll(async () => {
      if (serverWithFallback) {
        await new Promise<void>((resolve, reject) => {
          serverWithFallback.close((err) => {
            if (err) reject(err);
            else resolve();
          });
        });
      }
      // Clean up
      delete process.env.NOT_FOUND_REDIRECT_URI;
    });

    it("should redirect to fallback URL when token does not exist", async () => {
      const response = await request(appWithFallback)
        .get("/nonexistent456")
        .expect(302);

      expect(response.headers.location).toBe("https://example.com/not-found");
    });
  });

  describe("Authentication Flow with AUTH_KEY", () => {
    let appWithAuth: Application;
    let serverWithAuth: Server;
    let createdToken: string;

    beforeAll(async () => {
      // Set up auth key for this test suite
      process.env.AUTH_KEY = "my-secure-key-123";
      process.env.PORT = "3004";
      const config = new Config();
      appWithAuth = createApp(config);

      await new Promise<void>((resolve) => {
        serverWithAuth = appWithAuth.listen(3004, () => {
          resolve();
        });
      });
    });

    afterAll(async () => {
      if (serverWithAuth) {
        await new Promise<void>((resolve, reject) => {
          serverWithAuth.close((err) => {
            if (err) reject(err);
            else resolve();
          });
        });
      }
      // Clean up
      delete process.env.AUTH_KEY;
      delete process.env.PORT;
    });

    it("should reject POST without Authorization header", async () => {
      const response = await request(appWithAuth)
        .post("/")
        .send({ redirectUrl: "https://example.com/protected" })
        .expect(401);

      expect(response.body.error).toBe("Unauthorized");
    });

    it("should reject POST with incorrect Authorization key", async () => {
      const response = await request(appWithAuth)
        .post("/")
        .set("Authorization", "wrong-key")
        .send({ redirectUrl: "https://example.com/protected" })
        .expect(401);

      expect(response.body.error).toBe("Unauthorized");
    });

    it("should accept POST with correct Authorization key", async () => {
      const response = await request(appWithAuth)
        .post("/")
        .set("Authorization", "my-secure-key-123")
        .send({ redirectUrl: "https://example.com/protected-resource" })
        .expect(201);

      expect(response.body).toHaveProperty("shortUrl");
      expect(response.body).toHaveProperty("token");
      createdToken = response.body.token;
    });

    it("should allow GET redirect without Authorization header", async () => {
      const response = await request(appWithAuth)
        .get(`/${createdToken}`)
        .expect(302);

      expect(response.headers.location).toBe(
        "https://example.com/protected-resource"
      );
    });
  });

  describe("Token Generation", () => {
    it("should generate unique tokens for different URLs", async () => {
      const response1 = await request(app)
        .post("/")
        .send({ redirectUrl: "https://example.com/unique1" });

      const response2 = await request(app)
        .post("/")
        .send({ redirectUrl: "https://example.com/unique2" });

      expect(response1.body.token).not.toBe(response2.body.token);
    });

    it("should generate alphanumeric tokens only", async () => {
      const response = await request(app)
        .post("/")
        .send({ redirectUrl: "https://example.com/alphanumeric-test" });

      const token = response.body.token;
      expect(token).toMatch(/^[A-Za-z0-9]+$/);
    });
  });
});
