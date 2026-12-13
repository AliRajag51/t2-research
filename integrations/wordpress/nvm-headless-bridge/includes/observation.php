<?php
/** Generic, native-only passive observation. Bundled identically by companions.
 * Protocol 2 (contract section 13, observer ownership): NVM Headless Core defines
 * and boots this class when it is included; a companion's copy is only a late
 * fallback for a site without Core. Whoever defined the class first keeps it. */
defined( 'ABSPATH' ) || exit;
if ( class_exists( 'NVM_Observation', false ) ) return;

final class NVM_Observation {
    const COOKIE = 'nvm_observation_wp';
    const FAILURE_DIAGNOSTICS_VERSION = 1;
    /** 2: Core owns the observer, companions fall back late, release labels are registered. */
    const OBSERVER_PROTOCOL = 2;
    /** Contract section 13 seconds: idle lifetime, lineage cap, actor binding, renewal threshold, future skew. */
    const IDLE = 1800;
    const ABSOLUTE = 43200;
    const ACTOR = 1800;
    const RENEW = 300;
    const SKEW = 60;
    const TTL = self::IDLE;
    const MAX_NORMAL = 256;
    const MAX_CRITICAL = 64;
    const MAX_WARNING = 48;
    const RESERVED_ERROR_BYTES = 16384;
    const MAX_BYTES = 524288;
    const RESERVED_BYTES = 65536;
    const MAX_LINE = 2048;
    // Critical diagnostics have a larger row allowance, within the same request byte budget.
    const MAX_CRITICAL_LINE = 4096;
    /** Placeholder in the prebuilt fatal record; shutdown patches in the occurrence time only. */
    const FATAL_TIME = '"timestamp":"0000-00-00T00:00:00.000Z"';
    private static $booted = false;
    private static $native_booted = false;
    private static $shutdown_enabled = false;
    private static $active = null;
    private static $requests;
    private static $error_origins;
    private static $error_origin_reads = 0;
    private static $depth = 0;
    private static $normal = 0;
    private static $critical = 0;
    private static $bytes = 0;
    private static $lost = 0;
    private static $loss_reason = 'other';
    private static $mirror_lost = 0;
    private static $loss_reports = 0;
    private static $writing = false;
    private static $reserve = '';
    private static $native;
    private static $operational;
    private static $cookie_written = false;
    /** Offline-harness diagnostic of the last WP cookie written; never logged or emitted. */
    private static $last_cookie = null;
    private static $visitor_enabled = null;
    /** Release labels registered by each plugin from its own VERSION constant. */
    private static $services = array();

