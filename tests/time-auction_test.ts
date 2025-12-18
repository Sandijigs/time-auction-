import { Clarinet, Tx, Chain, Account, types } from 'https://deno.land/x/clarinet@v1.7.1/index.ts';
import { assertEquals, assertExists } from 'https://deno.land/std@0.170.0/testing/asserts.ts';

Clarinet.test({
  name: "Can create an auction",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;
    
    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'create-auction', [
        types.ascii("NFT"),
        types.uint(1),        // item-id
        types.uint(100000000), // starting price (100 STX)
        types.uint(150000000), // reserve price (150 STX)
        types.uint(10000000),  // min increment (10 STX)
        types.uint(86400)      // duration (1 day)
      ], deployer.address)
    ]);
    
    block.receipts[0].result.expectOk();
  }
});

Clarinet.test({
  name: "Can place a bid",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;
    const wallet1 = accounts.get('wallet_1')!;
    
    // Create auction
    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'create-auction', [
        types.ascii("NFT"),
        types.uint(1),
        types.uint(100000000),
        types.uint(150000000),
        types.uint(10000000),
        types.uint(86400)
      ], deployer.address)
    ]);
    
    // Place bid
    block = chain.mineBlock([
      Tx.contractCall('time-auction', 'place-bid', [
        types.uint(1),
        types.uint(100000000)
      ], wallet1.address)
    ]);
    
    block.receipts[0].result.expectOk();
  }
});

Clarinet.test({
  name: "Bid too low fails",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;
    const wallet1 = accounts.get('wallet_1')!;
    
    // Create auction
    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'create-auction', [
        types.ascii("NFT"),
        types.uint(1),
        types.uint(100000000),
        types.uint(150000000),
        types.uint(10000000),
        types.uint(86400)
      ], deployer.address)
    ]);
    
    // Bid below starting price
    block = chain.mineBlock([
      Tx.contractCall('time-auction', 'place-bid', [
        types.uint(1),
        types.uint(50000000) // 50 STX - too low
      ], wallet1.address)
    ]);
    
    block.receipts[0].result.expectErr().expectUint(6005);
  }
});

Clarinet.test({
  name: "Cannot bid on own auction",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;
    
    // Create auction
    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'create-auction', [
        types.ascii("NFT"),
        types.uint(1),
        types.uint(100000000),
        types.uint(150000000),
        types.uint(10000000),
        types.uint(86400)
      ], deployer.address)
    ]);
    
    // Try to bid on own auction
    block = chain.mineBlock([
      Tx.contractCall('time-auction', 'place-bid', [
        types.uint(1),
        types.uint(100000000)
      ], deployer.address)
    ]);
    
    block.receipts[0].result.expectErr().expectUint(6006);
  }
});

Clarinet.test({
  name: "Can get auction details",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;
    
    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'create-auction', [
        types.ascii("NFT"),
        types.uint(1),
        types.uint(100000000),
        types.uint(150000000),
        types.uint(10000000),
        types.uint(86400)
      ], deployer.address)
    ]);
    
    let result = chain.callReadOnlyFn(
      'time-auction',
      'get-auction',
      [types.uint(1)],
      deployer.address
    );
    
    assertExists(result.result);
  }
});

Clarinet.test({
  name: "Can check if auction is active",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;
    
    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'create-auction', [
        types.ascii("NFT"),
        types.uint(1),
        types.uint(100000000),
        types.uint(150000000),
        types.uint(10000000),
        types.uint(86400)
      ], deployer.address)
    ]);
    
    let result = chain.callReadOnlyFn(
      'time-auction',
      'is-auction-active',
      [types.uint(1)],
      deployer.address
    );
    
    result.result.expectBool(true);
  }
});

Clarinet.test({
  name: "Can generate bid receipt",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;
    
    let result = chain.callReadOnlyFn(
      'time-auction',
      'generate-bid-receipt',
      [types.uint(1), types.uint(100000000), types.uint(1)],
      deployer.address
    );
    
    assertExists(result.result);
  }
});

Clarinet.test({
  name: "Invalid duration fails",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;

    // Duration too short
    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'create-auction', [
        types.ascii("NFT"),
        types.uint(1),
        types.uint(100000000),
        types.uint(150000000),
        types.uint(10000000),
        types.uint(60) // Only 1 minute - too short
      ], deployer.address)
    ]);

    block.receipts[0].result.expectErr().expectUint(6009);
  }
});

Clarinet.test({
  name: "Can get minimum bid",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;

    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'create-auction', [
        types.ascii("NFT"),
        types.uint(1),
        types.uint(100000000),
        types.uint(150000000),
        types.uint(10000000),
        types.uint(86400)
      ], deployer.address)
    ]);

    let result = chain.callReadOnlyFn(
      'time-auction',
      'get-minimum-bid',
      [types.uint(1)],
      deployer.address
    );

    result.result.expectOk().expectUint(100000000);
  }
});

Clarinet.test({
  name: "Minimum bid increases after first bid",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;
    const wallet1 = accounts.get('wallet_1')!;

    // Create auction
    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'create-auction', [
        types.ascii("TOKEN"),
        types.uint(1),
        types.uint(100000000),
        types.uint(150000000),
        types.uint(10000000),
        types.uint(86400)
      ], deployer.address)
    ]);

    // Place first bid
    block = chain.mineBlock([
      Tx.contractCall('time-auction', 'place-bid', [
        types.uint(1),
        types.uint(100000000)
      ], wallet1.address)
    ]);

    // Check new minimum bid
    let result = chain.callReadOnlyFn(
      'time-auction',
      'get-minimum-bid',
      [types.uint(1)],
      deployer.address
    );

    result.result.expectOk().expectUint(110000000); // 100M + 10M increment
  }
});

Clarinet.test({
  name: "Multiple bids work correctly",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;
    const wallet1 = accounts.get('wallet_1')!;
    const wallet2 = accounts.get('wallet_2')!;

    // Create auction
    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'create-auction', [
        types.ascii("NFT"),
        types.uint(1),
        types.uint(100000000),
        types.uint(150000000),
        types.uint(10000000),
        types.uint(86400)
      ], deployer.address)
    ]);

    // First bid
    block = chain.mineBlock([
      Tx.contractCall('time-auction', 'place-bid', [
        types.uint(1),
        types.uint(100000000)
      ], wallet1.address)
    ]);
    block.receipts[0].result.expectOk();

    // Second bid
    block = chain.mineBlock([
      Tx.contractCall('time-auction', 'place-bid', [
        types.uint(1),
        types.uint(120000000)
      ], wallet2.address)
    ]);
    block.receipts[0].result.expectOk();
  }
});

Clarinet.test({
  name: "Can get current time",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;

    let result = chain.callReadOnlyFn(
      'time-auction',
      'get-current-time',
      [],
      deployer.address
    );

    assertExists(result.result);
  }
});

Clarinet.test({
  name: "Can get time remaining",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;

    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'create-auction', [
        types.ascii("NFT"),
        types.uint(1),
        types.uint(100000000),
        types.uint(150000000),
        types.uint(10000000),
        types.uint(86400)
      ], deployer.address)
    ]);

    let result = chain.callReadOnlyFn(
      'time-auction',
      'get-time-remaining',
      [types.uint(1)],
      deployer.address
    );

    result.result.expectOk();
  }
});

Clarinet.test({
  name: "Auction not found returns error",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;

    let result = chain.callReadOnlyFn(
      'time-auction',
      'get-auction',
      [types.uint(999)],
      deployer.address
    );

    assertEquals(result.result, 'none');
  }
});
