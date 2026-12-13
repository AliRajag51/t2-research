# Elite Edge Commerce 0.11.4

Adds public `GET /wp-json/ee/v1/product-categories` in both modes. It returns only id, name, slug, parent, count and description from WordPress terms, matching WooCommerce category count semantics without calculating review totals or preparing images. No order/cart hook or setting changes. Install this additive plugin release before the storefront switches its category reader; the previous frontend remains compatible.

## 0.11.3

0.11.3 improves passive logging coverage (31 October 2026). Checkout and pay-page
notices are observed in page scopes without creating submission attempts. Loss
summaries distinguish a known capacity, sink, observer exception or reentrancy
cause; mixed/unspecified causes remain `other`. Limits, hooks and business
behaviour are unchanged. Requires both companion source updates for page notices;
not live until separately reviewed and installed.


0.11.2 fixes the free storage box (30 October 2026). It counted only the
"peptides" product category, which the catalogue split into research
categories removed, so no cart ever reached $400 and the box was refused -
which, with the old WPCode "Free Storage Box" snippet also adding it at
$500, blocked checkout with "Sorry, this product cannot be purchased".
Every product now counts except apparel; the threshold is unchanged ($400
after discounts). Turn the WPCode snippet off: this plugin owns the box.

0.11.1 excludes nasal sprays (category slug or name contains "nasal") from
the free-vial offer, at the owner's request (29 October 2026). Nothing else
changes.

0.11.0 replaces the full-mode pack discount with the owner's "buy more, get
more free" offer (`pack_offer: "v3"`, `docs/pack-offers.md`): 2 paid vials of
one variation earn 1 free, 5 earn 2, 10 earn 3, added as the existing
zero-priced gift line and clamped to stock. There is no percentage discount,
so nothing stacks, and apparel never qualifies. No hook is added or removed,
and catalogue mode (production today) loads none of it.


0.10.0 merges two lines that were built and installed separately: 0.9.0
(per-product FAQs, built from 0.8.2) and 0.8.3 (the failure-evidence
adapter shared with NVM Headless Core 2.6.3). Installing 0.9.0 replaced
0.8.3's observer copy with the older 0.8.2 one; 0.10.0 restores it without
dropping the FAQs. It also stops defining the shared observer while it is
included (observer protocol 2, contract section 13): NVM Headless Core owns it,
and this plugin's byte-identical copy is loaded on `plugins_loaded` only when
no plugin defined the class, so Core 2.7.0's observer is used whenever Core is
active, in either load order. Commerce rows carry this plugin's own `VERSION`.
The checkout notice filter keeps its hook and priority and returns the exact
notice through `EE_Customer_Observation::notice`. No cart, totals, checkout or
order hook changes. Install with Core 2.7.0; with an older Core, that Core's
observer is used for both plugins.

0.9.0 adds per-product FAQs. The product screen gets a "Storefront FAQs" box
(`includes/class-ee-product-faqs.php`, admin only, both modes) that saves up
to twelve plain-text question and answer pairs to `_ee_product_faqs`, and
`extensions.ee.faqs` publishes them (`[]` when none). Saving the product
sends the usual `ee.product` webhook. The storefront prints them under the
product's reviews, screened for compliance, followed by its standard
questions. No cart, totals, checkout or order hook is added. Not live until
the plugin is installed on WordPress.

0.8.3 bundles Core 2.6.3's identical failure-evidence adapter. Classic validation
retains reviewed error codes and captured code callsites; the passive
`woocommerce_add_error` filter records notice callsites and returns the exact
original notice. No message, form value or gateway payload is logged. Woo's
order-exception hook does not supply its Throwable: that limitation is explicit,
not replaced with a guessed cause. Catalogue mode keeps the passive observer and
leaves promotion rules off. Both companion packages need separate installation.

0.8.2 bundles the identical Core 2.6.2 generic adapter for bounded, closed
recovery exception diagnostics. No Commerce business or observer hook changes.
Install both companion packages; building these archives does not deploy them.