    /** A plugin's own release label for its rows; only the two known services, only x.y.z. */
    public static function register_service( string $name, string $version ): void {
        if ( ! in_array( $name, array( 'nvm-core', 'commerce' ), true ) || ! preg_match( '/\A[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\z/', $version ) ) return;
        self::$services[ $name ] = $version;
        self::guard( static function () { self::refresh_fatal(); } );
    }
    /** Registered release labels, for read-only attestation. */
    public static function services(): array { return self::$services; }
    private static function service_version( string $name ): string { return self::$services[ $name ] ?? 'unknown'; }
    /** No generating helper, option write or minimum-secret policy different from foundation. */
    public static function secret(): string {
        try { $v = get_option( 'nvm_bridge_secret', '' ); return is_string( $v ) ? $v : ''; }
        catch ( Throwable $e ) { return ''; }
    }
    public static function enabled(): bool {
        try {
            $value = defined( 'NVM_CUSTOMER_LOGGING' ) ? constant( 'NVM_CUSTOMER_LOGGING' ) : get_option( 'nvm_customer_logging', 'on' );
            self::$shutdown_enabled=in_array( $value, array( true, 1, '1', 'on', 'yes' ), true );
            return self::$shutdown_enabled;
        } catch ( Throwable $e ) { self::$shutdown_enabled=false; return false; }
    }
    /** Independent opt-out. Cached before shutdown: no late option read. */
    public static function visitor_enabled(): bool {
        if(null!==self::$visitor_enabled) return self::$visitor_enabled;
        try { $value=defined('NVM_VISITOR_OBSERVABILITY')?constant('NVM_VISITOR_OBSERVABILITY'):get_option('nvm_visitor_observability','on');
            self::$visitor_enabled=in_array($value,array(true,1,'1','on','yes'),true);
        } catch(Throwable $e) { self::$visitor_enabled=false; }
        return self::$visitor_enabled;
    }
    public static function guard( callable $callback ) {
        $warned=false;
        set_error_handler(static function()use(&$warned){$warned=true;return true;});
        try { $result=$callback(); return $warned ? null : $result; }
        catch ( Throwable $e ) { self::loss('exception'); return null; }
        finally { restore_error_handler(); if($warned) self::loss('process'); }
    }
    private static function environment(): string {
        $env=function_exists('wp_get_environment_type')?wp_get_environment_type():'production';
        return array('production'=>'production','staging'=>'preview','development'=>'development','local'=>'development')[$env]??'production';
    }
    public static function dropped(): void { self::loss('other'); }
    private static function loss( string $reason = 'capacity' ): void {
        if ( self::$lost === 0 ) self::$loss_reason = $reason;
        elseif ( self::$loss_reason !== $reason ) self::$loss_reason = 'other';
        self::$lost = min( 1000000, self::$lost + 1 );
    }
    public static function id( $v, int $size = 32 ): bool {
        return is_string( $v ) && strlen( $v ) === $size && preg_match( '/\A[0-9a-f]+\z/D', $v ) && strspn( $v, '0' ) !== $size;
    }
    public static function decimal( $v, bool $zero = false ): ?string {
        if ( is_int( $v ) ) $v = (string) $v;
        return is_string( $v ) && preg_match( $zero ? '/\A(?:0|[1-9][0-9]{0,19})\z/D' : '/\A[1-9][0-9]{0,19}\z/D', $v ) ? $v : null;
    }
    public static function ref( string $kind, $id ): ?string {
        return self::guard( static function () use ( $kind, $id ) {
            $value = self::decimal( $id ); $key = self::secret();
            return $value && $key !== '' && in_array( $kind, array( 'actor', 'order' ), true ) ? self::mac( $kind, $value ) : null;
        } );
    }
    public static function mac( string $domain, string $value ): string {
        return hash_hmac( 'sha256', 'nvm-observability-v1:' . $domain . ':' . $value, self::secret() );
    }
    public static function encode( array $value ): string {
        return rtrim( strtr( base64_encode( json_encode( $value, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR ) ), '+/', '-_' ), '=' );
    }
    private static function decode( $encoded ): ?array {
        if ( ! is_string( $encoded ) || strlen( $encoded ) > 2048 || ! preg_match( '/\A[A-Za-z0-9_-]+\z/D', $encoded ) ) return null;
        $raw = base64_decode( strtr( $encoded, '-_', '+/' ), true );
        if ( ! is_string( $raw ) || rtrim( strtr( base64_encode( $raw ), '+/', '-_' ), '=' ) !== $encoded ) return null;
        $value = json_decode( $raw, true, 16, JSON_THROW_ON_ERROR );
        return is_array( $value ) ? $value : null;
    }
    private static function keys( array $v, array $allowed ): bool { return ! array_diff( array_keys( $v ), $allowed ); }
    private static function seconds( $v ): bool { return is_int( $v ) && $v >= 0 && $v <= 9007199254740991; }
    private static function signature( $actual, string $domain, string $encoded ): bool {
        return self::secret() !== '' && is_string( $actual ) && preg_match( '/\A[0-9a-f]{64}\z/D', $actual ) && hash_equals( self::mac( $domain, $encoded ), $actual );
    }
    public static function verify_header( $encoded, $signature, $traceparent = null, ?int $now = null ): ?array {
        return self::guard( static function () use ( $encoded, $signature, $traceparent, $now ) {
            if ( ! is_string( $encoded ) || strlen($encoded)>2048 || ! self::signature( $signature, 'header', $encoded ) ) return null;
            $v = self::decode( $encoded );
            if ( ! $v || ! self::keys( $v, array( 'v','issued_at','trace_id','span_id','request_id','journey_id','checkout_attempt_id','visitor_ref' ) )
                || ( $v['v'] ?? null ) !== 1 || ! is_int( $v['issued_at'] ?? null ) || $v['issued_at'] < 0 || abs( ( $now ?? time() ) - $v['issued_at'] ) > 300 ) return null;
            $out = array( 'v' => 1, 'issued_at' => $v['issued_at'] );
            foreach ( array( 'trace_id','span_id','request_id','journey_id','checkout_attempt_id' ) as $field ) {
                if ( $field === 'checkout_attempt_id' && ! array_key_exists( $field, $v ) ) continue;
                if ( ! self::id( $v[$field] ?? null, $field === 'span_id' ? 16 : 32 ) ) return null;
                $out[$field] = $v[$field];
            }
            if(array_key_exists('visitor_ref',$v)){if(!self::id($v['visitor_ref'],64))return null;$out['visitor_ref']=$v['visitor_ref'];}
            if ( self::encode( $out ) !== $encoded || ( null !== $traceparent && $traceparent !== '00-' . $out['trace_id'] . '-' . $out['span_id'] . '-01' ) ) return null;
            return $out;
        } );
    }
    /** Exact section 13 key order of the cookie version given, never the caller's order. */
    private static function cookie_shape( array $v, bool $wp ): array {
        $out = array( 'v' => $v['v'] ?? null, 'issued_at' => $v['issued_at'] ?? null );
        if ( 2 === $out['v'] ) $out['started_at'] = $v['started_at'] ?? null;
        $out['journey_id'] = $v['journey_id'] ?? null;
        if ( $wp && array_key_exists( 'checkout_attempt_id', $v ) ) $out['checkout_attempt_id'] = $v['checkout_attempt_id'];
        if ( array_key_exists( 'actor_ref', $v ) || array_key_exists( 'actor_verified_at', $v ) ) { $out['actor_ref'] = $v['actor_ref'] ?? null; $out['actor_verified_at'] = $v['actor_verified_at'] ?? null; }
        if($wp && array_key_exists('visitor_ref',$v)) $out['visitor_ref']=$v['visitor_ref'];
        return $out;
    }
    private static function signed_cookie( array $v, bool $wp = true ): string {
        $encoded = self::encode( self::cookie_shape( $v, $wp ) );
        return $encoded . '.' . self::mac( $wp ? 'wp-cookie' : 'cookie', $encoded );
    }
    /**
     * Version 1 or 2 (section 13 golden vectors), normalized to version 2.
     * Signature, canonical bytes, lifetimes and shape failures reject the whole
     * cookie; an actor 1800 s past its verification is dropped and the journey kept.
     */
    public static function verify_cookie_details( $raw, ?int $now = null, bool $wp = false ): ?array {
        return self::guard( static function () use ( $raw, $now, $wp ) {
            if ( ! is_string( $raw ) || strlen( $raw ) > 2048 ) return null;
            $parts = explode( '.', $raw );
            if ( count( $parts ) !== 2 || ! self::signature( $parts[1], $wp ? 'wp-cookie' : 'cookie', $parts[0] ) ) return null;
            $v = self::decode( $parts[0] ); $now = $now ?? time(); $version = $v['v'] ?? null;
            if ( ! $v || ( 1 !== $version && 2 !== $version ) ) return null;
            $allowed = array( 'v','issued_at','journey_id','actor_ref','actor_verified_at' );
            if ( 2 === $version ) $allowed[] = 'started_at';
            if ( $wp ) { $allowed[] = 'checkout_attempt_id'; $allowed[] = 'visitor_ref'; }
            $issued = $v['issued_at'] ?? null; $started = 2 === $version ? ( $v['started_at'] ?? null ) : $issued;
            if ( ! self::keys( $v, $allowed ) || ! self::seconds( $issued ) || ! self::seconds( $started ) || $started > $issued || $issued > $now + self::SKEW
                || $now - $issued >= self::IDLE || $now - $started >= self::ABSOLUTE || ! self::id( $v['journey_id'] ?? null ) ) return null;
            if ( $wp && array_key_exists( 'checkout_attempt_id', $v ) && ! self::id( $v['checkout_attempt_id'] ) ) return null;
            if($wp && array_key_exists('visitor_ref',$v) && !self::id($v['visitor_ref'],64)) return null;
            $actor = array_key_exists( 'actor_ref', $v ) || array_key_exists( 'actor_verified_at', $v );
            if ( $actor && ( ! self::id( $v['actor_ref'] ?? null, 64 ) || ! self::seconds( $v['actor_verified_at'] ?? null ) || $v['actor_verified_at'] > $issued ) ) return null;
            // Canonical bytes of the version presented: reordered, duplicated or re-serialized payloads are refused.
            if ( self::encode( self::cookie_shape( $v, $wp ) ) !== $parts[0] ) return null;
            $cookie = array( 'v' => 2, 'issued_at' => $issued, 'started_at' => $started, 'journey_id' => $v['journey_id'] );
            if ( $wp && array_key_exists( 'checkout_attempt_id', $v ) ) $cookie['checkout_attempt_id'] = $v['checkout_attempt_id'];
            $dropped = $actor && $now - $v['actor_verified_at'] >= self::ACTOR;
            if ( $actor && ! $dropped ) { $cookie['actor_ref'] = $v['actor_ref']; $cookie['actor_verified_at'] = $v['actor_verified_at']; }
            if($wp && array_key_exists('visitor_ref',$v)) $cookie['visitor_ref']=$v['visitor_ref'];
            return array( 'cookie' => $cookie, 'legacy' => 1 === $version, 'actor_dropped' => $dropped );
        } );
    }
    /** Compatibility wrapper: the normalized version 2 cookie, or null. */
    public static function verify_cookie( $raw, ?int $now = null, bool $wp = false ): ?array {
        $read = self::verify_cookie_details( $raw, $now, $wp );
        return $read['cookie'] ?? null;
    }
    public static function sidecar( $value ): ?array {
        return self::guard( static function () use ( $value ) {
            if ( ! is_array( $value ) || ! self::keys( $value, array( 'v','journey_id','checkout_attempt_id','actor_ref','order_ref','trace_id','span_id','visitor_ref' ) ) || ( $value['v'] ?? null ) !== 1 || ! self::id( $value['journey_id'] ?? null ) ) return null;
            $out = array( 'v' => 1, 'journey_id' => $value['journey_id'] );
            foreach ( array( 'checkout_attempt_id','actor_ref','order_ref','trace_id','span_id','visitor_ref' ) as $key ) {
                if ( ! array_key_exists( $key, $value ) ) continue;
                if ( ! self::id( $value[$key], in_array( $key, array('actor_ref','order_ref','visitor_ref'), true ) ? 64 : ( $key === 'span_id' ? 16 : 32 ) ) ) return null;
                $out[$key] = $value[$key];
            }
            if ( isset( $out['trace_id'] ) !== isset( $out['span_id'] ) ) return null;
            return $out;
        } );
    }
    public static function capture(): ?array {
        return self::guard( static function () {
            if ( ! self::enabled() || ! self::$active || ! empty( self::$active['public'] ) ) return null;
            return self::sidecar( array_intersect_key( array_merge( array( 'v' => 1 ), self::$active['context'] ), array_flip( array('v','journey_id','checkout_attempt_id','actor_ref','order_ref','trace_id','span_id','visitor_ref') ) ) );
        } );
    }
    /** What capture() returns after bind_actor($uid), leaving the active scope unchanged. */
    public static function capture_as( $uid ): ?array {
        $saved=self::$active;
        try { self::bind_actor( $uid ); return self::capture(); }
        finally { self::$active=$saved; }
    }
    public static function context(): array { return self::$active['context'] ?? array(); }
    private static function fresh(): array {
        return array( 'request_id' => bin2hex( random_bytes(16) ), 'operation_id' => bin2hex( random_bytes(16) ), 'trace_id' => bin2hex( random_bytes(16) ), 'span_id' => bin2hex( random_bytes(8) ) );
    }
    private static function state( string $operation, bool $public = false, $request = null, ?array $base = null ): array {
        $context = self::fresh(); $read = null;
        if($base) foreach(array('request_id','trace_id') as $key) $context[$key]=$base[$key];
        if ( ! $public ) {
            $context['journey_id'] = bin2hex( random_bytes(16) );
            $read = self::verify_cookie_details( $_COOKIE[self::COOKIE] ?? null, null, true );
            if ( $read ) {
                foreach ( array('journey_id','checkout_attempt_id','actor_ref','actor_verified_at','visitor_ref') as $k ) if ( isset( $read['cookie'][$k] ) ) $context[$k] = $read['cookie'][$k];
                if(isset($context['visitor_ref'])) $context['visitor_state']='presented';
                if ( isset( $context['actor_ref'] ) ) $context['actor_state'] = 'bound';
            }
            if ( $request ) {
                $tp = $request->get_header( 'traceparent' );
                $wire = self::verify_header( $request->get_header('x-nvm-observation'), $request->get_header('x-nvm-observation-signature'), $tp );
                if ( $wire ) {
                    // Signed parent wins over cookie; cookie identity cannot cross journeys.
                    foreach ( array('actor_ref','actor_state','actor_verified_at','checkout_attempt_id','order_ref') as $k ) unset( $context[$k] );
                    $context['trace_id'] = $wire['trace_id']; $context['parent_span_id'] = $wire['span_id'];
                    $context['journey_id'] = $wire['journey_id'];
                    unset($context['visitor_ref'],$context['visitor_state']);
                    if(self::visitor_enabled() && isset($wire['visitor_ref'])) { $context['visitor_ref']=$wire['visitor_ref']; $context['visitor_state']='transferred'; }
                    if ( isset($wire['checkout_attempt_id']) ) $context['checkout_attempt_id'] = $wire['checkout_attempt_id'];
                    $read = null;
                }
            }
        }
        if(!self::visitor_enabled()) unset($context['visitor_ref'],$context['visitor_state']);
        if(in_array($operation,array('auth.signin','auth.register','auth.reset.request','auth.password.reset','order.track.result'),true)) {
            // An attempt belongs to the actor it was carried with, including one just dropped for age.
            if(isset($context['actor_ref']) || !empty($read['actor_dropped'])) foreach(array('checkout_attempt_id','linked_trace_id','linked_span_id') as $k) unset($context[$k]);
            foreach(array('actor_ref','actor_verified_at','actor_state','order_ref') as $k) unset($context[$k]);
        }
        // The presented cookie's own facts, kept only to decide renewal; event() never copies them.
        $state = array( 'context' => $context, 'operation' => $operation, 'public' => $public, 'start' => microtime(true), 'complete' => false, 'native_identity'=>!$request || strpos($request->get_route(),'/wc/store/v1/')===0,
            'from_cookie'=>null!==$read, 'cookie_issued_at'=>$read['cookie']['issued_at']??null, 'journey_started_at'=>$read['cookie']['started_at']??null, 'cookie_journey'=>$read['cookie']['journey_id']??null, 'cookie_legacy'=>!empty($read['legacy']), 'actor_dropped'=>!empty($read['actor_dropped']) );
        $state['fatal'] = self::fatal( $state );
        return $state;
    }
    /** Minimal record of a scope, built in advance so the fatal path runs no builder, option or filter. */
    private static function fatal( array $state ): string {
        $context=$state['context'];
        $fatal=array('v'=>1,'timestamp'=>'0000-00-00T00:00:00.000Z','severity_number'=>17,'severity_text'=>'ERROR','service_name'=>'nvm-core','service_version'=>self::service_version('nvm-core'),'deployment_environment'=>self::environment(),'event_name'=>'runtime.fatal');
        foreach(array('request_id','operation_id','trace_id','span_id','parent_span_id','journey_id','checkout_attempt_id','actor_ref','order_ref','visitor_ref') as $k) if(isset($context[$k])&&self::id($context[$k],strpos($k,'span_id')!==false?16:(in_array($k,array('actor_ref','order_ref','visitor_ref'),true)?64:32))) $fatal[$k]=$context[$k];
        if(isset($fatal['visitor_ref']) && in_array($context['visitor_state']??null,array('issued','presented','transferred'),true)) $fatal['visitor_state']=$context['visitor_state'];
        $fatal['attributes']=array('fatal_location'=>array('source'=>'other','line'=>0),'source'=>'runtime.shutdown','error_type'=>'fatal','operation'=>self::operation($state['operation']),'stage'=>self::attributes(array('stage'=>$state['stage']??'other'))['stage']);
        return json_encode($fatal,JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);
    }
    /** Keeps the active scope's fatal record in step with its journey, attempt, actor, order and stage. */
    private static function refresh_fatal(): void {
        if ( self::$active ) self::$active['fatal'] = self::fatal( self::$active );
    }
    public static function import( $value ): void {
        self::guard( static function () use ( $value ) {
            $v = self::sidecar( $value );
            if ( ! $v || ! self::$active || self::$active['public'] ) return;
            foreach ( array('actor_ref','actor_state','actor_verified_at','checkout_attempt_id','order_ref') as $k ) unset( self::$active['context'][$k] );
            unset(self::$active['context']['visitor_ref'],self::$active['context']['visitor_state']);
            foreach ( array('journey_id','checkout_attempt_id','actor_ref','order_ref','visitor_ref') as $k ) if ( isset($v[$k]) ) self::$active['context'][$k] = $v[$k];
            if(!self::visitor_enabled()) unset(self::$active['context']['visitor_ref']);
            if(isset(self::$active['context']['visitor_ref'])) self::$active['context']['visitor_state']='transferred';
            if ( isset($v['actor_ref']) ) self::$active['context']['actor_state'] = 'bound';
            if ( isset($v['trace_id']) ) { self::$active['context']['linked_trace_id'] = $v['trace_id']; self::$active['context']['linked_span_id'] = $v['span_id']; }
            self::refresh_fatal();
        } );
    }
    public static function bind_actor( $uid ): void {
        self::guard( static function () use ( $uid ) {
            if ( ! self::$active || self::$active['public'] ) return;
            $ref = self::ref( 'actor', $uid ); $ctx =& self::$active['context'];
            if ( (isset($ctx['actor_ref']) && $ctx['actor_ref'] !== $ref) || ! $ref || (!isset($ctx['actor_ref']) && isset($ctx['order_ref'])) ) foreach ( array('actor_ref','actor_state','actor_verified_at','order_ref','checkout_attempt_id','linked_trace_id','linked_span_id') as $k ) unset($ctx[$k]);
            if ( $ref ) { $ctx['actor_ref'] = $ref; $ctx['actor_state'] = 'verified'; $ctx['actor_verified_at'] = time(); }
            unset($ctx);
            self::refresh_fatal();
        } );
    }
    public static function browser_user(): void {
        self::guard(static function(){
            if(self::$active && !empty(self::$active['native_identity']) && in_array(self::$active['operation'],array('checkout','cart','checkout.handoff','checkout.return','auth.return','affiliate.portal'),true)) self::bind_actor(get_current_user_id());
        });
    }
    public static function native_login( $ignored, $user ): void {
        self::guard(static function()use($user){
            if(!self::enabled() || (self::$active && self::$active['public']) || !is_object($user) || !self::decimal($user->ID??null)) return;
            self::scoped('auth.signin',static function()use($user){self::bind_actor($user->ID??0);self::cookie();self::event('auth.signin.succeeded',array('source'=>'bridge.auth'));});
        });
    }
    public static function native_logout( $uid = 0 ): void {
        self::guard(static function()use($uid){
            if(!self::enabled() || (self::$active && self::$active['public'])) return;
            self::scoped('auth.logout',static function()use($uid){
                if(self::decimal($uid)){self::bind_actor($uid);self::event('auth.logout.revoked',array('source'=>'bridge.auth'));}
                self::bind_actor(0);self::cookie();self::event('auth.logout.processed',array('source'=>'bridge.auth'));
            });
            if(self::$active && !empty(self::$active['native_identity'])) self::bind_actor(0);
        });
    }
    public static function session_issued(): void {
        self::guard(static function(){if(self::$active) self::$active['session_issued']=true;});
    }
    public static function owned_order( $order ): void {
        self::guard( static function () use ($order) { if ( self::$active && !self::$active['public'] && is_object($order) && method_exists($order,'get_id') ) { $v=self::ref('order',$order->get_id()); if($v) { self::$active['context']['order_ref']=$v; self::refresh_fatal(); } } } );
    }
    public static function remember_order( $order ): void {
        self::guard(static function()use($order){if(function_exists('do_action')) do_action('nvm_observation_order_available',$order);});
    }
    public static function native_scope( callable $callback ) {
        $old=self::$active;
        if(!self::$native) { self::$native=self::state('commerce.lifecycle',false,null,self::$operational['context']??null); self::$native['synthetic']=true; }
        self::$active=self::$native;
        try{return $callback();}finally{self::$active=$old;}
    }
    /** Order rows keep the current request/trace IDs and are parented by the enclosing request span. */
    public static function order_scope( callable $callback, string $operation = 'commerce.lifecycle' ) {
        $old=self::$active;
        self::$active=self::state(self::operation($operation),true,null,$old['context']??null); self::$active['public']=false;
        // A synthetic native/operational context has no span of its own to join, so it parents nothing.
        if($old && empty($old['synthetic']) && self::id($old['context']['span_id']??null,16)) { self::$active['context']['parent_span_id']=$old['context']['span_id']; self::refresh_fatal(); }
        try{return $callback();}finally{self::$active=$old;}
    }
    public static function public_operation( string $operation, callable $callback ) {
        $old=self::$active;
        if(!self::$operational) { self::$operational=self::state('other',true); self::$operational['synthetic']=true; }
        $base=$old['context']??self::$native['context']??self::$operational['context'];
        self::$active=self::state(self::operation($operation),true,null,$base);
        try{return $callback();}finally{self::$active=$old;}
    }
    public static function operational( string $operation, string $event, array $fields = array() ): void {
        self::guard(static function()use($operation,$event,$fields){self::public_operation($operation,static function()use($event,$fields){self::event($event,$fields);});});
    }
    public static function native_order_ref( $id ): void {
        self::guard(static function()use($id){$ref=self::ref('order',$id);if($ref&&self::$active&&!self::$active['public']){self::$active['context']['order_ref']=$ref;self::refresh_fatal();}});
    }
    /** Writes version 2. A handoff starts a fresh lineage; binds and clears keep the presented one. */
    public static function cookie( bool $fresh = false ): void {
        self::guard( static function () use ( $fresh ) {
            if ( !self::enabled() || !self::$active || self::$active['public'] || self::secret()==='' || headers_sent() ) return;
            $now=time();
            self::write_cookie( $fresh ? $now : (int) ( self::$active['journey_started_at'] ?? $now ), $now );
        } );
    }
    /**
     * Re-issues (issued time only) a valid presented WP cookie that is due: version 1,
     * a just-dropped actor, or at least 300 s old. Never mints, never extends an actor
     * or the lineage, never touches a Woo session or transient; once per request.
     */
    public static function renew_cookie(): void {
        self::guard( static function () {
            $state=self::$active;
            if ( !$state || !empty($state['public']) || empty($state['from_cookie']) || self::$cookie_written || !self::enabled() || self::secret()==='' || headers_sent() ) return;
            $now=time();
            if ( empty($state['cookie_legacy']) && empty($state['actor_dropped']) && $now-(int)$state['cookie_issued_at']<self::RENEW ) return;
            if ( ($state['context']['journey_id']??null)!==$state['cookie_journey'] ) return;
            self::write_cookie( (int) $state['journey_started_at'], $now );
        } );
    }
    private static function write_cookie( int $started, int $now ): void {
        $ctx=self::$active['context']; if(!self::id($ctx['journey_id']??null)) return;
        // Never later than this issue time, so skewed input still writes a valid cookie.
        $v=array('v'=>2,'issued_at'=>$now,'started_at'=>max(0,min($started,$now)),'journey_id'=>$ctx['journey_id']);
        if(self::id($ctx['checkout_attempt_id']??null)) $v['checkout_attempt_id']=$ctx['checkout_attempt_id'];
        // An actor leaves 1800 s after its own verification; carrying or renewal never extends it.
        $verified=$ctx['actor_verified_at']??null;
        if(self::id($ctx['actor_ref']??null,64) && self::seconds($verified) && $now-$verified<self::ACTOR) { $v['actor_ref']=$ctx['actor_ref']; $v['actor_verified_at']=min($verified,$now); }
        if(self::visitor_enabled() && self::id($ctx['visitor_ref']??null,64)) $v['visitor_ref']=$ctx['visitor_ref'];
        $value=self::signed_cookie($v,true);
        if(!setcookie(self::COOKIE,$value,array('expires'=>$now+self::IDLE,'path'=>'/','httponly'=>true,'secure'=>function_exists('is_ssl')&&is_ssl(),'samesite'=>'Lax'))) return;
        self::$cookie_written=true; self::$last_cookie=$value;
    }
    /** Dedicated dynamic native navigation scope; never used on permanent public redirects. */
    public static function navigation( string $operation ): void {
        self::guard( static function () use($operation) { if(self::enabled()) self::$active=self::state(self::operation($operation)); } );
    }
    /**
     * A request-long scope from the WP cookie for a native page or form request that
     * no other scope owns. `classic` or `pay_order` tracks an attempt's terminal;
     * page stages label notices without creating a submission attempt.
     */
    public static function request_scope( string $operation, ?string $terminal = null ): bool {
        return true===self::guard( static function () use ( $operation, $terminal ) {
            if ( !self::enabled() || self::$active ) return false;
            $state=self::state(self::operation($operation));
            // A carried actor that is not the signed-in WordPress user is a switch: its bindings go.
            if ( isset($state['context']['actor_ref']) && function_exists('get_current_user_id') && $state['context']['actor_ref']!==self::ref('actor',get_current_user_id()) ) $state['context']=self::unbind($state['context']);
            if ( in_array( $terminal, array( 'classic', 'pay_order' ), true ) ) {
                $state['terminal']=$terminal; $state['stage']=$terminal; $state['checkpoint']='received'; $state['paid']=array();
                // The stack beneath the opening hook: where the attempt's own hooks fire (attempt_boundary()).
                $stack=self::hook_stack(); $state['hooks']=$stack ? array_slice( $stack, 0, -1 ) : null;
            }
            if ( in_array( $terminal, array( 'checkout_page', 'pay_page' ), true ) ) $state['stage']=$terminal;
            $state['fatal']=self::fatal($state);
            self::$active=$state;
            return true;
        } );
    }
    /** A context without its carried actor and everything bound to that actor. */
    private static function unbind( array $context ): array {
        foreach ( array('actor_ref','actor_state','actor_verified_at','order_ref','checkout_attempt_id','linked_trace_id','linked_span_id') as $k ) unset($context[$k]);
        return $context;
    }
    /**
     * Passive entry of a native submission (`classic` or `pay_order`) before the hook
     * where Woo has checked it. Opens a request-long scope that is not an attempt; the
     * checked hook upgrades it (request_reached()) or another row accounts for it
     * (request_settled()), else shutdown writes one `checkout.request.ended`. Reads no
     * user, session or order: a carried actor stays only when WordPress has already
     * loaded that same user, otherwise its bindings go. Writes no cookie.
     */
    public static function request_entry( string $operation, string $stage ): bool {
        return true===self::guard( static function () use ( $operation, $stage ) {
            if ( !self::enabled() || self::$active || !in_array( $stage, array( 'classic', 'pay_order' ), true ) ) return false;
            $state=self::state(self::operation($operation));
            $user=$GLOBALS['current_user']??null;
            $loaded=is_object($user) ? self::decimal($user->ID??null) : null;
            if ( isset($state['context']['actor_ref']) && ( null===$loaded || $state['context']['actor_ref']!==self::ref('actor',$loaded) ) ) $state['context']=self::unbind($state['context']);
            $state['entry']=$stage; $state['stage']=$stage;
            $state['fatal']=self::fatal($state);
            self::$active=$state;
            return true;
        } );
    }
    /**
     * Woo's checked hook was reached. A pending entry scope becomes what request_scope()
     * opens here (switch rule against the user Woo's own flow resolved, hook stack beneath
     * this hook), keeping the entry's request, operation, trace, span and journey IDs so
     * its rows join. Without a pending entry this is request_scope().
     */
    public static function request_reached( string $operation, ?string $terminal = null ): bool {
        return true===self::guard( static function () use ( $operation, $terminal ) {
            $entry=self::$active;
            if ( !isset($entry['entry']) || !empty($entry['reached']) || !empty($entry['settled']) ) return self::request_scope( $operation, $terminal );
            self::$active=null;
            if ( !self::request_scope( $operation, $terminal ) ) { self::$active=$entry; return false; }
            foreach ( array('request_id','operation_id','trace_id','span_id','journey_id') as $k ) self::$active['context'][$k]=$entry['context'][$k];
            self::$active['start']=$entry['start']; self::$active['entry']=$entry['entry']; self::$active['reached']=true;
            if ( empty(self::$active['terminal']) ) self::$active['stage']=$entry['stage'];
            self::refresh_fatal();
            return true;
        } );
    }
    /** Another row now accounts for the pending entry: a refusal the page reported. */
    public static function request_settled(): void {
        self::guard( static function () { if ( isset(self::$active['entry']) ) self::$active['settled']=true; } );
    }
    /**
     * Woo's checked hook ran but no attempt is opened there; `ownership`: the order is not
     * the signed-in user's (Woo's pay_action checks no owner). Shutdown then ends the
     * request with that closed reason instead of `unknown`. A request with no scope yet
     * gets an entry scope first, without an entry row.
     */
    public static function request_untracked( string $operation, string $stage, string $reason ): void {
        self::guard( static function () use ( $operation, $stage, $reason ) {
            if ( 'ownership'!==$reason ) return;
            if ( !self::$active ) self::request_entry( $operation, $stage );
            if ( isset(self::$active['entry']) && empty(self::$active['reached']) && empty(self::$active['settled']) ) self::$active['untracked']=$reason;
        } );
    }
    /** Furthest point a tracked attempt reached: received < validated|rejected < created < exception < processed. */
    public static function checkpoint( string $name ): void {
        self::guard( static function () use ( $name ) {
            $rank=array('received'=>0,'validated'=>1,'rejected'=>1,'created'=>2,'exception'=>3,'processed'=>4);
            if ( isset($rank[$name]) && !empty(self::$active['terminal']) && $rank[$name]>=$rank[self::$active['checkpoint']??'received'] ) self::$active['checkpoint']=$name;
        } );
    }
    /** Canonical positive decimal ID of a supplied order object (`get_id()`) or native ID; never a read. */
    private static function native_id( $value ): ?string {
        if ( is_object( $value ) ) $value = method_exists( $value, 'get_id' ) ? $value->get_id() : null;
        return self::decimal( $value );
    }
    /** WordPress's hook stack (`$wp_current_filter`): hook names only, never arguments; null when unreadable. */
    private static function hook_stack(): ?array {
        $stack=$GLOBALS['wp_current_filter']??null;
        if ( !is_array( $stack ) ) return null;
        foreach ( $stack as $name ) if ( !is_string( $name ) ) return null;
        return array_values( $stack );
    }
    /**
     * Whether a callback runs at the tracked attempt's own boundary: the hook stack is
     * exactly the one that opened the scope, with `$hook` in place of the opening hook.
     * False for a hook fired from inside another callback, for a name an exception left
     * on the stack (WordPress pops without `finally`) and for a stack it cannot read;
     * null with no tracked attempt.
     */
    public static function attempt_boundary( string $hook ): ?bool {
        $own=self::guard( static function () use ( $hook ) {
            if ( empty(self::$active['terminal']) ) return 'untracked';
            $stack=self::hook_stack();
            return null!==$stack && isset(self::$active['hooks']) && $stack===array_merge( self::$active['hooks'], array( $hook ) );
        } );
        return 'untracked'===$own ? null : true===$own;
    }
    /** The bound order's canonical positive ID now: a pre-save object has none until Woo saves it. */
    private static function attempt_id(): ?string {
        return isset(self::$active['attempt_order']) ? self::native_id( self::$active['attempt_order'] ) : null;
    }
    /**
     * Binds the active tracked attempt to the order Woo is placing or paying: a supplied
     * order object, kept by identity so a pre-save object counts by the ID Woo's save
     * gives it, or a canonical native ID; never a read. A provisional binding gives way
     * to any later one; a final binding is never replaced. A success already reported
     * in this attempt for the bound order ends it. Private scope state: never emitted,
     * never in the cookie or the fatal record.
     */
    public static function attempt_order( $order, bool $final ): void {
        self::guard( static function () use ( $order, $final ) {
            if ( empty(self::$active['terminal']) || !empty(self::$active['ended']) || !empty(self::$active['attempt_order_final']) ) return;
            if ( is_object( $order ) ? !method_exists( $order, 'get_id' ) : null===self::decimal( $order ) ) return;
            self::$active['attempt_order']=$order; self::$active['attempt_order_final']=$final;
            $id=self::attempt_id();
            if ( null!==$id && in_array( $id, self::$active['paid']??array(), true ) ) self::$active['ended']='success';
        } );
    }
    /** Whether `$order` is the tracked attempt's bound order (the same object or canonical ID); null when nothing is bound. */
    public static function attempt_matches( $order ): ?bool {
        $match=self::guard( static function () use ( $order ) {
            if ( empty(self::$active['terminal']) || !isset(self::$active['attempt_order']) ) return 'unbound';
            if ( is_object( $order ) && $order===self::$active['attempt_order'] ) return true;
            $id=self::native_id( $order );
            return null!==$id && $id===self::attempt_id();
        } );
        return 'unbound'===$match ? null : true===$match;
    }
    /**
     * Marks the tracked attempt `success` or `reported`; true only for the call that ended it.
     * A success ends it only for its bound order. Until the final binding another order's
     * success is remembered (at most 16 orders), so the attempt's own order bound later
     * with that ID ends it; it never ends the attempt itself. A report given an order
     * ends the attempt only for the bound order.
     */
    public static function terminal( string $state, $order = null ): bool {
        return true===self::guard( static function () use ( $state, $order ) {
            if ( !in_array( $state, array('success','reported'), true ) || empty(self::$active['terminal']) || !empty(self::$active['ended']) ) return false;
            if ( 'success'===$state || null!==$order ) {
                $id=self::native_id( $order );
                if ( null===$id ) return false;
                if ( $id!==self::attempt_id() ) {
                    if ( 'success'!==$state || !empty(self::$active['attempt_order_final']) || in_array( $id, self::$active['paid']??array(), true ) ) return false;
                    if ( count( self::$active['paid']??array() )>=16 ) { self::loss(); return false; }
                    self::$active['paid'][]=$id;
                    return false;
                }
            }
            self::$active['ended']=$state;
            return true;
        } );
    }
    /** UTC occurrence time with milliseconds, for every record. */
    public static function now_iso(): string {
        $time=microtime(true); $seconds=(int)floor($time);
        return gmdate('Y-m-d\TH:i:s',$seconds).sprintf('.%03dZ',min(999,(int)(($time-$seconds)*1000)));
    }
    public static function scoped( string $operation, callable $callback, bool $public = false ) {
        $old=self::$active;
        $state=self::guard(static function()use($operation,$public){ return self::state(self::operation($operation),$public); });
        self::$active=$state;
        try { return $callback(); } finally { self::$active=$old; }
    }
    private static function operation( $v ): string {
        return is_string($v) && in_array($v,self::operations(),true) ? $v : 'other';
    }
    private static function operations(): array {
        return array_merge(array_values(self::routes()),array('checkout','cart','checkout.handoff','checkout.return','auth.return','affiliate.navigation','affiliate.portal','commerce.lifecycle','revalidation','catalog.projection','integration.settings','maintenance','storefront.redirect','promotion','other'));
    }
    public static function routes(): array {
        return array(
            'health'=>'integration.health.read','signin'=>'auth.signin','register'=>'auth.register','logout'=>'auth.logout','lost-password'=>'auth.reset.request','reset-password'=>'auth.password.reset',
            'me'=>'account.viewer','me/update'=>'account.profile','me/orders'=>'account.orders.read','me/order'=>'account.order.read','me/addresses'=>'account.addresses.read','me/address'=>'account.address.saved','me/downloads'=>'account.downloads.read','me/payment-methods'=>'account.methods.read','me/payment-method/delete'=>'account.method.deleted','me/payment-method/default'=>'account.method.default','me/password'=>'account.password.changed',
            'account-cart-token'=>'account.cart.recovered','me/cart'=>'account.cart.recovered','track-order'=>'order.track.result','handoff-code'=>'checkout.handoff.issued','confirm-handoff'=>'checkout.handoff.confirmed','redeem-code'=>'checkout.return.redeemed','redeem-auth'=>'auth.return.redeemed',
            'affiliate/status'=>'affiliate.status.read','affiliate/apply'=>'affiliate.application','affiliate/portal'=>'affiliate.portal.issued','affiliate/navigation'=>'affiliate.navigation',
            'reviews'=>'reviews.read','shipping-rule'=>'shipping.read','status'=>'maintenance.read'
        );
    }
    private static function route( $request ): ?array {
        $route=$request->get_route();
        if(!is_string($route)) return null;
        if(strpos($route,'/nvm/v1/')===0) {
            $key=substr($route,8); $map=self::routes();
            if(!isset($map[$key])) return null;
            $public=in_array($key,array('reviews','shipping-rule','status'),true);
            return array($map[$key],$public,'/nvm/v1/'.$key);
        }
        if(preg_match('~\A/wc/store/v1/(cart(?:/(?:add-item|update-item|remove-item|apply-coupon|remove-coupon|select-shipping-rate|update-customer|extensions|items(?:/[^/]+)?|coupons(?:/[^/]+)?))?|checkout(?:/[^/]+)?|products(?:/[^/]+)?|products/reviews)\z~D',$route,$m)) {
            $public=strpos($m[1],'products')===0;
            return array($public?'catalog.projection':(strpos($m[1],'checkout')===0?'checkout':'cart'),$public,$public?'/wc/store/v1/products':(strpos($m[1],'checkout')===0?'/wc/store/v1/checkout':'/wc/store/v1/cart'));
        }
        return null;
    }
    private static function request_state( $request ): ?array {
        if(!self::enabled() || !is_object($request)) return null;
        if(!self::$requests) self::$requests=new WeakMap();
        if(isset(self::$requests[$request])) return self::$requests[$request];
        $route=self::route($request); if(!$route) return null; if(count(self::$requests)>=64){self::loss();return null;}
        $state=self::state($route[0],$route[1],$request); $state['route']=$route[2];
        self::$requests[$request]=$state;
        return $state;
    }
    /**
     * One row under a mapped REST request's own IDs, from a filter outside its callback:
     * before the callback (the request's scope is created here and the adapter's later
     * filters reuse it) or after `wp.rest.completed`. Nothing for an unmapped route or
     * with logging off; the caller's scope is restored.
     */
    public static function request_event( $request, $name, $fields = array() ): void {
        self::guard(static function()use($request,$name,$fields){
            $state=self::request_state($request); if(!$state) return;
            $old=self::$active; self::$active=$state;
            try { self::event($name,$fields); } finally { self::$active=$old; }
        });
    }
    public static function boot_native(): void {
        self::guard(static function(){
            if(self::$native_booted)return;self::$native_booted=true;
            add_action('wp_error_added',array(self::class,'error_added'),PHP_INT_MAX,4);self::enabled();self::$reserve=str_repeat(' ',32768);register_shutdown_function(array(self::class,'shutdown'));
            // Operator-only pseudoref lookup: no public endpoint, reverse index or log.
            if(defined('WP_CLI') && WP_CLI && class_exists('WP_CLI',false)) WP_CLI::add_command('nvm-observation ref',array(self::class,'cli_ref'));
        });
    }
    /**
     * Print the observation pseudoref of one existing account (--account=<id>) or order (--order=<id>).
     *
     * Prints only the 64-hex reference. Never echoes input, logs nothing and never
     * generates a secret. Rotating the bridge secret changes every reference.
     * `--account`, not `--user`: WP-CLI reserves `--user` for its global "run as"
     * parameter, which it resolves (and may echo) before any command runs.
     */
    public static function cli_ref( $args = array(), $assoc = array() ): void {
        if ( ! class_exists( 'WP_CLI', false ) ) return;
        $assoc = is_array( $assoc ) ? $assoc : array();
        $keys = array_keys( $assoc );
        $kind = array( 'account' ) === $keys ? 'actor' : ( array( 'order' ) === $keys ? 'order' : '' );
        $id = '' !== $kind ? self::decimal( $assoc[ 'actor' === $kind ? 'account' : 'order' ] ) : null;
        if ( null === $id || array() !== ( is_array( $args ) ? $args : array( $args ) ) ) { WP_CLI::error( 'Pass exactly one of --account=<id> or --order=<id>, a positive decimal ID.' ); return; }
        if ( '' === self::secret() ) { WP_CLI::error( 'No observation secret is configured; none was generated.' ); return; }
        $found = false; $number = null;
        try {
            if ( 'actor' === $kind ) { $user = function_exists( 'get_userdata' ) ? get_userdata( (int) $id ) : false; $found = is_object( $user ) && self::decimal( $user->ID ?? null ) === $id; }
            else {
                $order = function_exists( 'wc_get_order' ) ? wc_get_order( (int) $id ) : false;
                $found = is_object( $order ) && is_callable( array( $order, 'get_id' ) ) && self::decimal( $order->get_id() ) === $id;
                if ( $found && is_callable( array( $order, 'get_order_number' ) ) ) $number = (string) $order->get_order_number();
            }
        } catch ( Throwable $e ) { $found = false; }
        if ( ! $found ) { WP_CLI::error( 'No such account or order.' ); return; }
        if ( null !== $number && $number !== $id ) WP_CLI::warning( 'This order shows customers a different order number; the reference is for the internal order ID.' );
        $ref = self::ref( $kind, $id );
        if ( null === $ref ) { WP_CLI::error( 'The reference could not be derived.' ); return; }
        WP_CLI::line( $ref );
    }
    public static function boot(): void {
        self::guard(static function(){
            if(self::$booted) return; self::$booted=true;
            self::boot_native();
            add_action('set_current_user',array(self::class,'browser_user'),10,0);
            add_action('wp_login',array(self::class,'native_login'),10,2);
            add_action('wp_logout',array(self::class,'native_logout'),10,1);
            add_filter('rest_pre_dispatch',array(self::class,'pre_dispatch'),PHP_INT_MAX,3);
            add_filter('rest_endpoints',array(self::class,'endpoints'),PHP_INT_MAX,1);
            add_filter('rest_request_after_callbacks',array(self::class,'after_callbacks'),PHP_INT_MAX,3);
            add_filter('rest_post_dispatch',array(self::class,'post_dispatch'),PHP_INT_MAX,3);
        });
    }
    public static function pre_dispatch( $result, $server, $request ) {
        self::guard(static function()use($result,$request){ $state=self::request_state($request); if($state && null!==$result) self::finish($request,$result); });
        return $result;
    }
    public static function endpoints( $routes ) {
        return self::guard(static function()use($routes){
            foreach($routes as &$handlers) foreach($handlers as &$handler) {
                if(!is_array($handler)) continue;
                foreach(array('permission_callback','callback') as $key) {
                    if(!isset($handler[$key])||!is_callable($handler[$key])) continue;
                    $callback=$handler[$key]; $permission=$key==='permission_callback';
                    $handler[$key]=static function($request)use($callback,$permission){ return self::dispatch_callback($request,$callback,$permission); };
                }
            }
            return $routes;
        }) ?? $routes;
    }
    public static function dispatch_callback( $request, callable $callback, bool $permission = false ) {
        $old=self::$active;
        $state=self::guard(static function()use($request){return self::request_state($request);});
        if(!$state) { self::$active=null; try{return $callback($request);}finally{self::$active=$old;} }
        if(self::$depth>=8) { self::$active=null; self::loss(); try{return $callback($request);}finally{self::$active=$old;} }
        self::$depth++; self::$active=$state;
        try {
            if(!$permission && in_array($state['operation'],array('cart','checkout'),true) && function_exists('get_current_user_id')) self::bind_actor(get_current_user_id());
            if(!$permission) self::event('wp.rest.received',array('route'=>$state['route'],'method'=>$request->get_method()));
            $result=$callback($request);
            self::guard(static function()use($request,$result,$permission){
                // Browser Store API cart calls and checkout POSTs renew a presented WP cookie; a GET checkout never does.
                if(!$permission && (self::$active['operation']==='cart' || (self::$active['operation']==='checkout' && $request->get_method()==='POST'))) self::renew_cookie();
                self::$requests[$request]=self::$active; if(!$permission) self::finish($request,$result,true);
            });
            return $result;
        } catch(Throwable $error) {
            self::guard(static function()use($request,$error){self::$requests[$request]=self::$active;self::finish($request,null,true,$error);});
            throw $error;
        } finally { self::$active=$old; self::$depth--; }
    }
    public static function after_callbacks( $result, $handler, $request ) { self::guard(static function()use($result,$request){self::finish($request,$result);}); return $result; }
    public static function post_dispatch( $result, $server, $request ) { self::guard(static function()use($result,$request){self::finish($request,$result);}); return $result; }
    private static function finish( $request, $result, bool $callback = false, $thrown = false ): void {
        $state=self::request_state($request); if(!$state || $state['complete']) return;
        $old=self::$active; self::$active=$state;
        try {
            $status=200;
            if($thrown) $status=500;
            elseif(function_exists('is_wp_error') && is_wp_error($result)) { $data=$result->get_error_data(); $status=is_array($data)&&is_int($data['status']??null)?$data['status']:500; }
            elseif(is_object($result)&&method_exists($result,'get_status')) $status=$result->get_status();
            $outcome=$status>=500?'failed':($status>=400?'refused':'ok');
            if(($status>=400 && !$callback) || $status===401 || ($status>=400 && in_array($state['operation'],array('auth.signin','auth.register','auth.password.reset','auth.return.redeemed','checkout.handoff.confirmed','checkout.handoff.issued'),true))) self::bind_actor(0);
            $diagnostic=$thrown instanceof Throwable?self::exception_fields($thrown):(is_wp_error($result)?self::failure_codes($result):array());
            // These are outcome events of an actual mapped callback; short circuits remain explicit.
            self::event('wp.rest.completed',array('route'=>$state['route'],'status'=>$status,'outcome'=>$outcome,'stage'=>$callback?'callback':'short_circuit','duration_ms'=>(int)max(0,(microtime(true)-$state['start'])*1000),'source'=>'bridge.rest','error_code'=>self::status_code($status),'error_type'=>$thrown?'Throwable':(is_wp_error($result)?'WP_Error':'none')));
            if($callback || $status>=400) self::event(self::semantic($state['operation'],$status),array_merge(array('status'=>$status,'outcome'=>$outcome,'stage'=>$callback?'callback':'short_circuit','source'=>'bridge.rest','error_code'=>self::status_code($status)),$diagnostic));
            self::$active['complete']=true; self::$requests[$request]=self::$active;
        } finally { self::$active=$old; }
    }
    private static function status_code(int $status): string {
        return array(400=>'validation',401=>'authentication',403=>'permission',404=>'not_found',409=>'conflict',429=>'throttle',503=>'unavailable')[$status]??($status>=500?'defect':'other');
    }
    private static function semantic( string $operation, int $status ): string {
        if($status>=500) return 'operation.failed';
        if($status>=400) return 'operation.refused';
        if(in_array($operation,array('auth.signin','auth.register'),true) && empty(self::$active['session_issued'])) return 'operation.completed';
        $map=array('auth.signin'=>'auth.signin.succeeded','auth.register'=>'auth.register.succeeded','auth.logout'=>'auth.logout.processed','account.profile'=>'account.profile.saved','auth.reset.request'=>'auth.reset.request.accepted','affiliate.application'=>'affiliate.application.result');
        return $map[$operation]??(in_array($operation,self::events(),true)?$operation:'operation.completed');
    }
    public static function events(): array {
        return array_merge(array_values(self::routes()),array(
            'wp.rest.received','wp.rest.completed','operation.completed','operation.failed','operation.refused','auth.signin.succeeded','auth.register.succeeded','auth.account.created','auth.logout.processed','auth.logout.revoked','affiliate.portal.redeemed','auth.reset.request.accepted','auth.reset.notification.invoked','account.profile.saved','account.customer_sync.failed','account.cart.recovery.failed','cart.persistence.restore','cart.persistence.write','cart.persistence.attach','affiliate.application.result','affiliate.application.created','affiliate.application.already_exists','affiliate.capture.invoked',
            'checkout.handoff.requested','checkout.handoff.refused','checkout.handoff.confirm_required','checkout.handoff.applied','checkout.return.issued','receipt.verified','return.receipt_bound','auth.return.intent_issued','auth.return.issued','auth.return.refused','checkout.return.refused','checkout.rendered','checkout.request.received','checkout.request.ended','checkout.submit.received','checkout.validation.result','checkout.notice','checkout.order.exception','checkout.order.processed','checkout.attempt.ended','order.created','order.attempt.linked','order.return.bound','payment.gateway_result','payment.processing.observed','order.payment_complete','order.status.changed','order.refund.recorded','receipt.rendered','mail.transport.accepted','mail.transport.failed','order.correlation.missing','order.correlation.saved','order.pay.linked',
            'revalidation.queued','revalidation.collapsed','revalidation.scheduled','revalidation.retry','revalidation.delivery','revalidation.skipped','catalog.projection.result','catalog.projection.failed','integration.settings.saved','integration.key.rotated','maintenance.changed','storefront.redirect','promotion.evaluated','promotion.changed','promotion.refused','telemetry.dropped','runtime.fatal','other'
        ));
    }
    /** Fixed locations only; arbitrary plugin paths can contain private directory names. */
    public static function exception_sources(): array {
        return array(
            'wp-content/plugins/nvm-headless-bridge/includes/account-cart.php',
            'wp-content/plugins/nvm-headless-bridge/includes/cart-persistence.php',
            'wp-content/plugins/woocommerce/includes/class-wc-cart.php',
            'wp-content/plugins/woocommerce/includes/class-wc-cart-session.php',
            'wp-content/plugins/woocommerce/includes/class-wc-session.php',
            'wp-content/plugins/woocommerce/includes/class-wc-session-handler.php',
            'wp-content/plugins/woocommerce/includes/class-wc-customer.php',
            'wp-includes/class-wp-hook.php',
            'wp-includes/plugin.php',
        );
    }
    /** Code metadata only. No absolute paths, uploads, traversal or customer values. */
    public static function diagnostic_source( $source ): string {
        if(!is_string($source) || strlen($source)>180 || preg_match('/(?:^|\/)\.{1,2}(?:\/|$)|[a-f0-9]{32}/i',$source)) return 'other';
        return preg_match('~\A(?:wp-(?:includes|admin)/|wp-content/(?:plugins|mu-plugins|themes)/)[A-Za-z0-9_-][A-Za-z0-9_./-]*\.php\z~D',$source) ? $source : 'other';
    }
    public static function diagnostic_symbol( $symbol ): string {
        return is_string($symbol) && strlen($symbol)<=120 && !preg_match('/[a-f0-9]{32}/i',$symbol) && preg_match('/\A[A-Za-z_][A-Za-z0-9_\\\\]*(?:::[A-Za-z_][A-Za-z0-9_]*)?\z/D',$symbol) ? $symbol : 'other';
    }
    private static function exception_location( $file, $line ): array {
        $source='other';$eval=0;$root=rtrim(str_replace('\\','/',ABSPATH),'/').'/';
        if(is_string($file)) {
            $file=str_replace('\\','/',$file);
            if(preg_match("/^(.*)\\(([0-9]+)\\) : eval\\(\\)'d code$/D",$file,$m)){$file=$m[1];$eval=(int)$m[2];}
            if(str_starts_with($file,$root)) $source=self::diagnostic_source(substr($file,strlen($root)));
            // Older callers/harnesses used ABSPATH without a trailing slash.
            elseif(str_starts_with($file,str_replace('\\','/',ABSPATH))) $source=self::diagnostic_source(substr($file,strlen(ABSPATH)));
        }
        $out=array('source'=>$source,'line'=>is_int($line)&&$line>=1&&$line<=9999999?$line:0);
        if($eval>0 && $eval<=9999999 && $source!=='other')$out['eval_line']=$eval;
        return $out;
    }
    private static function exception_type( $type ): string {
        return is_string($type)&&in_array($type,array('Error','TypeError','ValueError','ArgumentCountError','RuntimeException','LogicException','InvalidArgumentException','UnexpectedValueException','OutOfBoundsException','Exception'),true)?$type:'other';
    }
    /** Each fact comes from the Throwable; never its message, arguments or customer payload. */
    public static function exception_fields( Throwable $error ): array {
        $location=self::exception_location($error->getFile(),$error->getLine());
        $out=array('exception_type'=>self::exception_type(get_class($error)),'exception_class'=>self::diagnostic_symbol(get_class($error)),'exception_source'=>$location['source'],'exception_line'=>$location['line'],'exception_frames'=>array(),'exception_causes'=>array());
        if(isset($location['eval_line']))$out['exception_eval_line']=$location['eval_line'];
        $trace=$error->getTrace();
        foreach(array_slice($trace,0,6) as $frame){$f=self::exception_location($frame['file']??null,$frame['line']??null);$f['symbol']=self::diagnostic_symbol((isset($frame['class'])?$frame['class'].'::':'').($frame['function']??''));$out['exception_frames'][]=$f;}
        $previous=$error->getPrevious();
        for($i=0;$previous&&$i<2;$i++,$previous=$previous->getPrevious()) $out['exception_causes'][]=array_merge(array('type'=>self::exception_type(get_class($previous)),'class'=>self::diagnostic_symbol(get_class($previous))),self::exception_location($previous->getFile(),$previous->getLine()));
        $out['diagnostic_details_omitted']=max(0,count($trace)-6)+(int)($previous!==null);
        return $out;
    }
    /** Closed code locations only; hook arguments/messages never enter retained metadata. */
    private static function callsite_frames(): array {
        $frames=array();
        foreach(debug_backtrace(DEBUG_BACKTRACE_IGNORE_ARGS,16) as $frame) {
            $loc=self::exception_location($frame['file']??null,$frame['line']??null);
            if($loc['source']==='other'||str_ends_with($loc['source'],'/observation.php')||in_array($loc['source'],array('wp-includes/class-wp-hook.php','wp-includes/plugin.php','wp-includes/class-wp-error.php'),true))continue;
            $loc['symbol']=self::diagnostic_symbol((isset($frame['class'])?$frame['class'].'::':'').($frame['function']??''));
            $frames[]=$loc;if(count($frames)>=4)break;
        }
        return $frames;
    }
    /** Bounded, request-memory metadata keyed to the actual WP_Error, not its text. */
    public static function error_added($code,$message,$data,$error): void {
        self::guard(static function()use($error){
            if(!self::enabled()||!self::$active||!is_object($error))return;
            if(!self::$error_origins)self::$error_origins=new WeakMap();
            if(self::$error_origin_reads>=64){self::loss();return;}
            self::$error_origin_reads++;
            $old=self::$error_origins[$error]??array('frames'=>array(),'omitted'=>0);
            $frames=self::callsite_frames();
            $all=array_merge($old['frames'],$frames);
            self::$error_origins[$error]=array('frames'=>array_slice($all,0,4),'omitted'=>$old['omitted']+max(0,count($all)-4));
        });
    }
    /** WP_Error codes are data, not safe text. Unknowns are counted, never printed. */
    public static function failure_codes( $error ): array {
        $codes=is_array($error)?$error:(is_object($error)&&is_callable(array($error,'get_error_codes'))?$error->get_error_codes():array());$codes=is_array($codes)?$codes:array();
        $allowed=array('billing','empty_password','empty_username','incorrect_password','invalid_email','invalid_username','nvm_affiliate_busy','nvm_affiliate_failed','nvm_affiliate_invalid','nvm_affiliate_pending','nvm_affiliate_unavailable','nvm_bad_cart_binding','nvm_bad_code','nvm_bad_credentials','nvm_bad_email','nvm_bad_identity','nvm_bad_intent','nvm_bad_password','nvm_bad_request','nvm_bad_reset_key','nvm_bad_state','nvm_bad_username','nvm_cart_owner_mismatch','nvm_cart_persistence_failed','nvm_cart_persistence_unavailable','nvm_cart_unavailable','nvm_conflict','nvm_email_taken','nvm_expired_token','nvm_forbidden','nvm_invalid','nvm_invalid_address','nvm_invalid_token','nvm_missing_identity','nvm_not_found','nvm_rate_limited','nvm_register_failed','nvm_registration_closed','nvm_throttled','nvm_unauthenticated','nvm_unavailable','nvm_update_failed','nvm_username_taken','nvm_weak_password','payment','registration-error-email-exists','registration-error-invalid-email','registration-error-username-exists','rest_cookie_invalid_nonce','rest_forbidden','rest_invalid_param','rest_missing_callback_param','rest_no_route','shipping','terms','unknown','woocommerce_rest_add_to_cart_error','woocommerce_rest_cart_coupon_disabled','woocommerce_rest_cart_coupon_error','woocommerce_rest_cart_coupon_invalid_code','woocommerce_rest_cart_empty','woocommerce_rest_cart_error','woocommerce_rest_cart_extensions_error','woocommerce_rest_cart_invalid_key','woocommerce_rest_cart_invalid_parent_product','woocommerce_rest_cart_invalid_product','woocommerce_rest_cart_item_error','woocommerce_rest_cart_item_exists','woocommerce_rest_cart_missing_rate_id','woocommerce_rest_cart_product_is_not_purchasable','woocommerce_rest_cart_product_no_stock','woocommerce_rest_cart_product_not_enough_stock','woocommerce_rest_cart_token_invalid','woocommerce_rest_invalid_cart_token','woocommerce_rest_invalid_nonce','woocommerce_rest_invalid_payment_method','woocommerce_rest_invalid_variation_data','woocommerce_rest_missing_attributes','woocommerce_rest_missing_nonce','woocommerce_rest_missing_variation_data','woocommerce_rest_product_invalid_quantity','woocommerce_rest_product_not_purchasable','woocommerce_rest_product_out_of_stock','woocommerce_rest_product_partially_out_of_stock','woocommerce_rest_product_too_many_in_cart','woocommerce_rest_rate_limit_exceeded','woocommerce_rest_shipping_disabled','woocommerce_rest_unknown_server_error','woocommerce_rest_variation_id_from_variation_data');
        $safe=array();$unknown=0;
        foreach(is_array($codes)?array_slice($codes,0,32):array() as$code){if(is_string($code)&&in_array($code,$allowed,true))$safe[]=$code;elseif(is_string($code)&&preg_match('/\A(?:billing|shipping)_(?:first_name|last_name|company|country|address_1|address_2|city|state|postcode|phone|email)_(?:required|validation)\z/D',$code))$safe[]=$code;else$unknown++;}
        $out=array('failure_codes'=>array_slice(array_values(array_unique($safe)),0,8),'failure_codes_unknown'=>$unknown,'failure_codes_omitted'=>max(0,count($codes)-32)+max(0,count(array_unique($safe))-8));
        if(is_object($error)) {
            $origin=self::$error_origins[$error]??null;
            $out['failure_origin_state']=!empty($origin['frames'])?'captured':'unobserved';
            if($origin){$out['failure_frames']=$origin['frames'];$out['failure_origins_omitted']=$origin['omitted'];}
        }
        return $out;
    }
    public static function recovery_phases(): array { return array('session_read','session_decode','snapshot_read','snapshot_decode','cart_validate','customer_load','cart_construct','cart_load','cart_export','session_write','unknown'); }
    private static function attributes( $fields ): array {
        if(!is_array($fields)) return array(); $out=array();
        $statuses=array('pending','processing','on-hold','completed','cancelled','refunded','failed','checkout-draft','other');
        $enums=array(
            'outcome'=>array('ok','resumed','new','incomplete','failed','refused','accepted','rejected','queued','collapsed','retry','skipped','pending','success','failure','unknown','other'),
            'reason'=>array('none','invalid','missing','expired','ownership','auth','not_configured','unavailable','network','http','capacity','sink_failure','unsupported','schema','gateway','validation','exception','process','notices','confirmation_missing','unverified','disabled','unchanged','ambiguous','concurrent','storage','unknown','other'),
            'stage'=>array('callback','short_circuit','classic','blocks','gateway','background','receipt','mail','metadata','handoff','return','validation','pay_order','checkout_page','pay_page','restore','owner','save_session','save_snapshot','snapshot','native_login','validate','other'),
            'initiator'=>array('customer','operator','background','system','unknown'),
            'promotion_type'=>array('pack_discount','storage_gift','other'),
            'promotion_action'=>array('evaluated','applied','removed','adjusted','refused','other'),
            'promotion_state'=>array('eligible','ineligible','discounted','regular','unavailable','other'),
            'from_status'=>$statuses, 'to_status'=>$statuses, 'order_status'=>$statuses,
            'payment_result'=>array('success','failure','pending','error','other'),
            'email_type'=>array('new_order','cancelled_order','failed_order','customer_on_hold_order','customer_processing_order','customer_completed_order','customer_refunded_order','customer_invoice','customer_note','customer_reset_password','customer_new_account','other'),
            'topic'=>array('ee.product','ee.reviews','ee.content','ee.catalog','other'),
            'source'=>array('bridge.rest','bridge.auth','bridge.navigation','bridge.account','bridge.affiliate','bridge.cart','commerce.lifecycle','commerce.revalidation','commerce.projection','commerce.promotion','runtime.shutdown','other'),
            'failure_origin_state'=>array('captured','unobserved'),
            'diagnostic_availability'=>array('captured','hook_does_not_supply_exception','unknown'),
            'error_type'=>array('none','WP_Error','Throwable','sink_warning','native_failure','fatal','other'),
            'error_code'=>array('validation','authentication','permission','not_found','conflict','throttle','unavailable','defect','other'),
            'actor_state'=>array('verified','bound','anonymous'), 'method'=>array('GET','POST','PUT','PATCH','DELETE','HEAD','OPTIONS','OTHER')
        );
        foreach($enums as $key=>$allowed) if(array_key_exists($key,$fields)) $out[$key]=is_string($fields[$key])&&in_array($fields[$key],$allowed,true)?$fields[$key]:'other';
        if(isset($fields['discount_percent']) && is_int($fields['discount_percent']) && in_array($fields['discount_percent'],array(0,10,15),true)) $out['discount_percent']=$fields['discount_percent'];
        foreach(array('count','notice_count','duration_ms','dropped_count','attempt','bytes') as $key) if(isset($fields[$key])&&is_int($fields[$key])&&$fields[$key]>=0) $out[$key]=min($key==='notice_count'?1000:1000000,$fields[$key]);
        if(isset($fields['status'])&&is_int($fields['status'])&&$fields['status']>=100&&$fields['status']<=599) $out['status']=$fields['status'];
        if(isset($fields['route'])) { $routes=array_merge(array_map(static function($r){return '/nvm/v1/'.$r;},array_keys(self::routes())),array('/wc/store/v1/cart','/wc/store/v1/checkout','/wc/store/v1/products')); $out['route']=is_string($fields['route'])&&in_array($fields['route'],$routes,true)?$fields['route']:'other'; }
        // Revalidate even internal projections. Only fixed paths and scalar positions survive.
        if(isset($fields['exception_type'])) $out['exception_type']=self::exception_type($fields['exception_type']);
        if(isset($fields['exception_source'])) $out['exception_source']=self::diagnostic_source($fields['exception_source']);
        if(isset($fields['exception_class']))$out['exception_class']=self::diagnostic_symbol($fields['exception_class']);
        foreach(array('exception_eval_line','diagnostic_details_omitted','failure_codes_unknown','failure_codes_omitted','fault_mirror_dropped','failure_origins_omitted') as$key)if(isset($fields[$key])&&is_int($fields[$key])&&$fields[$key]>=0)$out[$key]=min(9999999,$fields[$key]);
        if(isset($fields['failure_codes'])&&is_array($fields['failure_codes']))$out['failure_codes']=self::failure_codes($fields['failure_codes'])['failure_codes'];
        if(isset($fields['recovery_phase']))$out['recovery_phase']=in_array($fields['recovery_phase'],self::recovery_phases(),true)?$fields['recovery_phase']:'unknown';
        if(isset($fields['exception_line'])&&is_int($fields['exception_line'])&&$fields['exception_line']>=0&&$fields['exception_line']<=9999999) $out['exception_line']=$fields['exception_line'];
        foreach(array('exception_frames'=>6,'exception_causes'=>2,'notice_frames'=>4,'failure_frames'=>4) as $key=>$limit) if(isset($fields[$key])&&is_array($fields[$key])) {
            $out[$key]=array();
            foreach(array_slice($fields[$key],0,$limit) as $entry) if(is_array($entry)) {
                $safe=array('source'=>self::diagnostic_source($entry['source']??null),'line'=>is_int($entry['line']??null)&&$entry['line']>=0&&$entry['line']<=9999999?$entry['line']:0);
                if(isset($entry['symbol']))$safe['symbol']=self::diagnostic_symbol($entry['symbol']);
                if(isset($entry['class']))$safe['class']=self::diagnostic_symbol($entry['class']);
                if(isset($entry['eval_line'])&&is_int($entry['eval_line'])&&$entry['eval_line']>0&&$entry['eval_line']<=9999999)$safe['eval_line']=$entry['eval_line'];
                if($key==='exception_causes') $safe=array_merge(array('type'=>self::exception_type($entry['type']??null)),$safe);
                $out[$key][]=$safe;
            }
        }
        return $out;
    }
    public static function event( $name, $fields = array(), bool $commerce = false ): void {
        self::guard(static function()use($name,$fields,$commerce){
            if(!self::enabled()) return;
            if(self::$writing) { self::loss('process'); return; }
            $name=is_string($name)&&in_array($name,self::events(),true)?$name:'other';
            $attrs=self::attributes($fields); $attrs['operation']=self::operation(self::$active['operation']??'other');
            $payment=$attrs['payment_result']??'';
            $error=($attrs['status']??0)>=500 || ($attrs['outcome']??'')==='failed' || $payment==='error' || in_array($name,array('runtime.fatal','account.customer_sync.failed','mail.transport.failed','catalog.projection.failed','checkout.order.exception'),true);
            $warning=!$error && (in_array($attrs['outcome']??'',array('refused','rejected','incomplete'),true)||$payment==='failure'||in_array($name,array('telemetry.dropped','order.correlation.missing','checkout.request.ended'),true));
            // A per-order correlation gap stays WARN on ordinary capacity: bulk admin work cannot spend the reserve.
            $critical=($error||$warning) && $name!=='order.correlation.missing'; $context=self::$active['context']??self::fresh();
            $event=array('v'=>1,'timestamp'=>self::now_iso(),'severity_number'=>$error?17:($warning?13:9),'severity_text'=>$error?'ERROR':($warning?'WARN':'INFO'),'service_name'=>$commerce?'commerce':'nvm-core','service_version'=>self::service_version($commerce?'commerce':'nvm-core'),'deployment_environment'=>self::environment(),'event_name'=>$name,'event_id'=>bin2hex(random_bytes(16)));
            foreach(array('request_id','operation_id','trace_id','span_id','parent_span_id','journey_id','checkout_attempt_id','actor_ref','order_ref','linked_trace_id','linked_span_id','visitor_ref') as $k) if(isset($context[$k])&&self::id($context[$k],strpos($k,'span_id')!==false?16:(in_array($k,array('actor_ref','order_ref','visitor_ref'),true)?64:32))) $event[$k]=$context[$k];
            if(isset($event['visitor_ref']) && in_array($context['visitor_state']??null,array('issued','presented','transferred'),true)) $event['visitor_state']=$context['visitor_state'];
            if(isset($context['actor_state'])) $attrs['actor_state']=$context['actor_state'];
            $event['attributes']=$attrs;
            self::$writing=true;
            try {
                if(self::$lost>0 && self::$loss_reports<4 && $name!=='telemetry.dropped') {
                    $loss=$event; $loss['event_name']='telemetry.dropped'; $loss['severity_number']=13; $loss['severity_text']='WARN'; $loss['event_id']=bin2hex(random_bytes(16)); $loss['attributes']=array('dropped_count'=>self::$lost,'fault_mirror_dropped'=>self::$mirror_lost,'reason'=>self::$loss_reason,'operation'=>$attrs['operation']);
                    self::$loss_reports++;
                    $reportedLost=self::$lost;$reportedMirror=self::$mirror_lost;
                    if(self::write($loss,true)){self::$lost=max(0,self::$lost-$reportedLost);self::$mirror_lost=max(0,self::$mirror_lost-$reportedMirror);self::$loss_reason='other';}
                }
                self::write($event,$critical);
            } finally { self::$writing=false; }
        });
    }
    private static function write( array $event, bool $critical ): bool {
        $lineLimit=$critical?self::MAX_CRITICAL_LINE:self::MAX_LINE;
        $warning=$event['severity_text']==='WARN';
        $limit=$critical?($warning?self::MAX_BYTES-self::RESERVED_ERROR_BYTES:self::MAX_BYTES-2048):self::MAX_BYTES-self::RESERVED_BYTES;
        $eventLimit=$critical?($warning?self::MAX_WARNING:self::MAX_CRITICAL):self::MAX_NORMAL;
        $json=json_encode($event,JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR); $length=strlen($json)+1;
        foreach(array('exception_frames','exception_causes','notice_frames','failure_frames') as$key)while($length>$lineLimit&&!empty($event['attributes'][$key])){
            array_pop($event['attributes'][$key]);$event['attributes']['diagnostic_details_omitted']=($event['attributes']['diagnostic_details_omitted']??0)+1;
            $json=json_encode($event,JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);$length=strlen($json)+1;
        }
        if($critical && $length>$lineLimit) {
            $keep=array('operation','outcome','reason','stage','status','source','error_type','exception_type','exception_source','exception_line','exception_eval_line','recovery_phase','diagnostic_availability');
            $compact=array_intersect_key($event['attributes'],array_flip($keep));
            $compact['diagnostic_details_omitted']=($event['attributes']['diagnostic_details_omitted']??0)+count(array_diff_key($event['attributes'],$compact));
            $event['attributes']=$compact;
            $json=json_encode($event,JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);$length=strlen($json)+1;
        }
        if($length>$lineLimit || ($critical?self::$critical:self::$normal)>=$eventLimit || self::$bytes+$length>$limit) { self::loss(); return false; }
        if($critical) self::$critical++; else self::$normal++; self::$bytes+=$length;
        $success=false;
        // Scope the warning handler even when a host handler throws/re-enters.
        $warned=false;
        set_error_handler(static function()use(&$warned){$warned=true;return true;});
        try {
            if(function_exists('wc_get_logger') && defined('WC_VERSION') && function_exists('did_action') && did_action('woocommerce_init')) {
                $logger=wc_get_logger();
                if(is_object($logger)&&is_callable(array($logger,'log'))) $success=false!==$logger->log(strtolower($event['severity_text'])==='warn'?'warning':strtolower($event['severity_text']),$json,array('source'=>'nvm-customer-journey'));
            }
        } catch(Throwable $e) { $success=false; }
        finally { restore_error_handler(); }
        if($warned) $success=false;
        if(!$success) {
            // Count a fallback's JSON bytes too; a partial native write can duplicate it.
            if(self::$bytes+$length>$limit){self::loss();return false;}
            self::$bytes+=$length;
            $warned=false; set_error_handler(static function()use(&$warned){$warned=true;return true;});
            try { $success=error_log($json); } catch(Throwable $e) { $success=false; } finally {restore_error_handler();}
            if($warned) $success=false;
        }
        // Same native event ID in a low-volume source. Never change primary delivery or the operation.
        if($critical) {
            $mirror=false;$mirrorWarning=false;
            $mirrorReason=self::$bytes+$length>$limit?'capacity':'sink_failure';
            if(isset($logger)&&is_object($logger)&&is_callable(array($logger,'log'))&&self::$bytes+$length<=$limit) {
                self::$bytes+=$length;
                set_error_handler(static function()use(&$mirrorWarning){$mirrorWarning=true;return true;});
                try{$mirror=false!==$logger->log(strtolower($event['severity_text'])==='warn'?'warning':strtolower($event['severity_text']),$json,array('source'=>'nvm-customer-faults'));}
                catch(Throwable $ignored){}finally{restore_error_handler();}
            }
            if(!$mirror||$mirrorWarning){self::$mirror_lost++;self::loss($mirrorReason);}
        }
        if(!$success) self::loss('sink_failure');
        return $success;
    }
    /** Woo may catch an exception without passing it to a hook. Preserve the notice callsite, not its text. */
    public static function checkout_notice( $message, string $reason = 'notices' ) {
        self::guard(static function()use($reason){
            if(!self::enabled()||!self::$active)return;
            $stage=self::$active['terminal']??self::$active['entry']??self::$active['stage']??null;
            if(!in_array($stage,array('classic','pay_order','checkout_page','pay_page'),true))return;
            $frames=self::callsite_frames();
            self::event('checkout.notice',array('outcome'=>'refused','reason'=>$reason==='confirmation_missing'?$reason:'notices','stage'=>$stage,'notice_frames'=>$frames,'source'=>'commerce.lifecycle'),true);
        });
        return $message;
    }
    public static function shutdown(): void {
        self::$reserve='';
        $error=error_get_last();
        if($error && in_array($error['type'],array(E_ERROR,E_PARSE,E_CORE_ERROR,E_COMPILE_ERROR,E_USER_ERROR,E_RECOVERABLE_ERROR),true)) {
            if(!self::$active || !self::$shutdown_enabled) return;
            // Minimal path: pure bounded code-location projection; no logger, option, filter, autoload, file read or message.
            $location=self::exception_location($error['file']??null,$error['line']??null);
            $json=str_replace('"fatal_location":{"source":"other","line":0}','"fatal_location":'.json_encode($location,JSON_UNESCAPED_SLASHES),self::$active['fatal']);
            $json=str_replace(self::FATAL_TIME,'"timestamp":"'.self::now_iso().'"',$json);
            set_error_handler(static function(){return true;});
            try { error_log($json); } catch(Throwable $e) {} finally {restore_error_handler();}
            return;
        }
        // An entry that reached no attempt and that no other row accounted for: its only known facts
        // are the stage, an untracked checked hook's reason and, when PHP has one, the response status.
        if(isset(self::$active['entry']) && empty(self::$active['reached']) && empty(self::$active['settled'])) {
            self::$active['settled']=true;
            $status=function_exists('http_response_code') ? http_response_code() : false;
            $fields=array('stage'=>self::$active['entry'],'outcome'=>is_int($status)&&$status>=400?'refused':'unknown','reason'=>self::$active['untracked']??'unknown','source'=>'commerce.lifecycle');
            if(is_int($status)) $fields['status']=$status;
            self::event('checkout.request.ended',$fields,true);
            return;
        }
        // A tracked attempt with neither an observed success nor a reported end: one summary, never a decline.
        if(empty(self::$active['terminal']) || !empty(self::$active['ended'])) return;
        self::$active['ended']='reported';
        $reason=array('rejected'=>'validation','exception'=>'exception','processed'=>'gateway')[self::$active['checkpoint']??'received']??'process';
        self::event('checkout.attempt.ended',array('stage'=>self::$active['terminal'],'outcome'=>'incomplete','reason'=>$reason,'source'=>'commerce.lifecycle'),true);
    }
}
