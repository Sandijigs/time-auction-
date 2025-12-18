import { ChainhookClient } from '@hirosystems/chainhooks-client';
import dotenv from 'dotenv';

dotenv.config();

const NETWORK = process.env.STACKS_NETWORK || 'testnet';
const CONTRACT_ADDRESS = process.env.CONTRACT_ADDRESS;
const CONTRACT_NAME = process.env.CONTRACT_NAME || 'time-auction';
const CHAINHOOKS_API_URL = process.env.CHAINHOOKS_API_URL || 'https://api.hiro.so/chainhooks';
const WEBHOOK_URL = process.env.CHAINHOOKS_WEBHOOK_URL || 'http://localhost:3000/webhook';
const AUTH_TOKEN = process.env.CHAINHOOKS_AUTH_TOKEN;

if (!CONTRACT_ADDRESS) {
  console.error('Error: CONTRACT_ADDRESS environment variable is required');
  process.exit(1);
}

const client = new ChainhookClient({
  baseUrl: CHAINHOOKS_API_URL,
  authToken: AUTH_TOKEN
});

// Main predicate to capture all time-auction events
const timeAuctionPredicate = {
  uuid: 'time-auction-events',
  name: 'Time Auction Events',
  version: 1,
  networks: {
    [NETWORK]: {
      if_this: {
        scope: 'print_event',
        contract_identifier: `${CONTRACT_ADDRESS}.${CONTRACT_NAME}`,
        contains: 'event'
      },
      then_that: {
        http_post: {
          url: WEBHOOK_URL,
          authorization_header: `Bearer ${AUTH_TOKEN}`
        }
      },
      start_block: 0
    }
  }
};

// Auction created events
const auctionCreatedPredicate = {
  uuid: 'auction-created',
  name: 'Auction Created Events',
  version: 1,
  networks: {
    [NETWORK]: {
      if_this: {
        scope: 'print_event',
        contract_identifier: `${CONTRACT_ADDRESS}.${CONTRACT_NAME}`,
        contains: 'auction-created'
      },
      then_that: {
        http_post: {
          url: `${WEBHOOK_URL}/auction-created`,
          authorization_header: `Bearer ${AUTH_TOKEN}`
        }
      },
      start_block: 0
    }
  }
};

// Bid placed events
const bidPlacedPredicate = {
  uuid: 'bid-placed',
  name: 'Bid Placed Events',
  version: 1,
  networks: {
    [NETWORK]: {
      if_this: {
        scope: 'print_event',
        contract_identifier: `${CONTRACT_ADDRESS}.${CONTRACT_NAME}`,
        contains: 'bid-placed'
      },
      then_that: {
        http_post: {
          url: `${WEBHOOK_URL}/bid-placed`,
          authorization_header: `Bearer ${AUTH_TOKEN}`
        }
      },
      start_block: 0
    }
  }
};

// Auction settled events
const auctionSettledPredicate = {
  uuid: 'auction-settled',
  name: 'Auction Settled Events',
  version: 1,
  networks: {
    [NETWORK]: {
      if_this: {
        scope: 'print_event',
        contract_identifier: `${CONTRACT_ADDRESS}.${CONTRACT_NAME}`,
        contains: 'auction-settled'
      },
      then_that: {
        http_post: {
          url: `${WEBHOOK_URL}/auction-settled`,
          authorization_header: `Bearer ${AUTH_TOKEN}`
        }
      },
      start_block: 0
    }
  }
};

// Auction cancelled events
const auctionCancelledPredicate = {
  uuid: 'auction-cancelled',
  name: 'Auction Cancelled Events',
  version: 1,
  networks: {
    [NETWORK]: {
      if_this: {
        scope: 'print_event',
        contract_identifier: `${CONTRACT_ADDRESS}.${CONTRACT_NAME}`,
        contains: 'auction-cancelled'
      },
      then_that: {
        http_post: {
          url: `${WEBHOOK_URL}/auction-cancelled`,
          authorization_header: `Bearer ${AUTH_TOKEN}`
        }
      },
      start_block: 0
    }
  }
};

// Auction extended events
const auctionExtendedPredicate = {
  uuid: 'auction-extended',
  name: 'Auction Extended Events',
  version: 1,
  networks: {
    [NETWORK]: {
      if_this: {
        scope: 'print_event',
        contract_identifier: `${CONTRACT_ADDRESS}.${CONTRACT_NAME}`,
        contains: 'auction-extended'
      },
      then_that: {
        http_post: {
          url: `${WEBHOOK_URL}/auction-extended`,
          authorization_header: `Bearer ${AUTH_TOKEN}`
        }
      },
      start_block: 0
    }
  }
};

async function setupChainhooks() {
  console.log('Setting up Chainhooks for Time Auction contract...');
  console.log(`Contract: ${CONTRACT_ADDRESS}.${CONTRACT_NAME}`);
  console.log(`Network: ${NETWORK}`);
  console.log(`Webhook URL: ${WEBHOOK_URL}`);

  try {
    // Register all predicates
    const predicates = [
      timeAuctionPredicate,
      auctionCreatedPredicate,
      bidPlacedPredicate,
      auctionSettledPredicate,
      auctionCancelledPredicate,
      auctionExtendedPredicate
    ];

    for (const predicate of predicates) {
      console.log(`\nRegistering predicate: ${predicate.name}`);
      await client.createPredicate(predicate);
      console.log(`✓ Successfully registered: ${predicate.uuid}`);
    }

    console.log('\n✓ All Chainhooks registered successfully!');
    console.log('\nMonitoring the following events:');
    console.log('  - auction-created: New auction listings');
    console.log('  - bid-placed: All bid activity');
    console.log('  - auction-settled: Completed auctions');
    console.log('  - auction-cancelled: Cancelled auctions');
    console.log('  - auction-extended: Anti-sniping time extensions');

  } catch (error) {
    console.error('Error setting up Chainhooks:', error);
    process.exit(1);
  }
}

setupChainhooks();
