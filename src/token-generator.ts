import { DynamoDbService } from "./dynamodb";

const ALPHANUMERIC_CHARS =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

export class TokenGenerator {
  private dbService: DynamoDbService;
  private tokenLength: number;

  constructor(dbService: DynamoDbService, tokenLength: number) {
    this.dbService = dbService;
    this.tokenLength = tokenLength;
  }

  private generateRandomToken(): string {
    let token = "";
    for (let i = 0; i < this.tokenLength; i++) {
      const randomIndex = Math.floor(Math.random() * ALPHANUMERIC_CHARS.length);
      token += ALPHANUMERIC_CHARS[randomIndex];
    }
    return token;
  }

  async generateUniqueToken(maxRetries: number = 5): Promise<string> {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      const token = this.generateRandomToken();
      const exists = await this.dbService.tokenExists(token);

      if (!exists) {
        return token;
      }
    }

    throw new Error(
      `Failed to generate unique token after ${maxRetries} attempts`
    );
  }
}
