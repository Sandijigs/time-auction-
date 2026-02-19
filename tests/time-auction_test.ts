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

Clarinet.test({
  name: "Can create an auction with buy now price",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;
    
    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'create-auction', [
        types.ascii("NFT"),
        types.uint(1),           // item-id
        types.uint(100000000),    // starting price (100 STX)
        types.uint(150000000),    // reserve price (150 STX)
        types.uint(10000000),     // min increment (10 STX)
        types.uint(86400),        // duration (1 day)
        types.uint(500000000)     // buy now price (500 STX)
      ], deployer.address)
    ]);
    
    const result = block.receipts[0].result.expectOk();
    result.expectTuple()["buy-now-price"].expectUint(500000000);
    
    // Verify auction has buy now price
    const auction = chain.callReadOnlyFn(
      'time-auction',
      'get-auction',
      [types.uint(1)],
      deployer.address
    );
    
    const auctionData = auction.result.expectSome().expectTuple();
    assertEquals(auctionData["buy-now-price"], types.uint(500000000));
  }
});

Clarinet.test({
  name: "Create auction with zero buy now price (disabled)",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;
    
    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'create-auction', [
        types.ascii("NFT"),
        types.uint(1),
        types.uint(100000000),
        types.uint(150000000),
        types.uint(10000000),
        types.uint(86400),
        types.uint(0)  // Buy now disabled
      ], deployer.address)
    ]);
    
    const result = block.receipts[0].result.expectOk();
    result.expectTuple()["buy-now-price"].expectUint(0);
  }
});

Clarinet.test({
  name: "Cannot create auction with buy now price less than starting price",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;
    
    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'create-auction', [
        types.ascii("NFT"),
        types.uint(1),
        types.uint(100000000),
        types.uint(150000000),
        types.uint(10000000),
        types.uint(86400),
        types.uint(50000000)  // 50 STX < starting price 100 STX
      ], deployer.address)
    ]);
    
    block.receipts[0].result.expectErr().expectUint(6013); // ERR_INVALID_BUY_NOW
  }
});

Clarinet.test({
  name: "Can buy it now before any bids",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;
    const wallet1 = accounts.get('wallet_1')!;
    
    // Create auction with buy now
    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'create-auction', [
        types.ascii("NFT"),
        types.uint(1),
        types.uint(100000000),
        types.uint(150000000),
        types.uint(10000000),
        types.uint(86400),
        types.uint(500000000)
      ], deployer.address)
    ]);
    
    // Buy it now
    block = chain.mineBlock([
      Tx.contractCall('time-auction', 'buy-it-now', [
        types.uint(1)
      ], wallet1.address)
    ]);
    
    const result = block.receipts[0].result.expectOk();
    result.expectTuple()["purchase-complete"].expectBool(true);
    result.expectTuple()["price"].expectUint(500000000);
    
    // Verify auction is settled
    const auction = chain.callReadOnlyFn(
      'time-auction',
      'get-auction',
      [types.uint(1)],
      deployer.address
    );
    
    const auctionData = auction.result.expectSome().expectTuple();
    assertEquals(auctionData["is-settled"], types.bool(true));
    assertEquals(auctionData["highest-bidder"], types.some(types.principal(wallet1.address)));
  }
});

Clarinet.test({
  name: "Cannot buy your own auction",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;
    
    // Create auction with buy now
    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'create-auction', [
        types.ascii("NFT"),
        types.uint(1),
        types.uint(100000000),
        types.uint(150000000),
        types.uint(10000000),
        types.uint(86400),
        types.uint(500000000)
      ], deployer.address)
    ]);
    
    // Try to buy own auction
    block = chain.mineBlock([
      Tx.contractCall('time-auction', 'buy-it-now', [
        types.uint(1)
      ], deployer.address)
    ]);
    
    block.receipts[0].result.expectErr().expectUint(6006); // ERR_CANNOT_BID_OWN
  }
});

