// "How it works": the loop behind each number. Text in {{braces}} is filled from the live facts, so it follows changes.
const CHECKED = "2026-12-31";
const BASE_FACTS = { burnEth: "4,000", burnOther: "2,000", uniUsd: "4.97", burnUsd: "19,880", burnUsdUp: "20,180", delegated: "164", quorum: "40 million", threshold: "1 million", circ: "about 884 million", burnAll: "116 million" };
const D = "https://developers.uniswap.org/docs/";
const GH = "https://github.com/Uniswap/";
const HOW = {
  voting: {
    open: "A proposal goes through five stages: two rounds of discussion, one binding vote, a two-day wait, and then the change itself.",
    parts: [
      { h: "The path, stage by stage", fig: { type: "flow", title: "From idea to action", nodes: [
        { t: "Forum post (RFC)", s: "At least 7 days of open discussion", k: "v" },
        { a: "The author adjusts it", t: "Snapshot, the temperature check", s: "5 days. Needs 10 million UNI in favor", k: "v" },
        { a: "Only if it passes", t: "On-chain vote", s: "2-day wait, then about 6 days of voting. Needs {{quorum}} UNI in favor", k: "p" },
        { a: "Only if it passes", t: "Timelock", s: "2-day wait", k: "p" },
        { a: "Anyone can press the button", t: "Executed", s: "The code runs and the change is real", k: "d" }] },
        p: ["The first two stages are a conversation. They're off-chain, so they can stop a bad idea, but they can't move money or change a contract.", "The last three are binding. Once a proposal passes the on-chain vote, no company or board has to approve it, and nobody can change it. Somebody still has to press the button that runs it, but anyone may, and the code does exactly what was voted on. Until that button is pressed, its author can still call it off.", "Forum and Snapshot come first because the DAO agreed to work that way. The contracts themselves only enforce the last three."] },
      { h: "Three rules decide the on-chain vote", p: "They work like rules for a shareholder meeting: who may put an item on the ballot, how many votes make it valid, and which side has more.",
        pk: "Each rule comes with its own example, in the same order.", pairs: [
        ["To put a proposal on-chain, an address needs {{threshold}} UNI of voting power behind it.", "An author holds 200,000 UNI and is delegated 900,000 more. That's 1.1 million, so they can submit."],
        ["At least {{quorum}} UNI must vote for it. This is the quorum, and only votes in favor count toward it.", "38 million vote for and 0 against. It still fails, because 38 is under 40."],
        ["More UNI must vote for it than against it.", "45 million for and 46 million against. It passes the quorum but fails, because more voted no."]] },
      { h: "Some proposals skip a step", p: ["Routine changes to protocol fees use the expedited process: no RFC, straight to Snapshot, then the on-chain vote. UNI holders agreed to that shortcut in UNIfication.", "The contracts would also accept a proposal that skipped Snapshot. That's unusual, and voters may reject it for that reason, but it's why the app watches both places."] },
    ],
    src: [["Governance process", D + "ecosystem/governance/governance-process"], ["Governance contracts", GH + "governance"], ["Cactus", "https://cactushq.xyz/gov/uniswap"]],
  },
  timelock: {
    open: "Passing a vote doesn't change anything yet. The proposal goes into a contract called the timelock, which makes it wait two days in full view.",
    parts: [
      { h: "What happens after the vote", ol: ["Voting closes and the proposal has passed. Anyone can queue it, which starts the clock.", "For two days it sits in the timelock. The exact instructions are public, and nobody can edit them.", "After two days, anyone can press execute. The timelock then carries out the instructions itself.", "If nobody executes it within 14 days after that, it expires and does nothing."],
        fig: { type: "time", title: "Proposal #105, as it really happened", steps: [["Dec 15", "Voting closed, passed", "53.28 million for"], ["Dec 15", "Queued", "The two-day clock starts"], ["Dec 17", "Executed", "v4 fees switched on"]] } },
      { h: "The wait is a safety exit", p: ["The same contract holds the treasury and controls the protocol's settings. So a harmful proposal that slipped through a vote would hit something large.", "Two days gives people time to notice and respond, for example by selling, pulling funds or warning others. Think of the gap between signing a merger and closing it.", "There's one way to stop it. The person who put up the proposal can cancel it until it's executed. If that person's voting power falls below {{threshold}} UNI, anyone can."] },
      { h: "It's the owner, not a guard", p: "The timelock isn't controlled by a person, a board or a multisig. It obeys only the voting contract. That's what makes a UNI vote binding.",
        fig: { type: "flow", nodes: [{ t: "UNI holders", s: "vote", k: "v" }, { a: "A passed vote gives the order", t: "Voting contract", k: "p" }, { a: "Waits two days", t: "Timelock", s: "holds the treasury, owns the settings", k: "d" }, { a: "Then acts", t: "Treasury, fees and other contracts" }] } },
    ],
    src: [["Timelock code", GH + "governance/blob/master/contracts/Timelock.sol"], ["Voting contract code", "https://etherscan.io/address/0x53a328F4086d7C0F1Fa19e594c9b842125263026#code"], ["Governance process", D + "ecosystem/governance/governance-process"], ["Proposal #105", "https://cactushq.xyz/gov/uniswap/proposal/105"]],
  },
  treasury: {
    open: "The treasury is one contract, and only a passed vote can open it. Nearly everything in it is UNI.",
    parts: [
      { h: "How money goes in and comes out", fig: { type: "flow", title: "The treasury's loop", nodes: [
        { t: "2020 launch", s: "430 million UNI, 43% of all UNI, set aside for the DAO", k: "v" },
        { a: "Released to the DAO over four years", t: "Treasury (the timelock contract)", s: "No person holds a key", k: "d" },
        { a: "A proposal names an amount and a recipient", t: "UNI holders vote", k: "p" },
        { a: "Passed, then two days' wait", t: "Paid out", s: "Grants, the Foundation, growth budgets, or a burn" }] },
        p: ["Every payment is written into a proposal: this many UNI to this address. When it passes, nobody signs a check. Anyone can press the button, and the contract pays exactly that.", "The value moves with UNI's price. If UNI falls by half, so does the treasury, because it holds almost nothing else."] },
      { h: "Swap fees don't land here", p: ["This surprises people used to companies. Protocol fees aren't revenue that fills the treasury. They go to a separate jar and are used to burn UNI.", "So the treasury is closer to a founding endowment than to a company's cash account."] },
      { h: "How it differs from Jupiter's", p: "Jupiter is a trading app on another chain, Solana, and it has a DAO of its own. That DAO has leaned on multisig wallets, where a few named signers approve each move. Uniswap's main treasury has no signers at all.", fig: { type: "vs", cols: ["Multisig treasury", "Uniswap's treasury"], rows: [["Who can move funds", "Enough of the named signers", "Only a passed UNI vote"], ["What you're trusting", "The signers' honesty and care", "The contract code and the voters"], ["Speed", "Minutes", "About three weeks from forum post to payment"]] }, after: "Uniswap does have two linked multisigs, one for the Uniswap Foundation and one for a small committee. They hold only what votes have given them, and they can't reach the treasury." },
      { h: "Can new UNI be created?", p: ["Yes, but only through a vote. The UNI contract allows up to 2% of the supply to be minted, at most once a year. It has never been used.", "There's no yearly airdrop. Uniswap gave out 150 million UNI once, in 2020, to people who had already used it. Jupiter planned its airdrop, which it calls Jupuary, as a yearly event, and its DAO voted to postpone the 2026 round."] },
    ],
    src: [["Treasury on Cactus", "https://cactushq.xyz/gov/uniswap/treasury"], ["UNI token code", GH + "governance/blob/master/contracts/Uni.sol"], ["UNI launch", "https://blog.uniswap.org/uni"], ["Jupiter proposal", "https://discuss.jup.ag/t/proposal-net-zero-emissions/39948"]],
  },
  delegation: {
    open: "Holding UNI isn't enough to vote. You first have to point your voting power at someone, and that someone can be you.",
    parts: [
      { h: "How it works, and what never happens", pairs: [
        ["You send one transaction naming an address. It costs a little gas.", "You hold 500 UNI and name your own address."],
        ["Your UNI stays in your wallet. Only the voting power is pointed elsewhere.", "Your wallet still shows 500 UNI, and you can sell them any time."],
        ["That address can now vote with your UNI on every on-chain proposal.", "You open Cactus and vote with 500 votes."],
        ["You can switch or take it back at any time.", "You get busy, so you name a delegate you trust. They now vote with your 500."]] },
      { h: "The date that catches people out", p: ["The voting contract looks at who had which votes at the moment voting opens. Delegate before then, or your UNI doesn't count for that proposal.", "Snapshot counts delegated votes as well. It looks at who had them when the poll was created, so delegate before that.", "UNI sitting on an exchange isn't in your wallet, so you can't delegate it for either vote."],
        fig: { type: "time", title: "When you need to be ready", steps: [["Day 0", "Proposal goes on-chain", "You still have about 2 days to delegate"], ["Day 2", "Voting opens", "Voting power is locked in for this vote"], ["Day 8", "Voting closes", "Votes are counted"]] } },
      { h: "Why a few names matter so much", p: "Of the 1 billion UNI, about {{delegated}} million is delegated to anyone. A handful of large addresses can carry a vote to quorum by themselves.", fig: { type: "bars", title: "How far the delegated votes stretch, in millions of UNI", rows: [{ l: "All UNI ever created", v: 1000, t: "1,000M", c: 5 }, { l: "Delegated, so able to vote", v: 164, t: "{{delegated}}M", c: 0 }, { l: "Needed to pass", v: 40, t: "40M", c: 1 }] } },
    ],
    src: [["Delegation guide", D + "ecosystem/governance/overview"], ["Delegates on Cactus", "https://cactushq.xyz/gov/uniswap/delegates"], ["UNI token code", GH + "governance/blob/master/contracts/Uni.sol"]],
  },
  burn: {
    open: "Most swaps on Uniswap leave a sliver of value in a jar. The only way to open the jar is to give up a set amount of UNI forever.",
    parts: [
      { h: "The loop, step by step", fig: { type: "flow", title: "From a swap to a burn", nodes: [
        { t: "People swap", s: "A small part of the fee is Uniswap's share" },
        { a: "Sent automatically", t: "TokenJar", s: "A mix of tokens piles up. Nobody can simply withdraw it", k: "v" },
        { a: "Opens only for", t: "Firepit, the releaser", s: "Price of opening: {{burnEth}} UNI on Ethereum", k: "p" },
        { a: "Someone pays the UNI and keeps the jar", t: "Dead address", s: "The UNI is stuck there forever", k: "d" }], loop: "Fewer UNI are left in circulation. New swaps refill the jar, and it starts again." },
        ol: ["People swap on Uniswap, and a small part of the fee goes to the protocol.", "That money collects in a contract called TokenJar.", "To take the money out, someone has to give up a set amount of UNI through a second contract. On Ethereum it's called Firepit, and the price is {{burnEth}} UNI.", "They do it when the jar is worth more than that UNI, and they keep the difference. What they get is the mix of tokens in the jar, not more UNI.", "The UNI goes to a dead address that nobody can open. It isn't deleted. It still exists on the record, but it's locked away for good.", "Fewer UNI are left in circulation, and the next swaps start filling the jar again."] },
      { h: "Why $1 of fees doesn't burn $1 of UNI", p: "The contract never checks what the jar is worth. It charges the same UNI every time, like a vending machine with a fixed price. Move the slider to see when somebody would pay it.", sim: "burn" },
      { h: "The gap is there on purpose", pairs: [
        ["The price to open the jar stays fixed.", "It costs {{burnEth}} UNI. At ${{uniUsd}} each, that's about ${{burnUsd}}."],
        ["Fees keep piling up, so at some point the jar is worth more than the price.", "On Monday the jar holds $15,000. By Thursday it holds ${{burnUsdUp}}."],
        ["A contract can't act by itself. The profit is what pays a stranger to come and do the burn.", "Someone gives up the UNI, takes the jar and is ahead by about $300."],
        ["Bots race each other, so nobody can wait for a bigger gap. Only one can win each round.", "A second bot tries a moment later. The jar is empty, so its attempt fails."]], after: ["The gap can still be large after a sudden big deposit or a price jump. Where a jar has built up far more than the price, Uniswap can start the price high and let it fall until someone takes it, so less is given away. It did this on X Layer in December 2026."],
        fig: { type: "line", title: "Why someone always shows up", aria: "The jar's value rises until it passes the fixed price, then drops to zero when someone opens it, and starts rising again", pts: [[0, 2], [4, 13], [5, 20.6], [5.02, 0.4], [7, 7], [9.4, 20.5], [9.42, 0.4], [11, 6]], max: 27, flat: { v: 19.9, l: "Price to open the jar" }, x: ["Fees pile up", "Opened", "Opened again"], cap: "The line is the jar's value. It climbs with every swap and drops to zero each time someone opens it." } },
      { h: "Each chain has its own jar and price", p: ["Opening the jar costs {{burnEth}} UNI on Ethereum and BNB Chain, and {{burnOther}} on most other chains. A vote can change it.", "On other chains the UNI still has to come home. It's bridged back to Ethereum first and burned there. From chains built on the OP Stack, that takes about a week."] },
      { h: "What it means for you as a holder", p: ["A burn doesn't pay you anything. Your UNI stays the same, while the total gets smaller, so your share of all UNI, and of the votes, grows a little. It's closer to a share buyback than to a dividend.", "In numbers: 1 billion UNI were created. About {{burnAll}} have been burned, 100 million of them at once in December 2025. That leaves {{circ}}. Burn 20 million more, and your 1,000 UNI is a slice about 2.3% bigger. The price can still go anywhere."] },
    ],
    src: [["Protocol fee docs", D + "protocols/protocol-fee/overview"], ["Fee contracts", GH + "protocol-fees"], ["Firepit contract", "https://etherscan.io/address/0x0D5Cd355e2aBEB8fb1552F56c965B867346d6721"]],
  },
  fees: {
    open: "Each swap in a pool pays a fee. Most of it goes to the people who supplied the pool. On the chains and pools where UNI holders have switched it on, a small part goes to the protocol. This is the full path of that small part, from the swap to the burn.",
    parts: [
      { h: "Who gets what from one swap", p: "Take a $10,000 swap in a pool that charges 0.30%. The fee is $30.", fig: { type: "split", title: "A $30 fee on a $10,000 swap, version 2 or 3", parts: [{ l: "Liquidity providers", s: "for supplying the tokens", v: 25, t: "$25" }, { l: "The protocol", s: "goes to the TokenJar", v: 5, t: "$5", c: 1 }] }, after: ["In v2 and v3 the protocol's part comes out of what the liquidity providers would have earned. The person swapping pays the same $30 either way.", "v4 works differently. The protocol's part is added on top, so the person swapping pays it. The same swap would cost $30 plus $5."] },
      { h: "How the size of the cut is set", p: "In v3 the cut depends on the pool's fee level: a quarter of the fee in 0.01% and 0.05% pools, and a sixth in 0.30% and 1% pools. In v4 it follows a curve and can never go above 0.1%.", wide: true, fig: { type: "bars", title: "The protocol's cut of a $10,000 swap", rows: [{ l: "v2, any pool (0.30%)", v: 5, t: "$5.00" }, { l: "v3, 0.01% pool", v: 0.25, t: "$0.25" }, { l: "v3, 0.05% pool", v: 1.25, t: "$1.25" }, { l: "v3, 0.30% pool", v: 5, t: "$5.00" }, { l: "v3, 1% pool", v: 16.67, t: "$16.67" }, { l: "v4, 0.05% pool, added on top", v: 1.25, t: "$1.25", c: 2 }, { l: "v4, 1% pool, added on top", v: 10, t: "$10.00", c: 2 }] } },
      { h: "The whole pipeline", p: ["Fees come in from several places, and each has a fee adapter: a small contract that works out Uniswap's share and passes it on.", "Everything on one chain ends up in one TokenJar. The jar's own code can never be changed, and it opens only for the releaser. Which releaser that is, UNI holders decide by vote."], fig: { type: "flow", title: "From swap to burn", nodes: [
        { t: "v2, v3 and v4 pools, and the Unichain network", s: "UniswapX can be added by vote" },
        { a: "Works out Uniswap's share", t: "Fee adapter", k: "v" },
        { a: "One jar per chain", t: "TokenJar", s: "holds the mix of tokens", k: "v" },
        { a: "Someone gives up the set amount of UNI", t: "Releaser", s: "{{burnEth}} UNI on Ethereum, {{burnOther}} on most chains", k: "p" },
        { a: "On other chains the UNI is bridged home first", t: "Dead address on Ethereum", s: "out of circulation for good", k: "d" }] } },
      { h: "Who controls the dials", p: "UNI holders do, by vote. They can turn fees on for a new chain, change the cut, or change the price of opening the jar. That's why so many recent proposals are called Protocol Fee Expansion.", fig: { type: "fan", title: "What a fee vote can change", from: { t: "A passed UNI vote", k: "d" }, to: [{ t: "Which chains", s: "charge a protocol fee" }, { t: "How big a cut", s: "for each kind of pool" }, { t: "The jar's price", s: "in UNI, chain by chain" }] } },
      { h: "Where it started", p: "Fees were switched on at the end of 2025 by UNIfication. The same vote burned 100 million UNI from the treasury at once, to stand in for the years when no fees were collected. It also sent Unichain's sequencer fees into the burn, after costs and Optimism's 15%." },
    ],
    src: [["How the fees work", D + "protocols/protocol-fee/overview"], ["Fee levels", D + "protocols/protocol-fee/concepts/fees"], ["Fee contracts", GH + "protocol-fees"], ["UNIfication", GH + "protocol-fees/blob/main/proposals/unification.md"]],
  },
};
