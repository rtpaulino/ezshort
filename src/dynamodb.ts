import {
  DynamoDBClient,
  PutItemCommand,
  GetItemCommand,
} from "@aws-sdk/client-dynamodb";
import { Config } from "./config";

export interface UrlRecord {
  token: string;
  redirectUrl: string;
  ttl?: number;
}

export class DynamoDbService {
  private client: DynamoDBClient;
  private config: Config;

  constructor(config: Config) {
    this.config = config;
    const clientConfig: any = { region: config.awsRegion };
    if (config.dynamoDbEndpoint) {
      clientConfig.endpoint = config.dynamoDbEndpoint;
    }
    this.client = new DynamoDBClient(clientConfig);
  }

  async saveUrl(record: UrlRecord): Promise<void> {
    const item: Record<string, any> = {
      [this.config.dynamoDbPartitionKey]: { S: "ezshort" },
      [this.config.dynamoDbSortKey]: { S: record.token },
      redirectUrl: { S: record.redirectUrl },
    };

    if (record.ttl) {
      item[this.config.dynamoDbTtlAttribute] = { N: record.ttl.toString() };
    }

    const command = new PutItemCommand({
      TableName: this.config.dynamoDbTableName,
      Item: item,
      ConditionExpression: `attribute_not_exists(${this.config.dynamoDbSortKey})`,
    });

    await this.client.send(command);
  }

  async getUrl(token: string): Promise<string | null> {
    const command = new GetItemCommand({
      TableName: this.config.dynamoDbTableName,
      Key: {
        [this.config.dynamoDbPartitionKey]: { S: "ezshort" },
        [this.config.dynamoDbSortKey]: { S: token },
      },
    });

    const response = await this.client.send(command);

    if (!response.Item) {
      return null;
    }

    return response.Item.redirectUrl?.S || null;
  }

  async tokenExists(token: string): Promise<boolean> {
    const url = await this.getUrl(token);
    return url !== null;
  }
}