Clarinet.test({
  name: "Buy now unavailable after first bid",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;
    const wallet1 = accounts.get('wallet_1')!;
    const wallet2 = accounts.get('wallet_2')!;
    
    // Create auction with buy now
    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'create-auction', [
        types.ascii("NFT"),
        types.uint(1),
        types.uint(100000000),
        types.uint(150000000),
        types.uint(10000000),
        types.uint(86400),
        types.uint(500000000)
      ], deployer.address)
    ]);
    
    // Place a bid
    block = chain.mineBlock([
      Tx.contractCall('time-auction', 'place-bid', [
        types.uint(1),
        types.uint(100000000)
      ], wallet1.address)
    ]);
    
    // Try to buy it now
    block = chain.mineBlock([
      Tx.contractCall('time-auction', 'buy-it-now', [
        types.uint(1)
      ], wallet2.address)
    ]);
    
    block.receipts[0].result.expectErr().expectUint(6010); // ERR_BUY_NOW_UNAVAILABLE
  }
});

Clarinet.test({
  name: "Buy now unavailable after auction ends",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;
    const wallet1 = accounts.get('wallet_1')!;
    
    // Create auction with buy now (1 hour duration)
    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'create-auction', [
        types.ascii("NFT"),
        types.uint(1),
        types.uint(100000000),
        types.uint(150000000),
        types.uint(10000000),
        types.uint(3600), // 1 hour
        types.uint(500000000)
      ], deployer.address)
    ]);
    
    // Advance time past auction end
    chain.mineEmptyBlockUntil(100); // Simulate time passing
    
    // Try to buy it now
    block = chain.mineBlock([
      Tx.contractCall('time-auction', 'buy-it-now', [
        types.uint(1)
      ], wallet1.address)
    ]);
    
    block.receipts[0].result.expectErr().expectUint(6010); // ERR_BUY_NOW_UNAVAILABLE
  }
});

Clarinet.test({
  name: "Buy now increases user stats correctly",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;
    const wallet1 = accounts.get('wallet_1')!;
    
    // Create auction with buy now
    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'create-auction', [
        types.ascii("NFT"),
        types.uint(1),
        types.uint(100000000),
        types.uint(150000000),
        types.uint(10000000),
        types.uint(86400),
        types.uint(500000000)
      ], deployer.address)
    ]);
    
    // Buy it now
    block = chain.mineBlock([
      Tx.contractCall('time-auction', 'buy-it-now', [
        types.uint(1)
      ], wallet1.address)
    ]);
    
    // Check user stats
    const userStats = chain.callReadOnlyFn(
      'time-auction',
      'get-user-stats', // You'll need to add this read function
      [types.principal(wallet1.address)],
      deployer.address
    );
    
    const stats = userStats.result.expectSome().expectTuple();
    assertEquals(stats["wins"], types.uint(1));
    assertEquals(stats["buy-now-purchases"], types.uint(1));
  }
});

Clarinet.test({
  name: "Can get buy now price",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;
    
    // Create auction with buy now
    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'create-auction', [
        types.ascii("NFT"),
        types.uint(1),
        types.uint(100000000),
        types.uint(150000000),
        types.uint(10000000),
        types.uint(86400),
        types.uint(500000000)
      ], deployer.address)
    ]);
    
    // Get buy now price
    const result = chain.callReadOnlyFn(
      'time-auction',
      'get-buy-now-price',
      [types.uint(1)],
      deployer.address
    );
    
    result.result.expectOk().expectUint(500000000);
  }
});

Clarinet.test({
  name: "Get buy now price returns error when disabled",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;
    
    // Create auction without buy now
    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'create-auction', [
        types.ascii("NFT"),
        types.uint(1),
        types.uint(100000000),
        types.uint(150000000),
        types.uint(10000000),
        types.uint(86400),
        types.uint(0) // Disabled
      ], deployer.address)
    ]);
    
    // Try to get buy now price
    const result = chain.callReadOnlyFn(
      'time-auction',
      'get-buy-now-price',
      [types.uint(1)],
      deployer.address
    );
    
    result.result.expectErr().expectUint(6010); // ERR_BUY_NOW_UNAVAILABLE
  }
});

Clarinet.test({
  name: "Can check if buy now is available",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;
    
    // Create auction with buy now
    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'create-auction', [
        types.ascii("NFT"),
        types.uint(1),
        types.uint(100000000),
        types.uint(150000000),
        types.uint(10000000),
        types.uint(86400),
        types.uint(500000000)
      ], deployer.address)
    ]);
    
    // Check availability
    const result = chain.callReadOnlyFn(
      'time-auction',
      'is-buy-now-available',
      [types.uint(1)],
      deployer.address
    );
    
    result.result.expectBool(true);
  }
});

