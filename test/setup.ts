import { execSync } from "child_process";
import {
  DynamoDBClient,
  CreateTableCommand,
  DeleteTableCommand,
  ListTablesCommand,
} from "@aws-sdk/client-dynamodb";

const DYNAMODB_LOCAL_PORT = 8000;
const DYNAMODB_ENDPOINT = `http://localhost:${DYNAMODB_LOCAL_PORT}`;
const TABLE_NAME = "ezshort-test";

// Set environment variables for tests
process.env.AWS_REGION = "us-east-1";
process.env.AWS_ACCESS_KEY_ID = "test";
process.env.AWS_SECRET_ACCESS_KEY = "test";
process.env.DYNAMODB_TABLE_NAME = TABLE_NAME;
process.env.DYNAMODB_ENDPOINT = DYNAMODB_ENDPOINT;
process.env.DOMAIN_BASE_URI = "http://localhost:3001";
process.env.PORT = "3001";
process.env.TOKEN_LENGTH = "6";
// Don't set AUTH_KEY to test public access by default

async function isDynamoDBRunning(): Promise<boolean> {
  try {
    const client = new DynamoDBClient({
      region: "us-east-1",
      endpoint: DYNAMODB_ENDPOINT,
    });
    await client.send(new ListTablesCommand({}));
    return true;
  } catch {
    return false;
  }
}

function isDockerContainerRunning(containerName: string): boolean {
  try {
    const output = execSync(
      `docker ps --filter "name=${containerName}" --format "{{.Names}}"`,
      {
        encoding: "utf-8",
      }
    );
    return output.trim() === containerName;
  } catch {
    return false;
  }
}

function startDynamoDBLocal(): void {
  const containerName = "dynamodb-local-test";

  // Check if container exists (running or stopped)
  try {
    const existingContainers = execSync(
      `docker ps -a --filter "name=${containerName}" --format "{{.Names}}"`,
      { encoding: "utf-8" }
    );

    if (existingContainers.trim() === containerName) {
      if (!isDockerContainerRunning(containerName)) {
        console.log("Starting existing DynamoDB Local container...");
        execSync(`docker start ${containerName}`, { stdio: "inherit" });
      } else {
        console.log("DynamoDB Local container is already running");
      }
      return;
    }
  } catch (error) {
    // Container doesn't exist, will create it
  }

  console.log("Starting new DynamoDB Local container...");
  execSync(
    `docker run -d --name ${containerName} -p ${DYNAMODB_LOCAL_PORT}:8000 amazon/dynamodb-local`,
    { stdio: "inherit" }
  );

  // Wait for DynamoDB to be ready
  console.log("Waiting for DynamoDB Local to be ready...");
  let retries = 30;
  while (retries > 0) {
    try {
      execSync(`curl -s http://localhost:${DYNAMODB_LOCAL_PORT}`, {
        stdio: "ignore",
      });
      console.log("DynamoDB Local is ready!");
      break;
    } catch {
      retries--;
      if (retries === 0) {
        throw new Error("DynamoDB Local failed to start");
      }
      execSync("sleep 1");
    }
  }
}

async function setupTestTable(): Promise<void> {
  const client = new DynamoDBClient({
    region: "us-east-1",
    endpoint: DYNAMODB_ENDPOINT,
  });

  // Delete table if it exists
  try {
    await client.send(new DeleteTableCommand({ TableName: TABLE_NAME }));
    console.log("Deleted existing test table");
    // Wait a bit for table to be deleted
    await new Promise((resolve) => setTimeout(resolve, 1000));
  } catch {
    // Table doesn't exist, that's fine
  }

  // Create table
  await client.send(
    new CreateTableCommand({
      TableName: TABLE_NAME,
      KeySchema: [
        { AttributeName: "pk", KeyType: "HASH" },
        { AttributeName: "sk", KeyType: "RANGE" },
      ],
      AttributeDefinitions: [
        { AttributeName: "pk", AttributeType: "S" },
        { AttributeName: "sk", AttributeType: "S" },
      ],
      BillingMode: "PAY_PER_REQUEST",
    })
  );

  console.log("Created test table");
}

// Setup function that runs before all tests
async function setup() {
  console.log("Setting up test environment...");

  // Start DynamoDB Local if not running
  if (!(await isDynamoDBRunning())) {
    startDynamoDBLocal();
    // Give it a moment to fully start
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }

  // Setup test table
  await setupTestTable();

  console.log("Test environment ready!");
}

// Run setup and export a promise that tests can wait for
export const setupPromise = setup();
