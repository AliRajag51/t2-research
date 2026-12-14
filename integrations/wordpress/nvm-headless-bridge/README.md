# NVM Headless Core

2.7.3 improves passive logging coverage (31 October 2026). Checkout and pay-page
notices are observed in page scopes without creating submission attempts. Loss
summaries distinguish a known capacity, sink, observer exception or reentrancy
cause; mixed/unspecified causes remain `other`. Limits, hooks and business
behaviour are unchanged. Requires both companion source updates for page notices;
not live until separately reviewed and installed.


Reusable WordPress/WooCommerce transport for NVM headless storefronts. The
directory slug remains `nvm-headless-bridge` for compatible in-place upgrades.

Owns REST transport, authentication, account operations, cart/session recovery,
single-use checkout handoff, origin validation, redirect policy, generic
checkout isolation, maintenance mode and shipping facts. It must contain no
site-specific product contract, certificate, pricing or brand logic.

Configure it in WooCommerce → Headless Core. The server-only bridge key must
match `NVM_BRIDGE_KEY` on the Next.js deployment.

## 2.7.2: local recovery export candidate

Temporary account-cart recovery now exports WooCommerce-validated plain cart
lines without calling the business-update session exporter. Recovery no longer
fires `woocommerce_cart_updated` or reaches abandoned-cart capture through that
call. The real login exporter and native Store API lifecycle remain unchanged.
Existing session and coupon data, intentional clears, ownership, concurrent
change refusals and cleanup retain their rules. No theme-specific callback or
setting is changed. This candidate is based on 2.7.1 and does not include the
separate 2.8.1 theme/coupon/return work. Carry the correction forward into that
frozen candidate before any future release. Local tests and archives do not
authorize installation or establish production verification.

## 2.7.1: affiliate campaign transport

Carries AffiliateWP's separate `campaign` query field through the existing
storefront redirect. It uses the native 100-byte input limit, string/UTF-8
validation, control-byte rejection and WordPress text sanitization. Oversized
labels are omitted, not cut through UTF-8. Existing referral, coupon, UTM,
private-query and redirect rules stay intact. No credit/cookie or order rule
changes. Install separately and verify the actual public redirect path.

## 2.7.0: Core owns the shared observer