Clarinet.test({
  name: "Buy now not available after first bid",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;
    const wallet1 = accounts.get('wallet_1')!;
    
    // Create auction with buy now
    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'create-auction', [
        types.ascii("NFT"),
        types.uint(1),
        types.uint(100000000),
        types.uint(150000000),
        types.uint(10000000),
        types.uint(86400),
        types.uint(500000000)
      ], deployer.address)
    ]);
    
    // Place a bid
    block = chain.mineBlock([
      Tx.contractCall('time-auction', 'place-bid', [
        types.uint(1),
        types.uint(100000000)
      ], wallet1.address)
    ]);
    
    // Check availability
    const result = chain.callReadOnlyFn(
      'time-auction',
      'is-buy-now-available',
      [types.uint(1)],
      deployer.address
    );
    
    result.result.expectBool(false);
  }
});

Clarinet.test({
  name: "Generate buy now receipt",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;
    
    const result = chain.callReadOnlyFn(
      'time-auction',
      'generate-buy-now-receipt',
      [types.uint(1), types.uint(500000000)],
      deployer.address
    );
    
    assertExists(result.result);
    const receipt = result.result.expectOk().expectAscii();
    assertExists(receipt.includes("BUY_NOW_RECEIPT"));
    assertExists(receipt.includes("PRICE:500000000"));
  }
});

Clarinet.test({
  name: "Buy now increases total volume and buy now volume",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;
    const wallet1 = accounts.get('wallet_1')!;
    
    // Create auction with buy now
    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'create-auction', [
        types.ascii("NFT"),
        types.uint(1),
        types.uint(100000000),
        types.uint(150000000),
        types.uint(10000000),
        types.uint(86400),
        types.uint(500000000)
      ], deployer.address)
    ]);
    
    // Get initial volumes
    const initialTotal = chain.callReadOnlyFn(
      'time-auction',
      'get-total-volume', // You'll need to add this read function
      [],
      deployer.address
    );
    
    const initialBuyNow = chain.callReadOnlyFn(
      'time-auction',
      'get-buy-now-volume', // You'll need to add this read function
      [],
      deployer.address
    );
    
    // Buy it now
    block = chain.mineBlock([
      Tx.contractCall('time-auction', 'buy-it-now', [
        types.uint(1)
      ], wallet1.address)
    ]);
    
    // Check volumes after
    const finalTotal = chain.callReadOnlyFn(
      'time-auction',
      'get-total-volume',
      [],
      deployer.address
    );
    
    const finalBuyNow = chain.callReadOnlyFn(
      'time-auction',
      'get-buy-now-volume',
      [],
      deployer.address
    );
    
    assertEquals(finalTotal.result.expectUint() - initialTotal.result.expectUint(), 500000000);
    assertEquals(finalBuyNow.result.expectUint() - initialBuyNow.result.expectUint(), 500000000);
  }
});

Clarinet.test({
  name: "Cannot buy non-existent auction",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const wallet1 = accounts.get('wallet_1')!;
    
    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'buy-it-now', [
        types.uint(999)
      ], wallet1.address)
    ]);
    
    block.receipts[0].result.expectErr().expectUint(6002); // ERR_AUCTION_NOT_FOUND
  }
});

Clarinet.test({
  name: "Cannot buy already settled auction",
  async fn(chain: Chain, accounts: Map<string, Account>) {
    const deployer = accounts.get('deployer')!;
    const wallet1 = accounts.get('wallet_1')!;
    const wallet2 = accounts.get('wallet_2')!;
    
    // Create auction with buy now
    let block = chain.mineBlock([
      Tx.contractCall('time-auction', 'create-auction', [
        types.ascii("NFT"),
        types.uint(1),
        types.uint(100000000),
        types.uint(150000000),
        types.uint(10000000),
        types.uint(86400),
        types.uint(500000000)
      ], deployer.address)
    ]);
    
    // Buy it now
    block = chain.mineBlock([
      Tx.contractCall('time-auction', 'buy-it-now', [
        types.uint(1)
      ], wallet1.address)
    ]);
    
    // Try to buy again
    block = chain.mineBlock([
      Tx.contractCall('time-auction', 'buy-it-now', [
        types.uint(1)
      ], wallet2.address)
    ]);
    
    block.receipts[0].result.expectErr().expectUint(6010); // ERR_BUY_NOW_UNAVAILABLE
  }
});
