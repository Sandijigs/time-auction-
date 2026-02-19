;; Time-Based Auction System - Clarity 4
;; NFT and token auctions with real-time expiration
;;
;; Clarity 4 Features Used:
;; - stacks-block-time: Precise auction timing and expiration
;; - to-ascii?: Generate bid receipts
;; - print: Event logging for monitoring
;;
;; NOTE: Testnet deployment uses simplified payment model
;; Production version should implement proper escrow with as-contract

;; ============================================
;; CONSTANTS
;; ============================================

(define-constant CONTRACT_OWNER tx-sender)
(define-constant ERR_UNAUTHORIZED (err u6001))
(define-constant ERR_AUCTION_NOT_FOUND (err u6002))
(define-constant ERR_AUCTION_ENDED (err u6003))
(define-constant ERR_AUCTION_NOT_ENDED (err u6004))
(define-constant ERR_BID_TOO_LOW (err u6005))
(define-constant ERR_CANNOT_BID_OWN (err u6006))
(define-constant ERR_ALREADY_SETTLED (err u6007))
(define-constant ERR_RESERVE_NOT_MET (err u6008))
(define-constant ERR_INVALID_DURATION (err u6009))

;; NEW: Buy It Now errors
(define-constant ERR_BUY_NOW_UNAVAILABLE (err u6010))
(define-constant ERR_BUY_NOW_EXPIRED (err u6011))
(define-constant ERR_BUY_NOW_ALREADY_SOLD (err u6012))

;; Minimum auction duration: 1 hour
(define-constant MIN_DURATION u3600)
;; Maximum auction duration: 30 days
(define-constant MAX_DURATION u2592000)
;; Extension time when bid placed near end: 10 minutes
(define-constant EXTENSION_TIME u600)
;; Extension threshold: 10 minutes before end
(define-constant EXTENSION_THRESHOLD u600)

;; ============================================
;; DATA STRUCTURES
;; ============================================

(define-map auctions
  { auction-id: uint }
  {
    seller: principal,
    item-type: (string-ascii 20),
    item-id: uint,
    starting-price: uint,
    reserve-price: uint,
    min-increment: uint,
    ;; NEW: Buy It Now price (0 if not available)
    buy-now-price: uint,
    highest-bid: uint,
    highest-bidder: (optional principal),
    start-time: uint,
    end-time: uint,
    original-end-time: uint,
    bid-count: uint,
    is-settled: bool
  }
)

(define-map bid-history
  { auction-id: uint, bid-index: uint }
  {
    bidder: principal,
    amount: uint,
    timestamp: uint
  }
)

(define-map user-bids
  { user: principal }
  {
    active-bids: uint,
    total-bids: uint,
    wins: uint,
    ;; NEW: Track buy now purchases separately
    buy-now-purchases: uint
  }
)

(define-data-var next-auction-id uint u1)
(define-data-var total-volume uint u0)
;; NEW: Track volume from buy now transactions
(define-data-var buy-now-volume uint u0)

;; ============================================
;; EVENTS (using print for monitoring)
;; ============================================

(define-private (log-auction-created (auction-id uint) (seller principal) (item-type (string-ascii 20)) (starting-price uint) (end-time uint) (buy-now-price uint))
  (print { 
    event: "auction-created", 
    auction-id: auction-id, 
    seller: seller, 
    item-type: item-type, 
    starting-price: starting-price, 
    buy-now-price: buy-now-price,
    end-time: end-time, 
    timestamp: stacks-block-time 
  })
)

(define-private (log-bid-placed (auction-id uint) (bidder principal) (bid-amount uint) (bid-number uint))
  (print { 
    event: "bid-placed", 
    auction-id: auction-id, 
    bidder: bidder, 
    bid-amount: bid-amount, 
    bid-number: bid-number, 
    timestamp: stacks-block-time 
  })
)

;; NEW: Buy now event
(define-private (log-buy-now (auction-id uint) (buyer principal) (price uint))
  (print { 
    event: "buy-now-purchase", 
    auction-id: auction-id, 
    buyer: buyer, 
    price: price, 
    timestamp: stacks-block-time 
  })
)

(define-private (log-auction-settled (auction-id uint) (winner principal) (winning-bid uint) (reserve-met bool))
  (print { 
    event: "auction-settled", 
    auction-id: auction-id, 
    winner: winner, 
    winning-bid: winning-bid, 
    reserve-met: reserve-met, 
    timestamp: stacks-block-time 
  })
)

