<?php
/** Operational observation remains available in catalogue mode and without Core. */
defined( 'ABSPATH' ) || exit;
final class EE_Observation {
    private static $promotions = array();
    /**
     * NVM Headless Core owns the shared observer (contract section 13, observer
     * ownership). This plugin's byte-identical copy is only a fallback for a
     * site without Core: loaded once every plugin is included, and only when no
     * plugin defined the class, so Core's copy wins whatever the load order.
     * The native boot is idempotent; with Core active it has already run.
     */
    public static function resolve(): void {
        if ( ! class_exists( 'NVM_Observation', false ) ) require_once __DIR__ . '/observation.php';
        NVM_Observation::boot_native();
        if ( class_exists( 'EE_Commerce', false ) && method_exists( 'NVM_Observation', 'register_service' ) ) NVM_Observation::register_service( 'commerce', EE_Commerce::VERSION );
    }
    /** Per-request closed decisions only. Keys stay in memory and never enter a log. */
    public static function promotion( string $key, string $type, string $action, string $state, ?int $percent = null, string $initiator = 'system' ): void {
        if ( ! class_exists( 'NVM_Observation', false ) ) return;
        NVM_Observation::guard(static function()use($key,$type,$action,$state,$percent,$initiator){
            if(!NVM_Observation::enabled()) return;
            if($action==='evaluated') {
                $context=NVM_Observation::context();
                $scope=($context['operation_id']??'native').':'.($context['journey_id']??'').':'.($context['actor_ref']??'');
                $slot=hash('sha256',$scope.':'.$type.':'.$key);
                $value=$state.':'.(string)$percent;
                if((self::$promotions[$slot]??null)===$value) return;
                if(!array_key_exists($slot,self::$promotions) && count(self::$promotions)>=64) { NVM_Observation::dropped(); return; }
                self::$promotions[$slot]=$value;
            }
            $fields=array('source'=>'commerce.promotion','initiator'=>$initiator,'outcome'=>$action==='refused'?'refused':'ok','promotion_type'=>$type,'promotion_action'=>$action,'promotion_state'=>$state);
            if(null!==$percent) $fields['discount_percent']=$percent;
            self::customer_event($action==='evaluated'?'promotion.evaluated':($action==='refused'?'promotion.refused':'promotion.changed'),$fields);
        });
    }
    public static function customer_event( $name, array $fields ): void {
        if ( ! class_exists( 'NVM_Observation', false ) ) return;
        NVM_Observation::guard(static function()use($name,$fields){
            if(NVM_Observation::context()) NVM_Observation::event($name,$fields,true);
            else NVM_Observation::native_scope(static function()use($name,$fields){NVM_Observation::event($name,$fields,true);});
        });
    }
    public static function event( $name, $fields = array() ): void {
        if ( ! class_exists( 'NVM_Observation', false ) ) return;
        NVM_Observation::guard( static function () use ( $name, $fields ) {
            $operation = is_string($name) && strpos($name, 'catalog.projection') === 0 ? 'catalog.projection' : 'revalidation';
            NVM_Observation::public_operation( $operation, static function () use ( $name, $fields ) { NVM_Observation::event( $name, $fields, true ); } );
        } );
    }
}