Observer protocol 2 (storefront contract section 13, "Observer ownership and
attestation"). Core still defines and boots `NVM_Observation` when it is
included; a companion's bundled copy (Elite Edge Commerce 0.10.0) is now only
a fallback loaded on `plugins_loaded` when no plugin defined the class, so this
copy observes whenever Core is active, whatever the plugin load order. Rows
take their `service_version` from each plugin's own `VERSION`, registered with
`NVM_Observation::register_service()` (`unknown` before registration), and
`NVM_Observation::OBSERVER_PROTOCOL` is `2`. No hook, priority, callback order,
row or commerce decision changes. A companion that still defines the class at
include time (Commerce 0.9.x or older) keeps winning when it loads first: the
upgrade that removes the shadowing is the companion's. Separate installation.

## 2.6.3: failure evidence through the native sink and watcher

Preserves thrown REST/profile-sync exceptions, recovery phase, bounded relative
PHP code locations (including evaluated-code parent/line), safe symbols and six
frames/two causes. A passive `wp_error_added` observer retains code callsites for
the actual returned error in bounded request memory, never messages/arguments.
Fatal fallback rows retain a safe code location without invoking WordPress or Woo
at shutdown. Error records have a 4 KiB line allowance; oversized details compact
with an omission count. The 512 KiB request budget is unchanged, and validation
warnings cannot spend the final error reserve.

Critical rows also go to the existing native Woo logger under
`nvm-customer-faults`, with the same event ID. This preserves sparse faults when
busy journey tails roll past them; it does not guarantee delivery or unlimited
retention. Mirror failures are explicit. The monitor deduplicates both sources
in memory, reads at most 512 KiB, and reports independent fault/activity ranges.
Install companion Commerce 0.8.3 too; either new companion can supply the shared
adapter. During a mixed-version rollout new callsites guard optional methods,
but diagnostic capability is not established until the new adapter is loaded.
No cart/auth/checkout decisions or retries change. These packages require
separate production installation.

## 2.6.2: accessible recovery exception diagnostics

The existing recovery-failure journey row now includes a closed exception type,
allowlisted source location, up to three safe frames and two causes. Messages,
arguments, raw stacks and customer/cart values remain excluded. The original
PHP error-log line and recovery behavior stay unchanged, including logging-off
and sink-failure behavior. Companion Commerce 0.8.2 bundles the same generic
adapter so either plugin can load first. No new hook, request or retry.
These archives require separate production installation.

## 2.6.1: native validation notice count

Adds only the bounded numeric `notice_count` observation field and matching
release labels. The adapter stays byte-identical to Commerce 0.8.1. Commerce's
existing classic validation callback uses this count to distinguish native
notice refusals from zero `WP_Error` codes; no new hook or checkout rule.
Install both companion packages to keep the shared adapter schema aligned.

## 2.6.0: persistent browser correlation

Accepts an optional signed `visitor_ref` from compatible storefronts and
carries it through the existing handoff, return, WP observation cookie and
signed order observation metadata. Native rows distinguish a presented cookie
from a transferred reference. This is browser correlation only; raw visitor
IDs never leave the storefront cookie, and the reference authorizes nothing.
`NVM_VISITOR_OBSERVABILITY` or `nvm_visitor_observability=off` can disable it
without disabling other logging. Old payloads remain accepted. No new commerce
read, setting write or checkout rule. Companion Commerce 0.8.0 has the same
generic adapter. Install compatible PHP before enabling the new frontend wire.

## 2.5.1: closed promotion observation fields

Adds only the shared adapter vocabulary for passive promotion decisions and
updates release labels. The adapter remains byte-identical to Commerce 0.7.1.
No Core authentication, cart, checkout, routing or settings behavior changes.
Commerce 0.7.1 independently enables its existing lifecycle observer in
catalogue mode; Core does not activate or implement any promotion rule.

## 2.5.0: passive native observation

The completion update maps existing Store API cart shipping-rate, customer
and extension operations into the same closed cart observation, including
the persistence `validate` stage. The shared adapter also supports an early
checkout request scope that upgrades at the checked native hook without
changing its IDs or initializing authentication/session state.

2.5.0 is main's 2.4.0 (the opt-in native account baskets below) plus this
observation; the two builds never share a version. With the persistence
option on, the native basket boundaries add closed rows under the IDs of the
request they belong to, `source:bridge.cart` (contract section 13, "Native
basket identity and persistence"): `cart.persistence.restore`,
`cart.persistence.write` (ok, skipped disabled/unchanged, or failed with
`status:503`, which is the truthful outcome of a request whose
`wp.rest.completed` row was written before persistence turned it into a 503),
`cart.persistence.attach` (ok, skipped unsupported/invalid/ownership, failed
by stage; authentication still succeeds) and `account.cart.recovery.failed`
with a closed reason. Rows carry no owner or user ID, token, session key,
cart line, product, quantity, count or amount, and none is written while a
basket transaction is open. Rows from filters outside a request's callback use
the generic `request_event($request, $name, $fields)`, which reuses or creates
that mapped request's scope. Main's own `nvm_cart_persistence_failed` and
`nvm_account_cart_recovery_failed` error_log lines are unchanged with
observation on or off.

Adds closed JSON observation of mapped bridge/Store API dispatch and existing
verified auth/account/affiliate/handoff/return outcomes. Service `nvm-core`,
release `2.5.1`, fixed native Woo logger source `nvm-customer-journey`, sanitized
PHP error_log fallback. No order/payment business rule or analytics change.
`NVM_CUSTOMER_LOGGING` (then `nvm_customer_logging` option, default on) enables
output only for true/1/'1'/'on'/'yes'. Observation never generates a key, saves
an option, exports logs, creates a job or calls WC/session for correlation.

Companion lifecycle observers distinguish genuinely new classic orders
(pre-save ID 0 becoming positive) from resumed pending/failed orders. The
closed `resumed` outcome on `checkout.order.processed` reports the checkpoint;
only previously signed order/customer-bound metadata supplies original journey
ancestry. Resuming an unattributed order never backfills that origin. Blocks
draft/process evidence remains separate; Core's return-binding rules are unchanged.

`includes/observation.php` is the generic runtime, bundled byte-identically by
compatible companion plugins so either can load first. Callback/permission
wrappers and request-keyed WeakMap completion handle nested REST dispatch,
short circuits, validation and exceptions. Every scope restores in finally;
unknown/deep nested callbacks are detached. Verified actor binding uses the
existing successful validators/session results, never submitted IDs or an
extra authentication call. Native wp_login/wp_logout observe verified native
auth outcomes; set_current_user updates only a relevant native browser scope,
never an explicit bridge identity or public scope. Logout/failed auth/switch clears prior subject
bindings. Public products/reviews/shipping/status suppress signed headers,
cookies and actor binding and do not set observation cookies.

The canonical wire and shared cookie match integration-contract §13 and
`tests/fixtures/telemetry-wire.json`. Header domain is
`nvm-observability-v1:header:`, actor/order pseudorefs use the actor/order
domains. Optional traceparent must agree exactly. Duplicate JSON keys,
noncanonical encodings, unknown fields, invalid IDs/timestamps and altered
MACs are ignored without changing the business outcome.

WordPress's distinct HttpOnly/Secure-on-HTTPS/SameSite=Lax/path=/ cookie is
`nvm_observation_wp`. Its domain is `nvm-observability-v1:wp-cookie:` and it is
written as version 2, canonical
`{v:2,issued_at,started_at,journey_id,checkout_attempt_id?,actor_ref?,actor_verified_at?}`
(the §13 golden vectors pin the bytes). Version 1 is still read (`started_at` =
`issued_at`) and rewritten as version 2. Idle lifetime 1800 s from `issued_at`,
lineage cap 43200 s from `started_at` (never advanced), actor 1800 s from its
own verification (an aged actor is dropped and the journey and attempt kept),
at most 60 s of future skew. The handoff starts a fresh lineage; native
login/logout keep a presented one (a sign-in never carries the previous
actor's attempt). A presented, valid cookie that is version 1, has just
dropped its actor or is at least 300 s old is renewed (issued time only, at
most once per request, never minted, never through a Woo session or
transient) after browser Store API cart calls and checkout POSTs, never a GET
checkout; a companion renews it on checkout/pay renders and submissions. A
native request scope whose carried actor is not the signed-in user drops that
actor's bindings. The shared storefront cookie uses its separate cookie domain
and cannot be interchanged. Cookies authorize nothing.

Existing single-use 120-second records and 2-hour return context carry an
optional validated observation sidecar. Redemption adds optional observation,
never a URL parameter. Cookie-identity handoff still makes zero WC/session
initialization/read/write calls. Receipt observation uses the existing
owner/key/status/v2-binding proof; pending/on-hold receipt eligibility is not
payment completion. Core exposes generic supplied-order availability to a
companion without introducing a site class dependency.

On its existing return-binding success path (classic
`woocommerce_checkout_order_processed`, Blocks
`woocommerce_store_api_checkout_order_processed`), Core emits
`order.return.bound{stage:return,order_status}` importing the return record's
stored handoff observation in the current request's trace, with no extra
read, so an order stays joined to its handoff for the record's two hours even
after the WP cookie idled out. `receipt.verified` carries the loaded order's
closed `order_status`.

The generic runtime offers companions a passive request-scope API:
`request_scope()` (a request-long scope from the WP cookie only when none is
active, optionally tracking a `classic` or `pay_order` terminal),
`checkpoint()`, `attempt_order()`, `attempt_boundary()`, `attempt_matches()`,
`terminal()`, `capture_as()`, `renew_cookie()` and `now_iso()`. A tracked
attempt that ends with neither success nor a reported end emits one
`checkout.attempt.ended{outcome:incomplete}` at shutdown.
`attempt_boundary($hook)` says whether a callback runs at the tracked
attempt's own boundary: WordPress's hook stack (`$wp_current_filter`, names
only) is exactly the one that opened the scope with `$hook` in place of the
opening hook. A hook fired from inside another callback, a name an exception
left on the stack and an unreadable stack are not; a companion abstains there
rather than guess. `attempt_order()` binds the tracked attempt to a supplied
order object (kept by identity, so a pre-save object counts by the ID its save
gives it) or canonical native ID, never a read; a provisional binding gives
way to any later one and a final one is never replaced. `attempt_matches()`
compares an order with that binding. `terminal('success', $order)` ends the
attempt only for the bound order; a success reported before the final binding
is remembered (at most 16 orders) and ends it if the bound order turns out to
have that ID. Another order's success never ends it, and
`terminal('reported', $order)` ends it only for the bound order.
`capture_as($uid)` returns the context `capture()` would give after binding
that account, without changing the active scope. The binding is private scope
state: never emitted, in the cookie or in the fatal record. Order-lifecycle rows
keep the current request/trace IDs and are parented by the enclosing request
span (never a synthetic one). Every record has a UTC timestamp with
milliseconds. Severity: `payment_result` `failure` WARN and `error` ERROR,
`outcome:incomplete` WARN and `checkout.order.exception` ERROR on the reserve;
`order.correlation.missing` stays WARN on ordinary capacity.

Operator lookup, registered only under WP-CLI:
`wp nvm-observation ref --account=<id>` or `--order=<id>` prints only the 64-hex
pseudoref of an existing account, or of an order whose internal ID equals the
input (a differing display number only warns, printing neither value). It
refuses malformed or conflicting input, and refuses when no secret exists
(never generating one); its own errors never echo input and it logs nothing.
The account flag is `--account`, not `--user`: WP-CLI reserves `--user` for its
global "run as" parameter, which it resolves (and can echo in its own error)
before any command runs.

Per request limits: 256 normal + 64 warning/error/loss records, 512 KiB total
including 2 KiB for a single emergency fatal record, 2 KiB per line, eight
nested callback scopes, 64 request records, at most four aggregate loss-report
attempts. Fallback attempts count toward the byte budget; native handler
prefixes/overhead are outside this JSON budget. Clean native logger return means handed to API, not persisted.
Temporary warning handlers are restored even with an existing host handler;
warn/throw/false gets one sanitized fallback, never a Woo retry. A partial
native write can duplicate an event_id. Loss counters are process-local and
cannot guarantee reports after termination or prolonged sink failure.

Fatal observation preallocates 32 KiB and emits a prebuilt minimal native JSON
line, without Woo/order access or raw error text/stack/path. The record is
rebuilt whenever the active scope's journey, attempt, actor, order or stage
change, and shutdown patches in only the millisecond occurrence time. PHP may
separately log its own raw fatal. Pre-plugin parse errors, abrupt kill, insufficient OOM
reserve, later shutdown fatal, disk/host failure and native thresholds/retention
remain limits. No custom retention, exporter, audit DB or dashboard is added.
Only authorized operators should access native correlatable logs.

Deploy a compatible storefront before installing this release. Packaging and
PHP fakes do not verify live hook firing, mail delivery or host retention.

## 2.4.0: opt-in native account baskets

`nvm_bridge_cart_persistence_enabled` defaults to `no`. Only `yes` enables
native attachment/persistence; the same-named boolean filter can override it.
With it off, no new Store API cart hooks are registered and authentication
retains the existing echo-only cart-token contract. Password rotation never
runs login attachment.

With it on, sign-in and registration resolve the verified guest session with
WooCommerce's login/session/cart loader, return its account token, and commit
the session and native persistent metadata together. Successful account Store
API cart operations persist the final native basket, including clears and
product removals. Missing sessions recover from the native saved basket;
WooCommerce persistence opt-outs remain authoritative. Failed attachment keeps
authentication and the held token; failed persistence returns 503 without
replaying an add. This adds no pricing, promotion or order rule.

The transport modules were adapted from the read-only Next Gen Peptides
reference at `f2c9a337aaab032139d5b09e6370b297a05f1123`. Only generic cart protocol
and disposable test patterns are reused. See
[deployment and rollback](../../../docs/operations/native-guest-cart.md).

## The storefront path contract

The core has to know where the storefront publishes its cart, account and
checkout routes before it can redirect anyone to them. Those paths are not
hardcoded: `NVM_Headless_Bridge::path_defaults()` lists every one, and a
storefront that differs overrides only the keys it differs on.

    // Somewhere that runs on WordPress, or as an option of the same name.
    add_filter('nvm_bridge_paths', function (array $paths): array {
        $paths['shop']    = '/products';
        $paths['account'] = '/my-account';
        return $paths;
    });

    update_option('nvm_bridge_paths', array('cart' => '/basket'));

Keys are `home`, `shop`, `product`, `cart`, `contact`, the `account*` family
and the `api_*` routes the handoff calls back into. `{slug}`, `{order_id}` and
`{kind}` are filled in at redirect time; a `{order_id}` left in a receipt path
is substituted later by the receipt itself.

WordPress pages map separately, because only some of them are renamed on the
storefront. `nvm_bridge_page_map` (option or filter) maps a WordPress page slug
to a storefront path; anything unlisted keeps its own slug, so a site whose
pages line up one-for-one needs no configuration.

Overrides are validated with the same `safe_path()` that guards the receipt
settings. An absolute URL, a protocol-relative `//host` value or one carrying a
newline is refused and the shipped default is used, so a bad entry cannot turn
an internal redirect into an off-site one.

## 2.3.2: cookie identity, and nothing before the cutover

Built for a site whose session handler keys carts on its own signed cookie
(`tpc_cid`) rather than on the Store API Cart-Token. The Cart-Token path is
unchanged for every other store.

- `handoff-code` accepts `identity: { cid, wcs }`, the shopper's `tpc_cid`
  value and optional `wp_woocommerce_session_*` pair, in place of or alongside
  `cart_token`. At redemption the core sets those two cookies on the browser
  with the attributes the site uses (path `/`, host-only, Secure, HttpOnly,
  SameSite=Lax; thirty days and forty-eight hours), sets the auth cookie for a
  member, and redirects to checkout. It does not touch the WooCommerce session
  on that request. The 120 s single-use code, the origin binding and the
  `Sec-Fetch-Dest: document` gate are as before.
- `nvm-cart-return` reads the returning browser's `tpc_cid` and session
  cookies and carries them in the adopt code; `redeem-code` answers with
  `identity: { cid, wcs }` as exact `name=value` pairs, or `null` on stores
  that key on the token. `cart_token` is `null` when the handler reported no
  session.
- Nothing customer-visible changes while WordPress owns traffic. The
  `wp_robots` and `robots_txt` filters and the attribute reordering on
  `woocommerce_product_read_attribute` are only added once Next.js owns
  traffic; `nvm-auth-return` does nothing when no storefront is configured.
- `http://localhost:3000` joins the origin allowlist only when wp-config.php
  defines `NVM_BRIDGE_DEV_ORIGINS`.
- The `rest_post_dispatch` no-store header is limited to `/nvm/v1/` and the
  Store API cart routes. Product reads are cacheable again.
- Path defaults: `contact` is `/contact-us`, `account_addresses` is
  `/account/addresses`, and `legal_privacy`, `legal_terms`, `legal_shipping`
  (`/privacy-policy`, `/terms-and-conditions`, `/shipping-returns-policy`)
  feed the page map for the WordPress legal pages. `lost_password` and
  `reset_password` name the same routes as `account_lost_password` and
  `account_reset_password`.

Traffic owner still defaults to WordPress and the checkout skin still defaults
to off.

## 2.3.1: paying an order the account already owns

WooCommerce grants `pay_for_order` only to the logged-in owner of an
account-attached order; the order key alone is enough for a guest order and is
not enough for that one. A storefront customer holds a session on the frontend
and no WordPress cookies, so a storefront that creates the order itself and then
sends the browser to `order-pay` meets a WordPress login form for an account the
customer is already signed in to.

`handoff-code` therefore accepts an optional `pay_order_id`. It is bound into
the single-use code by the frontend server rather than read from the redemption
URL, so whoever opens the link cannot swap the order being paid, and it is
refused unless the handoff also carries `auth` — a guest order needs no session
to pay for. Ownership is checked when the code is minted and again at
redemption, against the session that was actually established, so a code that
outlives its order, or an order since paid or reassigned, falls through to the
ordinary target instead. The pay URL comes from `WC_Order` itself, so the order
key is never carried by this plugin.

Storefronts that do not send `pay_order_id` are unaffected: the handoff lands on
the same target it always did.

## 2.3.0: portable across storefronts

- Every frontend path the core could send a browser to moved out of the three
  files that held them and into the contract above. Defaults are unchanged, so
  an existing deployment upgrades without configuring anything.
- The checkout skin's footnote is empty by default. A compliance line belongs
  to the shop that is required to display it, not to every shop sharing this
  core; set `footnote` through the `nvm_checkout_skin_brand` option or filter.
- `PRODUCTION_FRONTEND` no longer names a particular project. It stays empty on
  purpose: `frontend_urls()` filters empty entries out of the origin allowlist,
  so an unconfigured install accepts local development and nothing else.
- `site_plugin_version` in the health response no longer names one project's
  companion plugin class. It reads `nvm_bridge_site_plugin_version`, which is
  null unless a site supplies it, so the response shape is unchanged:

      add_filter('nvm_bridge_site_plugin_version', fn () => My_Commerce::VERSION);

- The maintenance holding page carried a specific shop's colours and webfont.
  Its palette is now neutral, matching the checkout skin's own neutral tokens,
  and a site applies its brand through `nvm_maintenance_tokens` (keys: `page`,
  `ink`, `ink-rgb`, `mark-bg`, `mark-fg`, `rule`, `font`). Markup and copy are
  unchanged.

Customer-facing WordPress pages redirect only when **Next.js owns customer
traffic** is enabled. The option defaults to WordPress ownership, so installing
or upgrading the core never performs a storefront cutover by itself. Enabled
storefront redirects use HTTP 301 because Next.js ownership is a permanent SEO
cutover.

## 2.2.1: consistent account cart recovery

- The account recovery count now describes the token's session. An existing
  empty session never falls back to stale persistent-cart metadata.
- Only a missing account session can restore saved items. WooCommerce validates
  products and calculates the recovered cart. A conditional database insert
  persists it before issuing the token; a concurrent session or changed saved
  source causes a retryable 503 instead of an overwrite.
- Unreadable session data and database failures remain unavailable. No new
  service or endpoint fields are required. Existing frontends remain supported.
- The matching Next.js change adds one confirmation read for a residual
  count/token contradiction. It preserves the basket if the contradiction lasts.

## 2.2.0: cart return continuity

- The existing checkout handoff gains optional `cart_return_version: 2` and
  `cart_return_binding` fields. Next.js supplies an opaque HMAC of its browser
  cart identity, HttpOnly mutation revision and auth credential. The core carries
  this proof through both handoff legs and the single-use adoption code.
- The core records the order created during that checkout. A v2 return can
  report completion only after the matching order's user, receipt key and
  permitted order status are verified. An unrelated old receipt cannot complete
  the current checkout context.
- Next.js compares the returned proof with its current cookies before replacing
  any held basket. A completed return still requires a successful incoming cart
  read confirming zero. Failed reads preserve the basket and mark its display
  for reconciliation.
- Checkout and adoption codes now use the database-backed atomic record store
  already used by auth. Codes minted as transients by the previous core remain
  redeemable during their 120-second lifetime through a unique database claim.
  No new storage service is required.

### Compatibility and rollback

The prior auth release is core **2.1.0**. Core **2.2.0** retains its legacy and
v2 checkout/auth contracts: older frontends omit the new cart-return fields and
continue receiving the existing `cart_token` and `order_completed` response
fields. Rolling Vercel back to that frontend does not require downgrading core.

The updated frontend also accepts checkout URLs from a bridge without the new
fields. On the return, an upgraded browser keeps its token when basket-bound
proof is absent and forces ordinary cart/account reconciliation. It does not
treat an unbound completed-order flag as permission to replace the basket.
Full basket-bound return behavior therefore requires core 2.2.0; the absence
of support must not enable a cached checkout-return shortcut.

Downgrading the WordPress plugin is a separate operation. Core 2.1.0 cannot read
new atomic checkout codes minted by 2.2.0. A handoff already in progress may need
to be restarted during the 120-second code window. WooCommerce retains its
cart/session data. Do not confuse this with the supported frontend rollback.

### Local verification and limits

- `tests/cart-return.test.js` exercises the actual Next.js route handlers with
  mocked bridge responses: matching completion, newer mutation/basket/account,
  failed reads, forged query flags, replay refusal, and legacy bridge fallback.
- `tests/php/cart-return-test.php` executes the shipped PHP helpers inside
  Docker. It covers interleaved atomic consumers, legacy transient claims,
  storage failure, old callers, and created-order/receipt matching.
- These compatibility tests exercise the legacy wire contract. They do not
  claim a full deployment test with the previous plugin binary installed.

The basket proof checks the cookies present when a return request starts. It
rejects a late old return after the browser has received a newer mutation
revision; it is not a distributed compare-and-swap operation. Completely
concurrent requests can still produce out-of-order cookie responses, and
cross-device writes remain WooCommerce's responsibility. Browser coordination
and reconciliation are still required.

Build the supported packages with `npm run build:plugins`. The output manifest
under `dist/wordpress/` records versions and SHA-256 hashes. Build and local
verification do not deploy or modify a live WordPress installation.

### 2.7.4

Passive checkout notices distinguish a missing research-use confirmation from other refusals. No validation or payment behavior changes.

### 2.7.5

Once Next.js owns traffic, robots.txt on the WordPress host no longer answers
`Disallow: /`. Crawlers need to fetch old URLs to see their 301s to the
storefront, and to fetch the `/wp-content/uploads/` images the storefront's
schema and og:image point to. The default body closes `/wp-admin/` only
(`admin-ajax.php` and `/wp-content/uploads/` allowed) and adds
`Sitemap: <configured storefront origin>/sitemap.xml` when that origin passes
`production_origin_ready()`. The `nvm_bridge_robots_txt` filter
(`$body, $earlier_output, $blog_public`) replaces the body per storefront. A
site set to discourage search engines (`blog_public` 0) keeps WordPress's own
answer. The `noindex, nofollow` robots meta on backend pages is unchanged. No
checkout, cart, redirect or order behavior changes.

### 2.7.6

Checkout skin bar redesigned: a back button on the left (checkout: back to the
storefront cart; receipt: continue shopping, both through the cart-return route
when the browser arrived by handoff), the logo centred, and a "Secure checkout"
badge on the right. New tokens `bar-bg`, `bar-ink`, `bar-muted`, `bar-line`
(defaults keep the old dark bar) and brand keys `back_*` / `secure_label`. The
footer is one slim line pinned to the bottom of short pages. The floating
"Back to shop" link is not rendered while the skin's bar is shown. No checkout,
payment or session behaviour changes.