0.8.1 fixes passive classic-validation observation: native WooCommerce error
notices can stop checkout even when `WP_Error` has no codes. The existing
observer now records a separate bounded `notice_count` and reports rejected
validation when either count is positive. Missing native notice evidence is
unknown, not accepted. Notice text, fields, checkout rules, order creation,
payment and promotion settings are untouched. Companion Core 2.6.1 carries
the identical generic numeric vocabulary. These source changes are not live
until separately installed.

0.8.0 carries the optional signed browser reference through the existing HPOS
observation metadata and detached native order callbacks. It never binds a
browser to a verified account or changes order ownership. Native rows identify
trusted transfers separately from returned WP cookies. The reference can be
disabled independently and is omitted when all logging is off. Use companion
Core 2.6.0. No pricing, gifts, order state, payment or mode change; both modes
keep their existing passive observer. This source release is not an installed
release until installation is separately verified.

0.7.1 fixes the catalogue-mode logging gap: the existing passive native
checkout/payment/order observer boots in both modes. Discount, gift and Sale
Challenge modules remain full-mode only. No settings or commerce rules change.
Logging off prevents both events and correlation metadata writes. Pack price
decisions and actual gift add/remove/adjust/refusal outcomes now have closed
promotion attributes, without product/cart keys, money or private payloads.
Repeated evaluation is bounded and deduplicated; actual mutations are not.
Use companion Core 2.5.1 so both copies of the generic schema match.


0.7.0 adds passive native observation to the existing 0.6.0 catalogue/full
modes. Deploy a compatible storefront first. Packaging does not install or
activate anything; the 0.7.1 follow-up needs its own installation verification.

The completion update also observes classic AJAX/form and pay submission
entry before Woo's checks. If no later hook or existing terminal covers the
request, shutdown records its unknown exit or native HTTP refusal without
guessing a nonce/session cause. Entry never initializes a user or session,
writes a cookie or changes a business callback. The checked hook retains the
entry IDs. Early callsites were checked against a local offline WooCommerce
11.1.2 source reference; the 0.7.0 rollout verified WooCommerce 11.2.1; these fixtures are offline evidence.

