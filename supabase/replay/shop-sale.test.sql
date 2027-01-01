-- Disposable campaign. The sale's three writes must succeed or revert together.
BEGIN;
INSERT INTO auth.users(id) VALUES ('00000000-0000-0000-0000-000000000001');
INSERT INTO public.characters(id,user_id,name,role,creation_method) VALUES
 ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001','Sale test','tech','streetrat');
INSERT INTO public.campaigns(id,user_id,character_id,name,phase,location_key,day,minute) VALUES
 ('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','Sale test','life','e7',9,600);
INSERT INTO public.campaign_vitals(campaign_id,hp_current,hp_max,seriously_wounded_threshold,humanity_current,humanity_max,eurobucks) VALUES
 ('00000000-0000-0000-0000-000000000003',40,40,20,40,40,100);
INSERT INTO public.campaign_inventory(id,campaign_id,kind,item_id,quantity,slot,equipped,ammo_loaded) VALUES
 ('00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000003','weapon','heavy_pistol',1,'weapon',true,5);

CREATE FUNCTION pg_temp.reject_sale_write() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF current_setting('test.sale_fault',true)=TG_TABLE_NAME THEN
   RAISE EXCEPTION 'sale write rejected' USING ERRCODE='P0420';
 END IF;
 RETURN NEW;
END $$;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['campaign_inventory','campaign_vitals','campaign_events'] LOOP
   EXECUTE format('CREATE TRIGGER sale_fault AFTER INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION pg_temp.reject_sale_write()',t);
 END LOOP;
END $$;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
DO $$
DECLARE
 cid uuid := '00000000-0000-0000-0000-000000000003';
 iid uuid := '00000000-0000-0000-0000-000000000004';
 p jsonb := '{
   "campaign":"00000000-0000-0000-0000-000000000003",
   "request":"00000000-0000-0000-0000-000000000005","place":"e7",
   "before":{"phase":"life","location_key":"e7","day":9,"minute":600,"cash":100},
   "quote":{"vendorId":"gun_shop@e7","itemId":"heavy_pistol","kind":"weapon","day":9,"price":60,"after":160,
      "row":{"id":"00000000-0000-0000-0000-000000000004","kind":"weapon","slot":"weapon","quantity":1,
             "equipped":true,"ammo_loaded":5,"current_sp":null}},
   "receipt":{"summary":"Sold a pistol","data":{"vendorId":"gun_shop@e7","itemId":"heavy_pistol","kind":"weapon",
      "day":9,"paid":60,"quantity":1,"inventoryId":"00000000-0000-0000-0000-000000000004"}}
 }';
 t text;
BEGIN
 IF has_function_privilege('anon','public.apply_shop_sale(jsonb)','execute') OR
    has_function_privilege('service_role','public.apply_shop_sale(jsonb)','execute') OR
    NOT has_function_privilege('authenticated','public.apply_shop_sale(jsonb)','execute')
 THEN RAISE EXCEPTION 'incorrect sale grants'; END IF;
 PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000099',true);
 BEGIN
   PERFORM public.apply_shop_sale(p);
   RAISE EXCEPTION 'wrong account was allowed';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'campaign not found' THEN RAISE; END IF;
 END;
 PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);

 IF public.apply_shop_sale(jsonb_set(p,'{before,cash}','99')) OR
    public.apply_shop_sale(jsonb_set(p,'{place}','"k3"')) OR
    public.apply_shop_sale(jsonb_set(p,'{quote,row,ammo_loaded}','4'))
 THEN RAISE EXCEPTION 'stale terms accepted'; END IF;
 INSERT INTO public.campaign_events(campaign_id,type,data)
  VALUES(cid,'life_fight_settled','{"day":9,"marks":{"at":"e7","barred":"Mr. Leung"}}');
 IF public.apply_shop_sale(p) THEN RAISE EXCEPTION 'barred sale accepted'; END IF;
 -- The timed refusal expires with the campaign day.
 UPDATE public.campaigns SET day=10 WHERE id=cid;
 p := jsonb_set(jsonb_set(jsonb_set(p,'{before,day}','10'),'{quote,day}','10'),'{receipt,data,day}','10');

 FOREACH t IN ARRAY ARRAY['campaign_inventory','campaign_vitals','campaign_events'] LOOP
   PERFORM set_config('test.sale_fault',t,true);
   BEGIN
     PERFORM public.apply_shop_sale(p);
     RAISE EXCEPTION 'expected a fault in %',t;
   EXCEPTION WHEN SQLSTATE 'P0420' THEN NULL;
   END;
   IF NOT EXISTS(SELECT 1 FROM public.campaign_inventory WHERE id=iid AND equipped AND quantity=1)
    OR (SELECT eurobucks FROM public.campaign_vitals WHERE campaign_id=cid)<>100
    OR EXISTS(SELECT 1 FROM public.campaign_events WHERE campaign_id=cid AND type='sold')
   THEN RAISE EXCEPTION 'partial sale after %',t; END IF;
 END LOOP;
 PERFORM set_config('test.sale_fault','',true);

 IF NOT public.apply_shop_sale(p) THEN RAISE EXCEPTION 'first sale refused'; END IF;
 UPDATE public.campaigns SET location_key='k3' WHERE id=cid;
 IF NOT public.apply_shop_sale(p) THEN RAISE EXCEPTION 'receipt retry lost after travel'; END IF;
 IF public.apply_shop_sale(jsonb_set(p,'{receipt,data,paid}','61')) THEN
   RAISE EXCEPTION 'same request reused with different terms';
 END IF;
 UPDATE public.campaigns SET location_key='e7' WHERE id=cid;
 IF public.apply_shop_sale(jsonb_set(p,'{request}',to_jsonb(gen_random_uuid()))) THEN
   RAISE EXCEPTION 'second sale took the same item';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.campaign_inventory WHERE id=iid AND NOT equipped AND quantity=0)
   OR (SELECT eurobucks FROM public.campaign_vitals WHERE campaign_id=cid)<>160
   OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id=cid AND type='sold')<>1
   OR (SELECT minute FROM public.campaigns WHERE id=cid)<>600
 THEN RAISE EXCEPTION 'sale did not settle once'; END IF;
END $$;
ROLLBACK;
