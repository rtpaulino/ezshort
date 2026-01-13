import { Duration } from "@rtpaulino/core";

export class Config {
  get awsRegion(): string {
    return this.requireEnv("AWS_REGION");
  }

  get dynamoDbTableName(): string {
    return this.requireEnv("DYNAMODB_TABLE_NAME");
  }

  get dynamoDbPartitionKey(): string {
    return "pk";
  }

  get dynamoDbSortKey(): string {
    return "sk";
  }

  get dynamoDbTtlAttribute(): string {
    return "ttl";
  }

  get dynamoDbEndpoint(): string | undefined {
    return process.env["DYNAMODB_ENDPOINT"];
  }

  get defaultTtl(): Duration {
    return Duration.hours(1);
  }

  get authKey(): string | undefined {
    return process.env["AUTH_KEY"];
  }

  /**
   * Example: https://ezshort.com
   */
  get domainBaseUri(): string {
    return this.requireEnv("DOMAIN_BASE_URI");
  }

  get notFoundRedirectUri(): string | undefined {
    return process.env["NOT_FOUND_REDIRECT_URI"];
  }

  get tokenLength(): number {
    const lengthStr = process.env["TOKEN_LENGTH"];
    const length = lengthStr ? parseInt(lengthStr, 10) : 6;
    if (isNaN(length) || length <= 0) {
      throw new Error("TOKEN_LENGTH must be a positive integer.");
    }
    return length;
  }

  get port(): number {
    const portStr = process.env["PORT"];
    const port = portStr ? parseInt(portStr, 10) : 3000;
    if (isNaN(port) || port <= 0) {
      throw new Error("PORT must be a positive integer.");
    }
    return port;
  }

  requireEnv(name: string): string {
    const value = process.env[name];
    if (!value) {
      throw new Error(`Environment variable ${name} is required but not set.`);
    }
    return value;
  }
}