Both modes observe classic validation/create/process, Blocks metadata/process,
gateway result checkpoints, native payment_complete, order status changes,
refund records, thankyou render and native Woo mail results. It also observes
checkout and pay page renders (`template_redirect`, WordPress core, with the
checkout conditionals Core's router uses), classic submissions
(`woocommerce_before_checkout_process`, first; a totals refresh is not an
attempt), creation exceptions (`woocommerce_checkout_order_exception`) and
pay-for-order submissions (`woocommerce_before_pay_action` first and
`woocommerce_after_pay_action` last, only for the signed-in customer's own
order). A tracked attempt ends with `checkout.attempt.ended`: Woo's own error
notice count after a pay attempt, `refused`/`unverified` for a pay POST that
reached no verified pay scope, or a shutdown summary whose reason is the
furthest checkpoint (`process`, `validation`, `exception`, `gateway`). It means
only that no success result was observed for the attempt's own order, never a
decline. That order is bound with no read from the supplied order or native
ID, and only from the attempt's own boundary: WordPress's hook stack is the
one that opened the attempt, with the bound hook in place of the opening one.
Pay-for-order binds at `woocommerce_before_pay_action`. Classic binds
provisionally at `woocommerce_checkout_create_order` (priority `PHP_INT_MIN`,
the pre-save object, before any third-party callback can save, pay or abort it)
and `woocommerce_checkout_order_created`, and finally at
`woocommerce_checkout_order_processed` (also after a
`woocommerce_create_order` short circuit that skips creation); a final binding
is never replaced. Another order's creation, processed hook, exception,
`woocommerce_payment_successful_result`, `woocommerce_payment_complete` or
`woocommerce_after_pay_action`, including work a nested third-party callback
does inside the request, is observed in that order's own scope and never
binds, links, ends or renames the attempt. Every callback is
passive, guarded and adds no validation; the success filter returns its input
unchanged. Catalogue mode loads the passive lifecycle module, but no promotion/cart/totals
rule. Its revalidation/projection operational events still work without Core or Woo.
Promotions, totals, stock, checkout, email rules and analytics are unchanged.
Automatic gift changes are system observations, never customer add intent.

Logs are closed JSON through the native Woo logger (fixed source
`nvm-customer-journey`) or sanitized native PHP error_log fallback. Service is
`commerce`, release from `EE_Commerce::VERSION` (0.10.0 onward). The generic
runtime is deliberately byte-identical to Core's bundled
`includes/observation.php`; from 0.10.0 it is only a fallback used without
Core (observer protocol 2), and either plugin can load first.
`NVM_CUSTOMER_LOGGING` or the `nvm_customer_logging` option accepts
true/1/'1'/'on'/'yes'; all other values disable output. Default is on. No new
settings UI, option write, key creation, exporter, collector, database, queue,
cron task, request, session read or automatic commerce retry is added.

## Durable origin format

Private HPOS CRUD metadata `_nvm_observation_v1` is a string at most 2048 bytes:
`<canonical-unpadded-base64url>.<64-lowercase-hex-signature>`. Canonical JSON,
in exactly this order, is:

```
{v:1,journey_id,checkout_attempt_id?,actor_ref?,trace_id,span_id}
```

Journey/attempt/trace are nonzero lowercase 32 hex, span 16 hex, actor 64 hex.
No other fields or duplicate keys are accepted. MAC is HMAC-SHA256 under the
existing bridge secret over:

```
nvm-observability-v1:order-meta:<positive canonical order id>:<canonical native customer id, or 0>:<encoded>
```

IDs are MAC inputs, never log output. Metadata is bound to the current native
order/customer, so copying it to another order/customer or modifying any field
fails verification. Origin is immutable: neither valid nor invalid existing
metadata is overwritten. The current attempt is a separate row:
`order.attempt.linked{stage:classic|blocks|pay_order,outcome:new|resumed (classic),order_status}`
in the current request's scope (journey and attempt from the WP cookie or
signed context), once per order per request, only for the signed-in
customer's own order and never with another account's carried context. Order
rows in that request share its request and trace IDs and name its span as
parent, so the link joins the origin-attributed gateway/status rows.
Asynchronous callbacks never read a browser cookie for attribution and emit
origin-only rows; no mutable "latest attempt" exists. No metadata expiration is
invented; trust lasts only while the order and signing key remain available.
`order.created`, `checkout.order.processed`, `receipt.rendered`,
`payment.gateway_result` and the link carry the supplied or already loaded
order's closed `order_status`. A missing correlation is reported once per
order per request as WARN on ordinary capacity.

Classic pre-save ID 0 is the evidence of genuine newness, held only in a
bounded request-local WeakMap. Only that same supplied object reaching a
positive ID emits `order.created` and finalizes once with `update_meta_data` +
`save_meta_data`, never `save`, never a reload or recursive save observer. Blocks stages on metadata update
and finalizes on its supplied processed object, avoiding draft success claims.
A positive ID alone, a Blocks draft, or a created callback without classic
pre-save evidence never proves a new classic order. Woo also fires the classic
create/created hooks when resuming a matching pending/failed order. These
resumes emit `checkout.order.processed` with stage `classic`, outcome `resumed`
and the same order_ref, including later requests after dedupe state resets.
Resumes reuse authenticated origin metadata if present and never stage,
backfill or overwrite origin. Missing/invalid origin emits order-ref-only
with a correlation gap; the retry's journey is never invented as its ancestry.
A failed finalization is not retried. This is the explicit bounded metadata
write authorized by integration-contract §13.

Id-only native payment/refund/receipt callbacks reuse supplied/remembered
objects first; otherwise they may make one memoized local `wc_get_order` read
per trusted positive native ID (including memoized failure), at most 64 IDs per
PHP request. This is not an HTTP, session, cart or customer lookup. Missing or
invalid metadata produces order-ref-only observation with an explicit
correlation gap; no invented actor/journey. Later callbacks use the current
native request trace with signed origin trace/span links and a bound actor,
never a newly authenticated origin customer. Nested order scopes restore the
caller even on failure.

## Evidence and limits