(define-private (log-auction-cancelled (auction-id uint) (seller principal))
  (print { 
    event: "auction-cancelled", 
    auction-id: auction-id, 
    seller: seller, 
    timestamp: stacks-block-time 
  })
)

(define-private (log-auction-extended (auction-id uint) (old-end uint) (new-end uint))
  (print { 
    event: "auction-extended", 
    auction-id: auction-id, 
    old-end-time: old-end, 
    new-end-time: new-end, 
    timestamp: stacks-block-time 
  })
)

;; ============================================
;; READ-ONLY FUNCTIONS
;; ============================================

(define-read-only (get-auction (auction-id uint))
  (map-get? auctions { auction-id: auction-id })
)

(define-read-only (get-current-time)
  stacks-block-time
)

;; NEW: Check if buy now is available
(define-read-only (is-buy-now-available (auction-id uint))
  (match (map-get? auctions { auction-id: auction-id })
    auction (and 
      (> (get buy-now-price auction) u0)
      (< stacks-block-time (get end-time auction))
      (is-eq (get bid-count auction) u0)
      (not (get is-settled auction))
    )
    false
  )
)

;; NEW: Get buy now price
(define-read-only (get-buy-now-price (auction-id uint))
  (match (map-get? auctions { auction-id: auction-id })
    auction (if (> (get buy-now-price auction) u0)
              (ok (get buy-now-price auction))
              (err ERR_BUY_NOW_UNAVAILABLE))
    (err ERR_AUCTION_NOT_FOUND)
  )
)

(define-read-only (get-time-remaining (auction-id uint))
  (match (map-get? auctions { auction-id: auction-id })
    auction (if (> (get end-time auction) stacks-block-time)
              (ok (- (get end-time auction) stacks-block-time))
              (ok u0))
    (err u0)
  )
)

(define-read-only (is-auction-active (auction-id uint))
  (match (map-get? auctions { auction-id: auction-id })
    auction (and (>= stacks-block-time (get start-time auction))
                 (< stacks-block-time (get end-time auction))
                 (not (get is-settled auction)))
    false
  )
)

(define-read-only (get-minimum-bid (auction-id uint))
  (match (map-get? auctions { auction-id: auction-id })
    auction (if (is-eq (get highest-bid auction) u0)
              (ok (get starting-price auction))
              (ok (+ (get highest-bid auction) (get min-increment auction))))
    (err u0)
  )
)

;; Generate bid receipt using to-ascii?
(define-read-only (generate-bid-receipt 
    (auction-id uint) 
    (bid-amount uint)
    (bid-number uint)
  )
  (let
    (
      (auction-str (unwrap-panic (to-ascii? auction-id)))
      (amount-str (unwrap-panic (to-ascii? bid-amount)))
      (bid-str (unwrap-panic (to-ascii? bid-number)))
      (time-str (unwrap-panic (to-ascii? stacks-block-time)))
    )
    (concat "BID_RECEIPT|AUCTION:"
      (concat auction-str
        (concat "|AMOUNT:"
          (concat amount-str
            (concat "|BID_NUM:"
              (concat bid-str
                (concat "|TIME:" time-str)
              )
            )
          )
        )
      )
    )
  )
)

;; NEW: Generate buy now receipt
(define-read-only (generate-buy-now-receipt 
    (auction-id uint) 
    (price uint)
  )
  (let
    (
      (auction-str (unwrap-panic (to-ascii? auction-id)))
      (price-str (unwrap-panic (to-ascii? price)))
      (time-str (unwrap-panic (to-ascii? stacks-block-time)))
    )
    (concat "BUY_NOW_RECEIPT|AUCTION:"
      (concat auction-str
        (concat "|PRICE:"
          (concat price-str
            (concat "|TIME:" time-str)
          )
        )
      )
    )
  )
)

;; ============================================
;; PUBLIC FUNCTIONS
;; ============================================

