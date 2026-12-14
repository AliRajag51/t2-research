<?php
/** Passive native evidence in both modes; never a second commerce engine. */
defined( 'ABSPATH' ) || exit;
final class EE_Customer_Observation {
    const META = '_nvm_observation_v1';
    /** Rows that carry the supplied or loaded order's closed status; never a new read. */
    const STATUS_EVENTS = array('order.created','checkout.order.processed','receipt.rendered','payment.gateway_result');
    private static $staged;
    private static $classic_new;
    /** Newness by saved ID: processed() receives the instance wc_get_order loads, not the pre-save object. */
    private static $classic_ids = array();
    private static $finalized;
    private static $orders = array();
    private static $seen = array();
    private static $missing = array();
    private static $saving = false;
    /** Woo's pay_action reached woocommerce_before_pay_action, whoever owns the order. */
    private static $pay_reached = false;
    private static $pay_tracked = false;
    public static function boot(): void {
        add_action('nvm_observation_order_available',array(self::class,'remember'),10,1);
        // Hook callsites verified against official WooCommerce 10.3.0; see release README.
        // template_redirect is WordPress core, with the checkout conditionals Core's router already uses.
        add_action('template_redirect',array(self::class,'render'),PHP_INT_MAX,0);
        // Submission entry, before Woo's own checks (local offline WooCommerce 11.1.2 source reference, not the live store):
        // WC_AJAX::checkout on wc_ajax_checkout and admin-ajax, checkout_action on wp_loaded:20, pay_action on wp:20.
        foreach(array('wc_ajax_checkout','wp_ajax_woocommerce_checkout','wp_ajax_nopriv_woocommerce_checkout') as $hook) add_action($hook,array(self::class,'enter_classic'),PHP_INT_MIN,0);
        add_action('wp_loaded',array(self::class,'enter_form'),PHP_INT_MIN,0);
        add_action('wp',array(self::class,'enter_pay'),PHP_INT_MIN,0);
        add_action('woocommerce_before_checkout_process',array(self::class,'submit'),PHP_INT_MIN,0);
        // Registered while this plugin is included, before the observer is resolved: notice() forwards when it can.
        add_filter('woocommerce_add_error',array(self::class,'notice'),PHP_INT_MAX,1);
        add_action('woocommerce_after_checkout_validation',array(self::class,'validation'),PHP_INT_MAX,2);
        // The pre-save order before any third-party callback can save, pay or abort it.
        add_action('woocommerce_checkout_create_order',array(self::class,'stage'),PHP_INT_MIN,2);
        add_action('woocommerce_checkout_order_created',array(self::class,'created'),PHP_INT_MAX,1);
        add_action('woocommerce_checkout_order_exception',array(self::class,'exception'),PHP_INT_MAX,1);
        add_action('woocommerce_checkout_order_processed',array(self::class,'processed'),PHP_INT_MAX,3);
        add_action('woocommerce_store_api_checkout_update_order_meta',array(self::class,'stage_blocks'),PHP_INT_MAX,1);
        add_action('woocommerce_store_api_checkout_order_processed',array(self::class,'blocks'),PHP_INT_MAX,1);
        add_action('woocommerce_rest_checkout_process_payment_with_context',array(self::class,'payment_blocks'),PHP_INT_MAX,2);
        add_action('woocommerce_before_pay_action',array(self::class,'pay_begin'),PHP_INT_MIN,1);
        add_action('woocommerce_after_pay_action',array(self::class,'pay_end'),PHP_INT_MAX,1);
        add_filter('woocommerce_payment_successful_result',array(self::class,'gateway'),PHP_INT_MAX,2);
        add_action('woocommerce_payment_complete',array(self::class,'payment'),PHP_INT_MAX,1);
        add_action('woocommerce_order_status_changed',array(self::class,'status'),PHP_INT_MAX,4);
        add_action('woocommerce_order_refunded',array(self::class,'refund'),PHP_INT_MAX,2);
        add_action('woocommerce_thankyou',array(self::class,'receipt'),PHP_INT_MAX,1);
        add_action('woocommerce_email_sent',array(self::class,'mail'),PHP_INT_MAX,3);
    }
    /** A filter: always returns the exact notice it received (contract section 13, observer ownership). */
    public static function notice( $message ) {
        if(class_exists('NVM_Observation',false) && method_exists('NVM_Observation','checkout_notice')) NVM_Observation::guard(static function()use($message){ NVM_Observation::checkout_notice($message, self::notice_reason()); });
        return $message;
    }
    /** Attribute only an error actually emitted by the shop's existing validator. No arguments retained. */
    private static function notice_reason(): string {
        if (!empty($_POST['ruo_confirmation'])) return 'notices';
        foreach (debug_backtrace(DEBUG_BACKTRACE_IGNORE_ARGS, 32) as $frame) {
            if (empty($frame['class']) && ($frame['function'] ?? '') === 'ruo_checkout_confirmation_validation') return 'confirmation_missing';
        }
        return 'notices';
    }
    /** Native trusted id only. One memoized local primary-key read, including failures. */
    private static function order( $value ) {
        if($value instanceof WC_Order) { self::remember($value); return $value; }
        $id=NVM_Observation::decimal($value);
        if(!$id) return null;
        if(count(self::$orders)>=64 && !array_key_exists($id,self::$orders)){NVM_Observation::dropped();return null;}
        if(!array_key_exists($id,self::$orders)) {
            self::$orders[$id]=null;
            try { if(function_exists('wc_get_order')) { $order=NVM_Observation::guard(static function()use($value){return wc_get_order($value);}); if(is_object($order)&&NVM_Observation::decimal($order->get_id())===$id) self::$orders[$id]=$order; } } catch(Throwable $e) {}
        }
        return self::$orders[$id];
    }
    public static function remember( $order ): void {
        NVM_Observation::guard(static function()use($order){
            if(!$order instanceof WC_Order) return;
            $id=NVM_Observation::decimal($order->get_id());
            if($id&&(array_key_exists($id,self::$orders)||count(self::$orders)<64)) self::$orders[$id]=$order;
        });
    }
    private static function metadata_context( $value ): ?array {
        if(!is_array($value)||array_diff(array_keys($value),array('v','journey_id','checkout_attempt_id','actor_ref','trace_id','span_id','visitor_ref')) || !isset($value['trace_id'],$value['span_id'])) return null;
        return NVM_Observation::sidecar($value);
    }
    public static function metadata( $order ): ?array {
        return NVM_Observation::guard(static function()use($order){
            if(!$order instanceof WC_Order||NVM_Observation::secret()==='') return null;
            $id=NVM_Observation::decimal($order->get_id()); $customer=NVM_Observation::decimal($order->get_customer_id(),true);
            $raw=$order->get_meta(self::META,true);
            if(!$id || null===$customer || !is_string($raw)||strlen($raw)>2048) return null;
            $parts=explode('.',$raw);
            if(count($parts)!==2||!preg_match('/\A[0-9a-f]{64}\z/D',$parts[1])||!preg_match('/\A[A-Za-z0-9_-]+\z/D',$parts[0])) return null;
            if(!hash_equals(NVM_Observation::mac('order-meta',$id.':'.$customer.':'.$parts[0]),$parts[1])) return null;
            $data=base64_decode(strtr($parts[0],'-_','+/'),true);
            if(!is_string($data)) return null;
            $v=self::metadata_context(json_decode($data,true,16,JSON_THROW_ON_ERROR));
            return $v && NVM_Observation::encode($v)===$parts[0] ? $v : null;
        });
    }
    /** Read already-loaded native identity only; never initialize auth/roles for telemetry. */
    private static function initiator(string $fallback = 'background'): string {
        global $current_user;
        return is_object($current_user) && !empty($current_user->allcaps['manage_woocommerce']) ? 'operator' : $fallback;
    }
    /** The supplied order belongs to the signed-in WordPress user (positive IDs only). */
    private static function owner( $order ): bool {
        if(!$order instanceof WC_Order || !function_exists('get_current_user_id')) return false;
        $user=NVM_Observation::decimal(get_current_user_id());
        return null!==$user && NVM_Observation::decimal($order->get_customer_id())===$user;
    }
    private static function order_status( $order ): ?string {
        return is_object($order) && is_callable(array($order,'get_status')) ? (string) $order->get_status() : null;
    }
    private static function native( callable $callback ): void {
        NVM_Observation::guard(static function()use($callback){
            if(!NVM_Observation::enabled()) return;
            if(NVM_Observation::context()) { $callback(); return; }
            NVM_Observation::native_scope($callback);
        });
    }
    /**
     * A submission before Woo checks it: request IDs for its rows and, should it never
     * reach the checked hook, one `checkout.request.ended`. Key presence only, as Woo
     * tests it; no value, nonce, cookie, user, session or order is read.
     */
    private static function enter( string $stage ): void {
        NVM_Observation::guard(static function()use($stage){
            if(!NVM_Observation::enabled() || !NVM_Observation::request_entry('checkout',$stage)) return;
            NVM_Observation::event('checkout.request.received',array('stage'=>$stage,'source'=>'commerce.lifecycle','initiator'=>'customer'),true);
        });
    }
    public static function enter_classic(): void { self::enter('classic'); }
    /** The no-JavaScript Place Order post; Woo's totals-refresh button is not a submission. */
    public static function enter_form(): void { if(isset($_POST['woocommerce_checkout_place_order'])) self::enter('classic'); }
    public static function enter_pay(): void { if(isset($_POST['woocommerce_pay'],$_GET['key'])) self::enter('pay_order'); }
    /** Classic Place Order, after Woo's nonce check. A totals refresh is not an attempt. */
    public static function submit(): void {
        NVM_Observation::guard(static function(){
            if(!NVM_Observation::enabled()) return;
            if(isset($_POST['woocommerce_checkout_update_totals'])) { NVM_Observation::request_reached('checkout'); return; }
            if(!NVM_Observation::request_reached('checkout','classic')) return; // Another scope owns this request.
            NVM_Observation::renew_cookie();
            NVM_Observation::event('checkout.submit.received',array('stage'=>'classic','source'=>'commerce.lifecycle','initiator'=>'customer'),true);
        });
    }
    /** Checkout or pay page render, never the receipt. Reads only the native page conditionals. */
    public static function render(): void {
        NVM_Observation::guard(static function(){
            if(!NVM_Observation::enabled() || !function_exists('is_checkout') || !function_exists('is_order_received_page') || !function_exists('is_wc_endpoint_url') || !is_checkout() || is_order_received_page()) return;
            $pay=(bool) is_wc_endpoint_url('order-pay');
            NVM_Observation::request_scope('checkout',$pay?'pay_page':'checkout_page');
            NVM_Observation::renew_cookie();
            NVM_Observation::event('checkout.rendered',array('stage'=>$pay?'pay_page':'checkout_page','source'=>'commerce.lifecycle','initiator'=>'customer'),true);
            // A pay POST that never reached Woo's pay hook left at its nonce, key or needs-payment exit; nothing is re-run.
            if($pay && isset($_POST['woocommerce_pay']) && !self::$pay_reached) { NVM_Observation::event('checkout.attempt.ended',array('stage'=>'pay_order','outcome'=>'refused','reason'=>'unverified','source'=>'commerce.lifecycle','initiator'=>'customer'),true); NVM_Observation::request_settled(); }
        });
    }
    /** Woo's pay submission after its nonce, key and needs-payment checks. */
    public static function pay_begin( $order ): void {
        NVM_Observation::guard(static function()use($order){
            if(!NVM_Observation::enabled()) return;
            self::$pay_reached=true;
            // pay_action checks no owner: Woo pays another customer's or a guest order here. No attempt; shutdown ends it as `ownership`.
            if(!self::owner($order)) { NVM_Observation::request_untracked('checkout','pay_order','ownership'); return; }
            if(!NVM_Observation::request_reached('checkout','pay_order')) return; // Another scope owns this request.
            self::$pay_tracked=true;
            NVM_Observation::attempt_order($order,true); // Only this order's success ends the pay attempt.
            self::remember($order);
            NVM_Observation::owned_order($order);
            NVM_Observation::renew_cookie();
            NVM_Observation::event('checkout.submit.received',array('stage'=>'pay_order','source'=>'commerce.lifecycle','initiator'=>'customer'),true);
            self::link_current($order,'pay_order');
        });
    }
    /** A tracked pay attempt without success: Woo's own error-notice count, never notice text. */
    public static function pay_end( $order ): void {
        NVM_Observation::guard(static function()use($order){
            // Only the attempt's own order; a nested call for another order ends nothing.
            if(!self::$pay_tracked || true!==NVM_Observation::attempt_matches($order)) return;
            $count=NVM_Observation::guard(static function(){return function_exists('wc_notice_count')?(int) wc_notice_count('error'):0;});
            $count=min(1000,max(0,(int) $count));
            if(!NVM_Observation::terminal('reported',$order)) return;
            NVM_Observation::event('checkout.attempt.ended',array('stage'=>'pay_order','outcome'=>'incomplete','reason'=>$count?'notices':'none','count'=>$count,'source'=>'commerce.lifecycle','initiator'=>'customer'),true);
        });
    }
    public static function stage( $order, $ignored = null ): void {
        self::native(static function()use($order){
            if(!$order instanceof WC_Order) return;
            // Only the attempt's own pre-save order: another order created inside a callback is deeper on the hook stack.
            $own=NVM_Observation::attempt_boundary('woocommerce_checkout_create_order');
            if($own){NVM_Observation::checkpoint('created');NVM_Observation::attempt_order($order,false);}
            if(!self::$classic_new) self::$classic_new=new WeakMap();
            if(!isset(self::$classic_new[$order]) && count(self::$classic_new)>=64){NVM_Observation::dropped();return;}
            // Woo also calls create_order/order_created when resuming a persisted order.
            self::$classic_new[$order]=$order->get_id()===0;
            self::remember($order);
            if(!self::$classic_new[$order]) return;
            // The scope binds the customer only for the attempt's own order: not for one created deeper, nor after the final binding (a gateway's own level).
            self::stage_origin($order,null===$own || ($own && true===NVM_Observation::attempt_matches($order)));
        });
    }
    /** Origin from the current scope. Any order but the attempt's own leaves that scope's actor and bindings unchanged. */
    private static function stage_origin( $order, bool $own = true ): void {
        if(!$order instanceof WC_Order||NVM_Observation::secret()==='') return;
        if(!self::$staged) self::$staged=new WeakMap();
        if(isset(self::$staged[$order])||count(self::$staged)>=64) return;
        global $current_user;
        $user=is_object($current_user) ? NVM_Observation::decimal($current_user->ID??null) : null;
        if($user && $own) NVM_Observation::bind_actor($user);
        $ctx=$user && !$own ? NVM_Observation::capture_as($user) : NVM_Observation::capture();
        if($ctx) { unset($ctx['order_ref']); self::$staged[$order]=self::metadata_context($ctx); }
        self::remember($order);
    }
    public static function stage_blocks( $order ): void {
        self::native(static function()use($order){self::stage_origin($order);});
    }
    private static function finalize( $order ): void {
        if(self::$saving || !self::$staged || !isset(self::$staged[$order]) || !self::$staged[$order]) return;
        if(!self::$finalized) self::$finalized=new WeakMap();
        if(isset(self::$finalized[$order])||count(self::$finalized)>=64) return;
        $id=NVM_Observation::decimal($order->get_id()); $customer=NVM_Observation::decimal($order->get_customer_id(),true);
        if(!$id||null===$customer||NVM_Observation::secret()==='') return;
        self::$finalized[$order]=true; // A failed write is never retried/re-entered.
        $existing=$order->get_meta(self::META,true);
        if($existing!=='' && $existing!==null) return; // Immutable origin, including untrusted planted values.
        $origin=self::$staged[$order]; $encoded=NVM_Observation::encode($origin);
        self::$saving=true;
        try {
            $saved=NVM_Observation::guard(static function()use($order,$encoded,$id,$customer){
                $order->update_meta_data(self::META,$encoded.'.'.NVM_Observation::mac('order-meta',$id.':'.$customer.':'.$encoded));
                return false!==$order->save_meta_data(); // Explicit §13 once-only HPOS write, never save().
            });
            // In the order's own scope, like its other lifecycle rows: never the order of an attempt it was created inside.
            NVM_Observation::order_scope(static function()use($order,$origin,$saved){
                NVM_Observation::import($origin); NVM_Observation::owned_order($order);
                NVM_Observation::event($saved===true?'order.correlation.saved':'order.correlation.missing',array('stage'=>'metadata','reason'=>$saved===true?'none':'unavailable'),true);
            });
        } finally { self::$saving=false; }
    }
    private static function once( string $event, $order ): bool {
        $id=is_object($order)?NVM_Observation::decimal($order->get_id()):null;
        if(!$id) return false;
        $key=$event.':'.$id;
        if(isset(self::$seen[$key])) return false;
        if(count(self::$seen)>=64){NVM_Observation::dropped();return false;}
        self::$seen[$key]=true; return true;
    }
    /** One correlation-gap row per order per request; bounded like the ordinary record budget. */
    private static function missing( $id ): bool {
        $key=NVM_Observation::decimal($id)??'0';
        if(isset(self::$missing[$key])) return false;
        if(count(self::$missing)>=NVM_Observation::MAX_NORMAL){NVM_Observation::dropped();return false;}
        self::$missing[$key]=true; return true;
    }
    /**
     * The current request's attempt (journey/attempt from the WP cookie or signed
     * context) for an order its own signed-in customer is placing or paying. Emitted
     * in the active scope, once per order per request; origin metadata stays immutable.
     */
    private static function link_current( $order, string $stage, ?string $outcome = null ): void {
        if(!self::owner($order)) return;
        $context=NVM_Observation::context();
        // Never join an order to another account's carried browser context.
        if(!$context || (isset($context['actor_ref']) && $context['actor_ref']!==NVM_Observation::ref('actor',$order->get_customer_id()))) return;
        if(!self::once('order.attempt.linked',$order)) return;
        NVM_Observation::owned_order($order);
        $attrs=array('stage'=>$stage,'source'=>'commerce.lifecycle','initiator'=>'customer');
        if(null!==$outcome) $attrs['outcome']=$outcome;
        $status=self::order_status($order); if(null!==$status) $attrs['order_status']=$status;
        NVM_Observation::event('order.attempt.linked',$attrs,true);
    }
    public static function created( $order ): void {
        self::native(static function()use($order){
            if(!$order instanceof WC_Order||!NVM_Observation::decimal($order->get_id())) return;
            // Provisional, as at create_order (the same object); only processed binds finally.
            if(NVM_Observation::attempt_boundary('woocommerce_checkout_order_created')){NVM_Observation::checkpoint('created');NVM_Observation::attempt_order($order,false);}
            self::saved_newness($order);
            if(!self::$classic_new || (self::$classic_new[$order]??null)!==true) return;
            self::remember($order); NVM_Observation::guard(static function()use($order){self::finalize($order);});
            if(self::once('order.created',$order)) self::observe('order.created',$order,array('stage'=>'classic','initiator'=>'customer'),false);
        });
    }
    /** Woo discarded the order after an exception; no lookup and no message. */
    public static function exception( $order ): void {
        self::native(static function()use($order){
            // The attempt's own order (bound, or before any binding from its own boundary); false for a nested or unknown one.
            $own=NVM_Observation::attempt_matches($order)??NVM_Observation::attempt_boundary('woocommerce_checkout_order_exception');
            $row=static function()use($order){
                if($order instanceof WC_Order && NVM_Observation::decimal($order->get_id()) && self::owner($order)) NVM_Observation::owned_order($order);
                NVM_Observation::event('checkout.order.exception',array('stage'=>'classic','outcome'=>'failed','source'=>'commerce.lifecycle','initiator'=>'customer','diagnostic_availability'=>'hook_does_not_supply_exception'),true);
            };
            if(false===$own){NVM_Observation::order_scope($row);return;}
            NVM_Observation::checkpoint('exception');
            $row();
        });
    }
    /** Newness observed at create_order also follows the saved ID, for the instance processed() receives. */
    private static function saved_newness( $order ): void {
        $id=NVM_Observation::decimal($order->get_id());
        if(!$id || !self::$classic_new || !isset(self::$classic_new[$order])) return;
        if(!array_key_exists($id,self::$classic_ids) && count(self::$classic_ids)>=64){NVM_Observation::dropped();return;}
        self::$classic_ids[$id]=self::$classic_new[$order];
    }
    private static function newness( $object ): ?bool {
        if(!$object instanceof WC_Order) return null;
        if(self::$classic_new && isset(self::$classic_new[$object])) return self::$classic_new[$object];
        return self::$classic_ids[NVM_Observation::decimal($object->get_id())??'']??null;
    }
    public static function processed( $id, $ignored = null, $order = null ): void {
        self::native(static function()use($id,$order){
            $own=NVM_Observation::attempt_boundary('woocommerce_checkout_order_processed');
            // Final: the order Woo is about to pay, also when a `woocommerce_create_order` short circuit skipped creation.
            if($own){NVM_Observation::checkpoint('processed');NVM_Observation::attempt_order($order??$id,true);}
            $object=self::order($order??$id);
            // Only an observed ID 0 pre-save object proves a new order; a resumed one says so.
            $new=self::newness($object);
            $attrs=array('stage'=>'classic','initiator'=>'customer');
            if(false===$new) $attrs['outcome']='resumed';
            // A tracked attempt links only its own bound order; another order processed inside it gets its own rows only.
            if($object && (null===$own || ($own && true===NVM_Observation::attempt_matches($object)))) self::link_current($object,'classic',true===$new?'new':(false===$new?'resumed':null));
            self::observe('checkout.order.processed',$object??$id,$attrs,false);
        });
    }
    public static function blocks( $order ): void {
        self::native(static function()use($order){
            if(!is_object($order)) return;
            self::remember($order); NVM_Observation::guard(static function()use($order){self::finalize($order);});
            self::link_current($order,'blocks');
            if(self::once('checkout.order.processed',$order)) self::observe('checkout.order.processed',$order,array('stage'=>'blocks','initiator'=>'customer'),false);
        });
    }
    public static function validation( $ignored, $errors ): void {
        self::native(static function()use($errors){
            $count=is_object($errors)&&is_callable(array($errors,'get_error_codes'))?count($errors->get_error_codes()):0;
            // Woo also refuses checkout for notices added directly by plugins,
            // before it copies these WP_Error codes into its notice queue.
            // Count only: never inspect/clear notices or change validation.
            $notices=function_exists('wc_notice_count')?min(1000,max(0,(int)wc_notice_count('error'))):null;
            $rejected=$count>0 || (null!==$notices && $notices>0);
            if(NVM_Observation::attempt_boundary('woocommerce_after_checkout_validation') && ($rejected || null!==$notices)) NVM_Observation::checkpoint($rejected?'rejected':'validated');
            $fields=array_merge(array('stage'=>'classic','outcome'=>$rejected?'rejected':(null===$notices?'unknown':'accepted'),'count'=>$count,'source'=>'commerce.lifecycle'),method_exists('NVM_Observation','failure_codes')?NVM_Observation::failure_codes($errors):array());
            if(null!==$notices) $fields['notice_count']=$notices;
            NVM_Observation::event('checkout.validation.result',$fields,true);
        });
    }
    /** The order scope always restores its caller, including nested orders. */
    private static function observe( string $event, $value, array $attrs = array(), bool $async = true ): void {
        if(!NVM_Observation::enabled()) return;
        $order=self::order($value); $native_id=is_object($order)?$order->get_id():$value;
        $metadata=$order?self::metadata($order):null;
        if($order && in_array($event,self::STATUS_EVENTS,true) && null!==($status=self::order_status($order))) $attrs['order_status']=$status;
        $run=static function()use($event,$order,$metadata,$attrs,$native_id){
            if($metadata) NVM_Observation::import($metadata);
            if($order) NVM_Observation::owned_order($order);
            elseif(NVM_Observation::ref('order',$native_id)) NVM_Observation::native_order_ref($native_id);
            if(!$metadata && self::missing($native_id)) NVM_Observation::event('order.correlation.missing',array('reason'=>'missing','stage'=>'metadata'),true);
            // This native Blocks hook is after validation, unlike a GET or generic HTTP 2xx.
            if($event==='checkout.order.processed' && ($attrs['stage']??'')==='blocks') NVM_Observation::event('checkout.validation.result',array('stage'=>'blocks','outcome'=>'accepted','source'=>'commerce.lifecycle','initiator'=>'customer'),true);
            NVM_Observation::event($event,array_merge(array('source'=>'commerce.lifecycle','initiator'=>self::initiator()),$attrs),true);
        };
        // Detached native callback has a new trace linked to immutable metadata.
        NVM_Observation::order_scope($run);
    }
    public static function payment( $id ): void { self::native(static function()use($id){NVM_Observation::terminal('success',$id);self::observe('order.payment_complete',$id);}); }
    public static function refund( $id, $ignored = null ): void { self::native(static function()use($id){self::observe('order.refund.recorded',$id);}); }
    public static function status( $id, $from, $to, $order = null ): void {
        self::native(static function()use($id,$from,$to,$order){ self::observe('order.status.changed',$order??$id,array('from_status'=>$from,'to_status'=>$to,'initiator'=>self::initiator())); });
    }
    public static function receipt( $id ): void { self::native(static function()use($id){ self::observe('receipt.rendered',$id,array('stage'=>'receipt','initiator'=>'customer')); }); }
    public static function gateway( $result, $id ) {
        self::native(static function()use($result,$id){
            // Woo runs this filter only for a 'success' result (classic and pay-for-order); only the attempt's own order ends it.
            if(is_array($result) && ($result['result']??null)==='success') NVM_Observation::terminal('success',$id);
            self::observe('payment.gateway_result',$id,array('stage'=>'gateway','payment_result'=>is_array($result)?($result['result']??'other'):'other','initiator'=>'customer'));
        });
        return $result;
    }
    public static function payment_blocks( $context, $result ): void {
        self::native(static function()use($context,$result){
            $order=is_object($context)&&$context->order instanceof WC_Order?$context->order:null;
            $status=is_object($result)?$result->status:'other';
            if($order) self::observe('payment.processing.observed',$order,array('stage'=>'blocks','payment_result'=>$status,'initiator'=>'customer'));
            else NVM_Observation::event('payment.processing.observed',array('stage'=>'blocks','payment_result'=>$status,'reason'=>'missing'),true);
        });
    }
    public static function mail( $accepted, $type, $email ): void {
        self::native(static function()use($accepted,$type,$email){
            $event=$accepted===true?'mail.transport.accepted':'mail.transport.failed';
            $order=is_object($email)&&isset($email->object)&&$email->object instanceof WC_Order?$email->object:null;
            $attrs=array('stage'=>'mail','email_type'=>$type,'outcome'=>$accepted===true?'accepted':'failed');
            if($order) self::observe($event,$order,$attrs);
            else NVM_Observation::scoped('commerce.lifecycle',static function()use($event,$attrs){NVM_Observation::event($event,$attrs,true);},true);
        });
    }
}