Official source reviewed: WooCommerce tag **10.3.0**, files
`includes/class-wc-checkout.php` (validation/create/created/processed/gateway
result), `includes/class-wc-order.php` (payment_complete/status),
`includes/wc-order-functions.php` (refund record),
`includes/emails/class-wc-email.php` (email_sent result,id,email object),
`src/StoreApi/Routes/V1/Checkout.php` (Blocks meta/processed),
`src/StoreApi/Utilities/CheckoutTrait.php` (payment context/result) and
`src/StoreApi/Payments/PaymentContext.php` (magic order accessor),
`includes/class-wc-form-handler.php` (pay-for-order result), and
`templates/checkout/thankyou.php` (rendered order id). The 0.7.0 terminal
hooks are at `class-wc-checkout.php` :1295 (`woocommerce_before_checkout_process`,
after the nonce check), :496 (`woocommerce_checkout_order_exception`) and
`class-wc-form-handler.php` :438 / :500 (`woocommerce_before_pay_action`,
after nonce/key/needs-payment; `woocommerce_after_pay_action`, skipped by a
success redirect and the terms early return). The attempt's order is bound
from `class-wc-checkout.php` :468 (`woocommerce_checkout_create_order`), :485
(`woocommerce_checkout_order_created`) and :1352
(`woocommerce_checkout_order_processed`, after the :384 short circuit) and
`class-wc-form-handler.php` :438; it is matched against the native ID of the
success filter (`class-wc-checkout.php` :1091, `class-wc-form-handler.php`
:484), of `woocommerce_payment_complete` (`class-wc-order.php` :174) and the
object of `woocommerce_after_pay_action` (:500). Processed receives the
instance `wc_get_order` loads after the save (:1336), so newness observed on
the pre-save object also follows the saved ID. A success Woo reports before
the final binding (a resumed order paid from `woocommerce_resume_order`, :410)
is remembered and ends the attempt once its own order is bound with that ID.

Provenance comes from WordPress's own hook stack, `$wp_current_filter`
(checked against cached WordPress 7.1.3 `wp-includes/plugin.php` and
`class-wp-hook.php`): Woo fires the attempt's hooks straight from
`process_checkout()` or `pay_action()`, one level below the request's own
hook, and a hook a third-party callback fires from inside its work is deeper.
WordPress pops that stack without `finally`, so after a callback throws every
later hook reads one level too deep; the exception hook is then recognized by
the order object the attempt bound, and anything else abstains. Linking and
success also require the bound order, so an order a gateway's own
`process_payment()` creates or processes after the final binding changes
nothing. An order created inside the attempt still gets immutable origin
metadata with that request's journey, attempt and trace, and its rows
(including `order.correlation.saved`) are written in its own scope. Limits: a
callback reached outside WordPress's hook functions, or a stack left stale
before `woocommerce_checkout_create_order` (an exception thrown out of a
line-item or `woocommerce_resume_order` callback), gives no provenance: the
attempt's exception is then written in the order's own scope and the summary
reason stays at the last own checkpoint. An attempt that binds nothing, or a
success filter given a non-canonical ID (only from a third-party short
circuit's return), ends nothing, so an incomplete summary can follow a real
success.
Source: https://github.com/woocommerce/woocommerce/tree/10.3.0/plugins/woocommerce
No installed Woo version was inspected. Callsite evidence and offline fakes
do not prove runtime firing, HPOS deployment compatibility or persistence.

A gateway success/redirect is not paid. Status `failed` is not necessarily a
gateway failure. `order.payment_complete` means Woo invoked that native hook;
refund recorded does not prove external settlement. `receipt.rendered` does
not verify ownership or payment; Core alone emits `receipt.verified` at its
existing key/owner/status checks, including pending/on-hold. Mail accepted
means native transport acceptance, never mailbox delivery. Third-party
callbacks that skip these hooks remain gaps.

Per PHP request: 256 normal records + 64 reserved warning/error/loss records,
512 KiB total (including 2 KiB emergency fatal reserve), 2 KiB per record;
at most four aggregate loss-report attempts. Fallback attempts consume the
byte budget too; native handler prefixes/overhead are outside this JSON budget. Maps/dedupe are bounded to 64
entries and callback nesting to eight. Critical events are unsampled within
capacity; capacity/sink exhaustion can still lose evidence. A clean native
logger call means handed to its API, not durable storage. A warned/throwing/
false call gets at most one safe fallback; a partial write can duplicate the
same event_id. No telemetry retry/job is created. Native thresholds and
retention remain host policy, with authorized native-log access only. No new
retention job or user-facing log viewer. Signing-key rotation invalidates old
metadata; pseudorefs are correlatable data, not anonymity.

Fresh offline harnesses: `wordpress-observation.php`, `bridge-observation.php`,
`commerce-observation.php`, `handoff-observation.php`,
`wordpress-bootstrap-observation.php`, `wordpress-fatal-observation.php`,
`wordpress-sink-observation.php`, `wordpress-capacity-observation.php`,
`wordpress-dependency-observation.php`, `revalidation-observation.php`,
`wordpress-continuity-observation.php`, `commerce-terminal-observation.php`,
`commerce-attempt-observation.php`, `wordpress-severity-observation.php`,
`wordpress-cli-observation.php`. Existing
promotion/catalogue/revalidation/reviews regressions remain separate evidence.
Exact validation and archive hashes are in the implementation work record,
not inferred from historic test counts.

### 0.11.5

Passive checkout notices distinguish a missing research-use confirmation from other refusals. No validation or payment behavior changes.

### 0.12.0

Product research details for the storefront's product page (SEO Dev Spec D10,
November 2026). A "Storefront research details" box on the product screen
(`includes/class-ee-product-research.php`, admin only, both modes) saves the
CAS number, sequence, molecular formula, molecular weight, storage and
handling, the current batch number and its test date, and up to six related
blog posts to `_ee_product_research` post meta. `extensions.ee.research`
publishes them (empty strings when unset; related posts as the slugs of
published posts), and `extensions.ee.modified` publishes when the product was
last changed (ISO 8601 UTC) for the storefront's sitemap. Saving the box queues
the usual `ee.product` webhook. No cart, totals, checkout or order hook is
added or changed; catalogue mode is unchanged. Requires a storefront that
reads the optional fields (it ignores them when they are missing).