;; Create a new auction (with optional buy now price)
(define-public (create-auction
    (item-type (string-ascii 20))
    (item-id uint)
    (starting-price uint)
    (reserve-price uint)
    (min-increment uint)
    (duration uint)
    (buy-now-price uint) ;; NEW: 0 = disabled
  )
  (let
    (
      (auction-id (var-get next-auction-id))
      (start-time stacks-block-time)
      (end-time (+ stacks-block-time duration))
    )
    ;; Validate duration
    (asserts! (>= duration MIN_DURATION) ERR_INVALID_DURATION)
    (asserts! (<= duration MAX_DURATION) ERR_INVALID_DURATION)
    
    ;; Validate buy now price if provided
    (asserts! (or (is-eq buy-now-price u0) (>= buy-now-price starting-price)) 
              (err u6013)) ;; ERR_INVALID_BUY_NOW
    
    ;; Create auction
    (map-set auctions
      { auction-id: auction-id }
      {
        seller: tx-sender,
        item-type: item-type,
        item-id: item-id,
        starting-price: starting-price,
        reserve-price: reserve-price,
        min-increment: min-increment,
        buy-now-price: buy-now-price, ;; NEW
        highest-bid: u0,
        highest-bidder: none,
        start-time: start-time,
        end-time: end-time,
        original-end-time: end-time,
        bid-count: u0,
        is-settled: false
      }
    )
    
    (var-set next-auction-id (+ auction-id u1))

    ;; Log event
    (log-auction-created auction-id tx-sender item-type starting-price end-time buy-now-price)

    (ok {
      auction-id: auction-id,
      start-time: start-time,
      end-time: end-time,
      buy-now-price: buy-now-price
    })
  )
)

;; NEW: Buy It Now function
(define-public (buy-it-now (auction-id uint))
  (let
    (
      (auction (unwrap! (map-get? auctions { auction-id: auction-id }) ERR_AUCTION_NOT_FOUND))
      (buy-now (get buy-now-price auction))
      (seller (get seller auction))
    )
    ;; Validate buy now is available
    (asserts! (is-buy-now-available auction-id) ERR_BUY_NOW_UNAVAILABLE)
    
    ;; Cannot buy your own auction
    (asserts! (not (is-eq tx-sender seller)) ERR_CANNOT_BID_OWN)
    
    ;; Transfer payment to seller
    (try! (stx-transfer? buy-now tx-sender seller))
    
    ;; Mark auction as settled
    (map-set auctions
      { auction-id: auction-id }
      (merge auction { 
        is-settled: true,
        highest-bid: buy-now,
        highest-bidder: (some tx-sender)
      })
    )
    
    ;; Update stats
    (var-set total-volume (+ (var-get total-volume) buy-now))
    (var-set buy-now-volume (+ (var-get buy-now-volume) buy-now))
    
    ;; Update buyer stats
    (let
      (
        (buyer-stat (default-to { active-bids: u0, total-bids: u0, wins: u0, buy-now-purchases: u0 }
                                (map-get? user-bids { user: tx-sender })))
      )
      (map-set user-bids
        { user: tx-sender }
        (merge buyer-stat { 
          buy-now-purchases: (+ (get buy-now-purchases buyer-stat) u1),
          wins: (+ (get wins buyer-stat) u1)
        })
      )
    )
    
    ;; Log event
    (log-buy-now auction-id tx-sender buy-now)
    (log-auction-settled auction-id tx-sender buy-now true)
    
    (ok {
      purchase-complete: true,
      price: buy-now,
      receipt: (generate-buy-now-receipt auction-id buy-now)
    })
  )
)

