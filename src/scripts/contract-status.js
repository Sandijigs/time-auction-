import { StacksTestnet, StacksMainnet } from '@stacks/network';
import { callReadOnlyFunction, cvToJSON } from '@stacks/transactions';
import dotenv from 'dotenv';

dotenv.config();

const NETWORK = process.env.STACKS_NETWORK || 'testnet';
const CONTRACT_ADDRESS = process.env.CONTRACT_ADDRESS;
const CONTRACT_NAME = process.env.CONTRACT_NAME || 'time-auction';

if (!CONTRACT_ADDRESS) {
  console.error('Error: CONTRACT_ADDRESS environment variable is required');
  process.exit(1);
}

const network = NETWORK === 'mainnet'
  ? new StacksMainnet()
  : new StacksTestnet();

async function checkContractStatus() {
  console.log('\n🔍 Checking Time Auction Contract Status\n');
  console.log(`Network: ${NETWORK}`);
  console.log(`Contract: ${CONTRACT_ADDRESS}.${CONTRACT_NAME}\n`);

  try {
    // Check if contract exists by calling get-current-time
    const timeResult = await callReadOnlyFunction({
      contractAddress: CONTRACT_ADDRESS,
      contractName: CONTRACT_NAME,
      functionName: 'get-current-time',
      functionArgs: [],
      network,
      senderAddress: CONTRACT_ADDRESS,
    });

    const currentTime = cvToJSON(timeResult);

    console.log('✅ Contract is deployed and accessible');
    console.log(`Current blockchain time: ${currentTime.value}\n`);

    console.log('📋 Available Functions:');
    console.log('  Public Functions:');
    console.log('    - create-auction: Create a new auction');
    console.log('    - place-bid: Place a bid on an active auction');
    console.log('    - settle-auction: Settle a completed auction');
    console.log('    - cancel-auction: Cancel an auction (seller only)');
    console.log('');
    console.log('  Read-Only Functions:');
    console.log('    - get-auction: Get auction details by ID');
    console.log('    - get-auction-status: Get auction status');
    console.log('    - get-highest-bid: Get highest bid for an auction');
    console.log('    - get-minimum-bid: Get minimum bid amount');
    console.log('    - get-time-remaining: Get time remaining in auction');
    console.log('    - get-current-time: Get current blockchain time');
    console.log('    - is-auction-active: Check if auction is active');
    console.log('    - is-auction-ended: Check if auction has ended\n');

  } catch (error) {
    console.error('❌ Error accessing contract:', error.message);
    console.log('\nPossible reasons:');
    console.log('  - Contract not yet deployed');
    console.log('  - Incorrect contract address');
    console.log('  - Network connection issues');
    process.exit(1);
  }
}

checkContractStatus();