### 0.12.1

Keeps the free storage box through WooCommerce's session reload. WooCommerce re-checked the saved box before the rest of the cart was rebuilt, saw $0 of spend and removed it with "can no longer be purchased", then the totals added it back. A box this plugin added now passes that reload check (`woocommerce_cart_item_is_purchasable`); the totals check still removes it from a cart under $400. No cart, totals, checkout or order behaviour otherwise changes.

### 0.13.0

The blog's compliance decision moves to WordPress. A "Storefront compliance"
box on the post screen (`includes/class-ee-post-compliance.php`) lists the
wording the storefront's check flags in the saved post (dosing,
administration, outcomes, protocols, drug brands), with a "Compliance
reviewed" tick saved as `_ee_compliance_reviewed` post meta and published on
`wp/v2/posts` (`meta._ee_compliance_reviewed`). The storefront shows a ticked
post even when it is flagged, and hides an unticked flagged post as before. A
"Storefront" column in the Posts list says whether each published post is
shown, shown because reviewed, or hidden. The word lists are generated from
the storefront's (`tools/sync-post-compliance-rules.mts`) and kept equal by
`tests/blog.test.ts`. Saving the post queues the usual `ee.content` webhook.
No cart, totals, checkout or order hook is added or changed; both modes load
it. Requires a storefront that reads the meta (older ones ignore it and keep
hiding flagged posts).

### 0.14.0

Wholesale customers are excluded from both full-mode offers, at the owner's
request (2026-12-04): no free vials (`EE_Pack_Offers`) and no free storage box
(`EE_Storage_Gift`). The excluded roles default to `wholesale_customer`
(WooCommerce Wholesale Prices) and are filterable with
`ee_offer_excluded_roles`. The customer is the signed-in user on WordPress
pages, or the owner of the Store API cart session on the storefront's
Cart-Token requests, which carry no WordPress login; a guest session is never
excluded. `EE_Pack_Offers::excluded_customer()` is checked inside the existing
`eligible()` and `qualifies()`, so a wholesale cart's gift lines are removed on
the next reconcile/totals pass and are never priced at $0. No hook is added or
removed; catalogue mode is unchanged. Tests: `php tests/pack-offers.php`,
`php tests/storage-gift.php`.