;; Place a bid (updated to check buy now availability)
(define-public (place-bid (auction-id uint) (bid-amount uint))
  (let
    (
      (auction (unwrap! (map-get? auctions { auction-id: auction-id }) ERR_AUCTION_NOT_FOUND))
      (min-bid (unwrap! (get-minimum-bid auction-id) ERR_AUCTION_NOT_FOUND))
      (current-highest (get highest-bid auction))
      (bid-count (get bid-count auction))
      (time-to-end (- (get end-time auction) stacks-block-time))
    )
    ;; Verify auction is active
    (asserts! (is-auction-active auction-id) ERR_AUCTION_ENDED)
    
    ;; Cannot bid on own auction
    (asserts! (not (is-eq tx-sender (get seller auction))) ERR_CANNOT_BID_OWN)
    
    ;; Verify bid meets minimum
    (asserts! (>= bid-amount min-bid) ERR_BID_TOO_LOW)
    
    ;; Refund previous highest bidder
    (match (get highest-bidder auction)
      prev-bidder (try! (stx-transfer? current-highest tx-sender prev-bidder))
      true
    )

    ;; Accept new bid
    (var-set total-volume (+ (var-get total-volume) bid-amount))
    
    ;; Extend auction if bid near end (anti-sniping)
    (let
      (
        (old-end-time (get end-time auction))
        (new-end-time (if (< time-to-end EXTENSION_THRESHOLD)
                        (+ stacks-block-time EXTENSION_TIME)
                        (get end-time auction)))
        (was-extended (< time-to-end EXTENSION_THRESHOLD))
      )
      ;; Update auction
      (map-set auctions
        { auction-id: auction-id }
        (merge auction {
          highest-bid: bid-amount,
          highest-bidder: (some tx-sender),
          bid-count: (+ bid-count u1),
          end-time: new-end-time
        })
      )
      
      ;; Record bid history
      (map-set bid-history
        { auction-id: auction-id, bid-index: bid-count }
        {
          bidder: tx-sender,
          amount: bid-amount,
          timestamp: stacks-block-time
        }
      )
      
      ;; Update user stats
      (let
        (
          (user-stat (default-to { active-bids: u0, total-bids: u0, wins: u0, buy-now-purchases: u0 }
                                (map-get? user-bids { user: tx-sender })))
        )
        (map-set user-bids
          { user: tx-sender }
          (merge user-stat {
            active-bids: (+ (get active-bids user-stat) u1),
            total-bids: (+ (get total-bids user-stat) u1)
          })
        )
      )

      ;; Log events
      (log-bid-placed auction-id tx-sender bid-amount (+ bid-count u1))
      (if was-extended
        (begin (log-auction-extended auction-id old-end-time new-end-time) true)
        true
      )

      (ok {
        bid-accepted: bid-amount,
        bid-number: (+ bid-count u1),
        new-end-time: new-end-time,
        receipt: (generate-bid-receipt auction-id bid-amount (+ bid-count u1))
      })
    )
  )
)

;; Settle auction after it ends (unchanged)
(define-public (settle-auction (auction-id uint))
  (let
    (
      (auction (unwrap! (map-get? auctions { auction-id: auction-id }) ERR_AUCTION_NOT_FOUND))
      (seller (get seller auction))
      (winning-bid (get highest-bid auction))
    )
    ;; Verify auction has ended (using stacks-block-time)
    (asserts! (>= stacks-block-time (get end-time auction)) ERR_AUCTION_NOT_ENDED)
    (asserts! (not (get is-settled auction)) ERR_ALREADY_SETTLED)
    
    ;; Check if reserve was met
    (if (and (> winning-bid u0) (>= winning-bid (get reserve-price auction)))
      ;; Successful auction
      (let
        (
          (winner (unwrap! (get highest-bidder auction) ERR_AUCTION_NOT_FOUND))
        )
        ;; Transfer funds to seller
        (try! (stx-transfer? winning-bid tx-sender seller))
        
        ;; Update stats
        (var-set total-volume (+ (var-get total-volume) winning-bid))
        
        ;; Update winner stats
        (let
          (
            (winner-stat (default-to { active-bids: u0, total-bids: u0, wins: u0, buy-now-purchases: u0 }
                                    (map-get? user-bids { user: winner })))
          )
          (map-set user-bids
            { user: winner }
            (merge winner-stat { wins: (+ (get wins winner-stat) u1) })
          )
        )
        
        (map-set auctions
          { auction-id: auction-id }
          (merge auction { is-settled: true })
        )

        ;; Log event
        (log-auction-settled auction-id winner winning-bid true)

        (ok {
          winner: winner,
          winning-bid: winning-bid,
          reserve-met: true
        })
      )
      ;; Reserve not met - refund highest bidder
      (begin
        (match (get highest-bidder auction)
          bidder (try! (stx-transfer? winning-bid tx-sender bidder))
          true
        )
        
        (map-set auctions
          { auction-id: auction-id }
          (merge auction { is-settled: true })
        )

        ;; Log event
        (log-auction-settled auction-id seller u0 false)

        (ok {
          winner: seller,
          winning-bid: u0,
          reserve-met: false
        })
      )
    )
  )
)

;; Cancel auction (only if no bids) - updated to handle buy now
(define-public (cancel-auction (auction-id uint))
  (let
    (
      (auction (unwrap! (map-get? auctions { auction-id: auction-id }) ERR_AUCTION_NOT_FOUND))
    )
    (asserts! (is-eq tx-sender (get seller auction)) ERR_UNAUTHORIZED)
    (asserts! (is-eq (get bid-count auction) u0) ERR_BID_TOO_LOW)
    (asserts! (not (get is-settled auction)) ERR_ALREADY_SETTLED)
    
    (map-set auctions
      { auction-id: auction-id }
      (merge auction { is-settled: true })
    )

    ;; Log event
    (log-auction-cancelled auction-id tx-sender)

    (ok true)
  )
)
