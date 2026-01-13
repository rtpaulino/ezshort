# ezshort - URL Shortener Microservice

A simple and easy-to-use URL shortener microservice using Express.js and DynamoDB.

## Features

- Create shortened URLs with optional TTL (time-to-live)
- Automatic token generation with collision detection
- Optional authentication for URL creation
- Configurable redirects for not-found URLs
- Built with TypeScript

## Installation

```bash
npm install
```

## Configuration

Set the following environment variables:

### Required

- `AWS_REGION` - AWS region for DynamoDB (e.g., `us-east-1`)
- `DYNAMODB_TABLE_NAME` - Name of the DynamoDB table
- `DOMAIN_BASE_URI` - Base URL for shortened links (e.g., `https://ezshort.com`)

### Optional

- `AUTH_KEY` - If set, requires Authorization header to match this value for POST requests
- `NOT_FOUND_REDIRECT_URI` - URL to redirect to when a token is not found
- `TOKEN_LENGTH` - Length of generated tokens (default: 6)
- `PORT` - Server port (default: 3000)

## DynamoDB Table Setup

Create a DynamoDB table with:

- Partition Key: `pk` (String)
- Sort Key: `sk` (String)
- TTL attribute: `ttl` (Number)

Enable TTL on the `ttl` attribute in your DynamoDB table settings.

## API Endpoints

### POST /

Create a new shortened URL.

**Request Body:**

```json
{
  "redirectUrl": "https://example.com/long-url",
  "ttl": 3600
}
```

- `redirectUrl` (required): The URL to redirect to
- `ttl` (optional): Time-to-live in seconds. Uses default (1 hour) if not specified.

**Headers:**

- `Authorization`: Required if `AUTH_KEY` is configured
- `Content-Type`: application/json

**Response:**

```json
{
  "shortUrl": "https://ezshort.com/aBc123",
  "token": "aBc123"
}
```

### GET /:token

Redirect to the original URL.

**Response:**

- `302 Found` - Redirects to the original URL if found
- `302 Found` - Redirects to `NOT_FOUND_REDIRECT_URI` if configured and token not found
- `404 Not Found` - If token not found and no redirect configured

## Usage

### Build

```bash
npm run build
```

### Start

```bash
npm start
```

### Development

```bash
npm run dev
```

### Testing

The project includes E2E tests using Vitest. Tests automatically start DynamoDB Local using Docker.

**Prerequisites:**
- Docker must be installed and running

**Run tests:**
```bash
npm test
```

**Watch mode:**
```bash
npm run test:watch
```

**UI mode:**
```bash
npm run test:ui
```

The test setup will:
1. Check if DynamoDB Local is running
2. Start a Docker container with `amazon/dynamodb-local` if needed
3. Create a test table
4. Run E2E tests against a local server

The DynamoDB Local container will remain running after tests complete for faster subsequent test runs.

## Example

```bash
# Set environment variables
export AWS_REGION=us-east-1
export DYNAMODB_TABLE_NAME=url-shortener
export DOMAIN_BASE_URI=https://ezshort.com
export AUTH_KEY=my-secret-key

# Start the service
npm run dev

# Create a shortened URL
curl -X POST http://localhost:3000/ \
  -H "Authorization: my-secret-key" \
  -H "Content-Type: application/json" \
  -d '{"redirectUrl": "https://example.com", "ttl": 3600}'

# Access the shortened URL
curl -L http://localhost:3000/aBc123
```

## License

ISC
