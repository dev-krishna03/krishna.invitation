-- =============================================================================
-- Krishna Invitations ("Invitation") - PostgreSQL & Supabase RLS Policies
-- =============================================================================
-- Idempotent Row Level Security policies for all 38 application tables plus
-- Supabase Storage buckets ("elements" and "guest-wishes").
--
-- Execution order:
--   1. Run db/schema.sql
--   2. Run db/rls_policies.sql
--
-- Notes:
-- - Works natively in Supabase (uses built-in auth.uid() when present) and safely
--   creates a fallback auth.uid() shim on plain local PostgreSQL 16+.
-- - Direct connections using the database owner / service_role bypass RLS
--   automatically unless FORCE ROW LEVEL SECURITY is enabled; browser/PostgREST
--   connections with anon/authenticated JWTs enforce every policy strictly.
-- =============================================================================

-- 0. Safe auth.uid() shim for vanilla local PostgreSQL compatibility
CREATE SCHEMA IF NOT EXISTS auth;
DO $$
BEGIN
  IF to_regprocedure('auth.uid()') IS NULL THEN
    CREATE FUNCTION auth.uid() RETURNS uuid
    LANGUAGE sql STABLE
    AS $fn$
      SELECT COALESCE(
        NULLIF(current_setting('request.jwt.claim.sub', true), ''),
        NULLIF(current_setting('app.current_user_id', true), '')
      )::uuid;
    $fn$;
  END IF;
END $$;

-- 1. Security-Definer Role & Ownership Helper Functions
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users u
    WHERE u.id = auth.uid()
      AND u.role = 'SUPER_ADMIN'::"UserRole"
      AND u.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_org_member(target_org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.org_members om
    WHERE om.org_id = target_org_id
      AND om.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_org_admin(target_org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.org_members om
    WHERE om.org_id = target_org_id
      AND om.user_id = auth.uid()
      AND om.role IN ('OWNER'::"OrgMemberRole", 'ADMIN'::"OrgMemberRole")
  );
$$;

CREATE OR REPLACE FUNCTION public.owns_invitation(target_invitation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.invitations i
    WHERE i.id = target_invitation_id
      AND (
        i.user_id = auth.uid()
        OR (i.org_id IS NOT NULL AND public.is_org_member(i.org_id))
      )
  );
$$;

-- =============================================================================
-- 2. Enable Row Level Security on ALL 38 tables
-- =============================================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.org_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.template_pricing ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitation_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitation_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitation_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_gateways ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creator_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_creator_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.template_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.template_elements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creator_payout_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_wishes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_design_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.design_bids ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.template_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.concierge_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.copyright_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creator_strikes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_contexts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_reconciliations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creator_payout_requests ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- 3. Table Policies
-- =============================================================================

-- ---- users ----
DROP POLICY IF EXISTS "users_select_own_or_admin" ON public.users;
CREATE POLICY "users_select_own_or_admin" ON public.users
  FOR SELECT USING (id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "users_insert_self_or_admin" ON public.users;
CREATE POLICY "users_insert_self_or_admin" ON public.users
  FOR INSERT WITH CHECK (id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "users_update_own_or_admin" ON public.users;
CREATE POLICY "users_update_own_or_admin" ON public.users
  FOR UPDATE USING (id = auth.uid() OR public.is_super_admin())
  WITH CHECK (id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "users_delete_admin" ON public.users;
CREATE POLICY "users_delete_admin" ON public.users
  FOR DELETE USING (public.is_super_admin());

-- ---- organizations ----
DROP POLICY IF EXISTS "orgs_select_member_or_admin" ON public.organizations;
CREATE POLICY "orgs_select_member_or_admin" ON public.organizations
  FOR SELECT USING (public.is_org_member(id) OR public.is_super_admin());

DROP POLICY IF EXISTS "orgs_insert_authenticated" ON public.organizations;
CREATE POLICY "orgs_insert_authenticated" ON public.organizations
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "orgs_update_org_admin_or_super" ON public.organizations;
CREATE POLICY "orgs_update_org_admin_or_super" ON public.organizations
  FOR UPDATE USING (public.is_org_admin(id) OR public.is_super_admin());

DROP POLICY IF EXISTS "orgs_delete_super" ON public.organizations;
CREATE POLICY "orgs_delete_super" ON public.organizations
  FOR DELETE USING (public.is_super_admin());

-- ---- org_members ----
DROP POLICY IF EXISTS "org_members_select_member_or_admin" ON public.org_members;
CREATE POLICY "org_members_select_member_or_admin" ON public.org_members
  FOR SELECT USING (user_id = auth.uid() OR public.is_org_member(org_id) OR public.is_super_admin());

DROP POLICY IF EXISTS "org_members_manage_org_admin_or_super" ON public.org_members;
CREATE POLICY "org_members_manage_org_admin_or_super" ON public.org_members
  FOR ALL USING (public.is_org_admin(org_id) OR public.is_super_admin())
  WITH CHECK (public.is_org_admin(org_id) OR public.is_super_admin());

-- ---- templates ----
DROP POLICY IF EXISTS "templates_select_public_owner_or_admin" ON public.templates;
CREATE POLICY "templates_select_public_owner_or_admin" ON public.templates
  FOR SELECT USING (
    (is_active = true AND owner_user_id IS NULL)
    OR (is_active = true AND is_in_marketplace = true AND moderation_status = 'APPROVED'::"ModerationStatus")
    OR owner_user_id = auth.uid()
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS "templates_insert_owner_or_admin" ON public.templates;
CREATE POLICY "templates_insert_owner_or_admin" ON public.templates
  FOR INSERT WITH CHECK (owner_user_id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "templates_update_owner_or_admin" ON public.templates;
CREATE POLICY "templates_update_owner_or_admin" ON public.templates
  FOR UPDATE USING (owner_user_id = auth.uid() OR public.is_super_admin())
  WITH CHECK (owner_user_id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "templates_delete_owner_or_admin" ON public.templates;
CREATE POLICY "templates_delete_owner_or_admin" ON public.templates
  FOR DELETE USING (owner_user_id = auth.uid() OR public.is_super_admin());

-- ---- template_pricing ----
DROP POLICY IF EXISTS "template_pricing_select_visible" ON public.template_pricing;
CREATE POLICY "template_pricing_select_visible" ON public.template_pricing
  FOR SELECT USING (
    is_active = true
    OR EXISTS (SELECT 1 FROM public.templates t WHERE t.id = template_id AND t.owner_user_id = auth.uid())
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS "template_pricing_manage_owner_or_admin" ON public.template_pricing;
CREATE POLICY "template_pricing_manage_owner_or_admin" ON public.template_pricing
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.templates t WHERE t.id = template_id AND t.owner_user_id = auth.uid())
    OR public.is_super_admin()
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.templates t WHERE t.id = template_id AND t.owner_user_id = auth.uid())
    OR public.is_super_admin()
  );

-- ---- invitations ----
DROP POLICY IF EXISTS "invitations_select_published_owner_or_admin" ON public.invitations;
CREATE POLICY "invitations_select_published_owner_or_admin" ON public.invitations
  FOR SELECT USING (
    is_published = true
    OR user_id = auth.uid()
    OR (org_id IS NOT NULL AND public.is_org_member(org_id))
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS "invitations_insert_owner_or_admin" ON public.invitations;
CREATE POLICY "invitations_insert_owner_or_admin" ON public.invitations
  FOR INSERT WITH CHECK (
    user_id = auth.uid()
    OR (org_id IS NOT NULL AND public.is_org_member(org_id))
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS "invitations_update_owner_or_admin" ON public.invitations;
CREATE POLICY "invitations_update_owner_or_admin" ON public.invitations
  FOR UPDATE USING (
    user_id = auth.uid()
    OR (org_id IS NOT NULL AND public.is_org_member(org_id))
    OR public.is_super_admin()
  )
  WITH CHECK (
    user_id = auth.uid()
    OR (org_id IS NOT NULL AND public.is_org_member(org_id))
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS "invitations_delete_owner_or_admin" ON public.invitations;
CREATE POLICY "invitations_delete_owner_or_admin" ON public.invitations
  FOR DELETE USING (
    user_id = auth.uid()
    OR (org_id IS NOT NULL AND public.is_org_admin(org_id))
    OR public.is_super_admin()
  );

-- ---- invitation_events ----
DROP POLICY IF EXISTS "invitation_events_select_public_or_owner" ON public.invitation_events;
CREATE POLICY "invitation_events_select_public_or_owner" ON public.invitation_events
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.invitations i WHERE i.id = invitation_id AND i.is_published = true)
    OR public.owns_invitation(invitation_id)
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS "invitation_events_manage_owner_or_admin" ON public.invitation_events;
CREATE POLICY "invitation_events_manage_owner_or_admin" ON public.invitation_events
  FOR ALL USING (public.owns_invitation(invitation_id) OR public.is_super_admin())
  WITH CHECK (public.owns_invitation(invitation_id) OR public.is_super_admin());

-- ---- invitation_photos ----
DROP POLICY IF EXISTS "invitation_photos_select_public_or_owner" ON public.invitation_photos;
CREATE POLICY "invitation_photos_select_public_or_owner" ON public.invitation_photos
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.invitations i WHERE i.id = invitation_id AND i.is_published = true)
    OR public.owns_invitation(invitation_id)
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS "invitation_photos_manage_owner_or_admin" ON public.invitation_photos;
CREATE POLICY "invitation_photos_manage_owner_or_admin" ON public.invitation_photos
  FOR ALL USING (public.owns_invitation(invitation_id) OR public.is_super_admin())
  WITH CHECK (public.owns_invitation(invitation_id) OR public.is_super_admin());

-- ---- guests ----
DROP POLICY IF EXISTS "guests_manage_owner_or_admin" ON public.guests;
CREATE POLICY "guests_manage_owner_or_admin" ON public.guests
  FOR ALL USING (public.owns_invitation(invitation_id) OR public.is_super_admin())
  WITH CHECK (public.owns_invitation(invitation_id) OR public.is_super_admin());

-- ---- invitation_views ----
DROP POLICY IF EXISTS "invitation_views_insert_published" ON public.invitation_views;
CREATE POLICY "invitation_views_insert_published" ON public.invitation_views
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.invitations i WHERE i.id = invitation_id AND i.is_published = true)
  );

DROP POLICY IF EXISTS "invitation_views_select_owner_or_admin" ON public.invitation_views;
CREATE POLICY "invitation_views_select_owner_or_admin" ON public.invitation_views
  FOR SELECT USING (public.owns_invitation(invitation_id) OR public.is_super_admin());

-- ---- guest_wishes ----
DROP POLICY IF EXISTS "guest_wishes_select_approved_or_owner" ON public.guest_wishes;
CREATE POLICY "guest_wishes_select_approved_or_owner" ON public.guest_wishes
  FOR SELECT USING (
    (is_approved = true AND EXISTS (
      SELECT 1 FROM public.invitations i WHERE i.id = invitation_id AND i.is_published = true
    ))
    OR public.owns_invitation(invitation_id)
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS "guest_wishes_insert_published_enabled" ON public.guest_wishes;
CREATE POLICY "guest_wishes_insert_published_enabled" ON public.guest_wishes
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.invitations i
      WHERE i.id = invitation_id
        AND i.is_published = true
        AND i.wish_wall_enabled = true
    )
  );

DROP POLICY IF EXISTS "guest_wishes_moderate_owner_or_admin" ON public.guest_wishes;
CREATE POLICY "guest_wishes_moderate_owner_or_admin" ON public.guest_wishes
  FOR UPDATE USING (public.owns_invitation(invitation_id) OR public.is_super_admin());

DROP POLICY IF EXISTS "guest_wishes_delete_owner_or_admin" ON public.guest_wishes;
CREATE POLICY "guest_wishes_delete_owner_or_admin" ON public.guest_wishes
  FOR DELETE USING (public.owns_invitation(invitation_id) OR public.is_super_admin());

-- ---- template_elements (creator uploads + system catalog + Super Admin directory) ----
DROP POLICY IF EXISTS "template_elements_select_active_or_owner" ON public.template_elements;
CREATE POLICY "template_elements_select_active_or_owner" ON public.template_elements
  FOR SELECT USING (
    (is_active = true AND owner_user_id IS NULL)
    OR owner_user_id = auth.uid()
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS "template_elements_insert_owner_or_admin" ON public.template_elements;
CREATE POLICY "template_elements_insert_owner_or_admin" ON public.template_elements
  FOR INSERT WITH CHECK (owner_user_id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "template_elements_update_owner_or_admin" ON public.template_elements;
CREATE POLICY "template_elements_update_owner_or_admin" ON public.template_elements
  FOR UPDATE USING (owner_user_id = auth.uid() OR public.is_super_admin())
  WITH CHECK (owner_user_id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "template_elements_delete_owner_or_admin" ON public.template_elements;
CREATE POLICY "template_elements_delete_owner_or_admin" ON public.template_elements
  FOR DELETE USING (owner_user_id = auth.uid() OR public.is_super_admin());

-- ---- public catalog & config tables ----
DROP POLICY IF EXISTS "subscription_plans_select_active" ON public.subscription_plans;
CREATE POLICY "subscription_plans_select_active" ON public.subscription_plans
  FOR SELECT USING (is_active = true OR public.is_super_admin());
DROP POLICY IF EXISTS "subscription_plans_admin_all" ON public.subscription_plans;
CREATE POLICY "subscription_plans_admin_all" ON public.subscription_plans
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "creator_plans_select_active" ON public.creator_plans;
CREATE POLICY "creator_plans_select_active" ON public.creator_plans
  FOR SELECT USING (is_active = true OR public.is_super_admin());
DROP POLICY IF EXISTS "creator_plans_admin_all" ON public.creator_plans;
CREATE POLICY "creator_plans_admin_all" ON public.creator_plans
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "event_types_select_active" ON public.event_types;
CREATE POLICY "event_types_select_active" ON public.event_types
  FOR SELECT USING (is_active = true OR public.is_super_admin());
DROP POLICY IF EXISTS "event_types_admin_all" ON public.event_types;
CREATE POLICY "event_types_admin_all" ON public.event_types
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "policies_select_published" ON public.policies;
CREATE POLICY "policies_select_published" ON public.policies
  FOR SELECT USING (is_published = true OR public.is_super_admin());
DROP POLICY IF EXISTS "policies_admin_all" ON public.policies;
CREATE POLICY "policies_admin_all" ON public.policies
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- ---- site_settings ----
DROP POLICY IF EXISTS "site_settings_select_public" ON public.site_settings;
CREATE POLICY "site_settings_select_public" ON public.site_settings
  FOR SELECT USING (
    key NOT LIKE 'billing_profile:%'
    OR key = ('billing_profile:' || auth.uid()::text)
    OR public.is_super_admin()
  );
DROP POLICY IF EXISTS "site_settings_own_billing_write" ON public.site_settings;
CREATE POLICY "site_settings_own_billing_write" ON public.site_settings
  FOR ALL USING (
    auth.uid() IS NOT NULL
    AND key = ('billing_profile:' || auth.uid()::text)
  )
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND key = ('billing_profile:' || auth.uid()::text)
  );
DROP POLICY IF EXISTS "site_settings_admin_write" ON public.site_settings;
CREATE POLICY "site_settings_admin_write" ON public.site_settings
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- ---- financial, subscription & payout tables (user/org scoped + admin) ----
DROP POLICY IF EXISTS "subscriptions_select_org_or_admin" ON public.subscriptions;
CREATE POLICY "subscriptions_select_org_or_admin" ON public.subscriptions
  FOR SELECT USING (public.is_org_member(org_id) OR public.is_super_admin());
DROP POLICY IF EXISTS "subscriptions_admin_all" ON public.subscriptions;
CREATE POLICY "subscriptions_admin_all" ON public.subscriptions
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "user_creator_subs_select_own_or_admin" ON public.user_creator_subscriptions;
CREATE POLICY "user_creator_subs_select_own_or_admin" ON public.user_creator_subscriptions
  FOR SELECT USING (user_id = auth.uid() OR public.is_super_admin());
DROP POLICY IF EXISTS "user_creator_subs_manage_own_or_admin" ON public.user_creator_subscriptions;
CREATE POLICY "user_creator_subs_manage_own_or_admin" ON public.user_creator_subscriptions
  FOR ALL USING (user_id = auth.uid() OR public.is_super_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "template_purchases_select_party_or_admin" ON public.template_purchases;
CREATE POLICY "template_purchases_select_party_or_admin" ON public.template_purchases
  FOR SELECT USING (
    buyer_user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.templates t WHERE t.id = template_id AND t.owner_user_id = auth.uid())
    OR public.is_super_admin()
  );
DROP POLICY IF EXISTS "template_purchases_insert_buyer_or_admin" ON public.template_purchases;
CREATE POLICY "template_purchases_insert_buyer_or_admin" ON public.template_purchases
  FOR INSERT WITH CHECK (buyer_user_id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "payments_select_own_org_or_admin" ON public.payments;
CREATE POLICY "payments_select_own_org_or_admin" ON public.payments
  FOR SELECT USING (
    user_id = auth.uid()
    OR (org_id IS NOT NULL AND public.is_org_member(org_id))
    OR public.is_super_admin()
  );
DROP POLICY IF EXISTS "payments_insert_own_or_admin" ON public.payments;
CREATE POLICY "payments_insert_own_or_admin" ON public.payments
  FOR INSERT WITH CHECK (user_id = auth.uid() OR public.is_super_admin());
DROP POLICY IF EXISTS "payments_update_admin" ON public.payments;
CREATE POLICY "payments_update_admin" ON public.payments
  FOR UPDATE USING (public.is_super_admin());

DROP POLICY IF EXISTS "payout_profiles_own_or_admin" ON public.creator_payout_profiles;
CREATE POLICY "payout_profiles_own_or_admin" ON public.creator_payout_profiles
  FOR ALL USING (user_id = auth.uid() OR public.is_super_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "payout_requests_select_own_or_admin" ON public.creator_payout_requests;
CREATE POLICY "payout_requests_select_own_or_admin" ON public.creator_payout_requests
  FOR SELECT USING (user_id = auth.uid() OR public.is_super_admin());
DROP POLICY IF EXISTS "payout_requests_insert_own_or_admin" ON public.creator_payout_requests;
CREATE POLICY "payout_requests_insert_own_or_admin" ON public.creator_payout_requests
  FOR INSERT WITH CHECK (user_id = auth.uid() OR public.is_super_admin());
DROP POLICY IF EXISTS "payout_requests_update_admin" ON public.creator_payout_requests;
CREATE POLICY "payout_requests_update_admin" ON public.creator_payout_requests
  FOR UPDATE USING (public.is_super_admin());

-- ---- coupons ----
DROP POLICY IF EXISTS "coupons_select_active_owner_or_admin" ON public.coupons;
CREATE POLICY "coupons_select_active_owner_or_admin" ON public.coupons
  FOR SELECT USING (
    (is_active = true AND auth.uid() IS NOT NULL)
    OR creator_user_id = auth.uid()
    OR public.is_super_admin()
  );
DROP POLICY IF EXISTS "coupons_manage_owner_or_admin" ON public.coupons;
CREATE POLICY "coupons_manage_owner_or_admin" ON public.coupons
  FOR ALL USING (creator_user_id = auth.uid() OR public.is_super_admin())
  WITH CHECK (creator_user_id = auth.uid() OR public.is_super_admin());

-- ---- custom_design_requests & design_bids ----
DROP POLICY IF EXISTS "design_requests_select_open_host_or_admin" ON public.custom_design_requests;
CREATE POLICY "design_requests_select_open_host_or_admin" ON public.custom_design_requests
  FOR SELECT USING (status = 'OPEN' OR host_user_id = auth.uid() OR public.is_super_admin());
DROP POLICY IF EXISTS "design_requests_manage_host_or_admin" ON public.custom_design_requests;
CREATE POLICY "design_requests_manage_host_or_admin" ON public.custom_design_requests
  FOR ALL USING (host_user_id = auth.uid() OR public.is_super_admin())
  WITH CHECK (host_user_id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "design_bids_select_party_or_admin" ON public.design_bids;
CREATE POLICY "design_bids_select_party_or_admin" ON public.design_bids
  FOR SELECT USING (
    creator_user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.custom_design_requests r
      WHERE r.id = request_id AND r.host_user_id = auth.uid()
    )
    OR public.is_super_admin()
  );
DROP POLICY IF EXISTS "design_bids_manage_creator_or_admin" ON public.design_bids;
CREATE POLICY "design_bids_manage_creator_or_admin" ON public.design_bids
  FOR ALL USING (creator_user_id = auth.uid() OR public.is_super_admin())
  WITH CHECK (creator_user_id = auth.uid() OR public.is_super_admin());

-- ---- template_reviews ----
DROP POLICY IF EXISTS "template_reviews_select_public" ON public.template_reviews;
CREATE POLICY "template_reviews_select_public" ON public.template_reviews
  FOR SELECT USING (true);
DROP POLICY IF EXISTS "template_reviews_manage_own_or_admin" ON public.template_reviews;
CREATE POLICY "template_reviews_manage_own_or_admin" ON public.template_reviews
  FOR ALL USING (user_id = auth.uid() OR public.is_super_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_super_admin());

-- ---- concierge_orders ----
DROP POLICY IF EXISTS "concierge_orders_own_or_admin" ON public.concierge_orders;
CREATE POLICY "concierge_orders_own_or_admin" ON public.concierge_orders
  FOR ALL USING (user_id = auth.uid() OR public.is_super_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_super_admin());

-- ---- affiliate_partners & affiliate_referrals ----
DROP POLICY IF EXISTS "affiliate_partners_own_or_admin" ON public.affiliate_partners;
CREATE POLICY "affiliate_partners_own_or_admin" ON public.affiliate_partners
  FOR ALL USING (user_id = auth.uid() OR public.is_super_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "affiliate_referrals_select_partner_or_admin" ON public.affiliate_referrals;
CREATE POLICY "affiliate_referrals_select_partner_or_admin" ON public.affiliate_referrals
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.affiliate_partners ap
      WHERE ap.id = affiliate_id AND ap.user_id = auth.uid()
    )
    OR public.is_super_admin()
  );
DROP POLICY IF EXISTS "affiliate_referrals_admin_all" ON public.affiliate_referrals;
CREATE POLICY "affiliate_referrals_admin_all" ON public.affiliate_referrals
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- ---- trust & safety: copyright_reports & creator_strikes ----
DROP POLICY IF EXISTS "copyright_reports_insert_any" ON public.copyright_reports;
CREATE POLICY "copyright_reports_insert_any" ON public.copyright_reports
  FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "copyright_reports_admin_manage" ON public.copyright_reports;
CREATE POLICY "copyright_reports_admin_manage" ON public.copyright_reports
  FOR SELECT USING (public.is_super_admin());
DROP POLICY IF EXISTS "copyright_reports_admin_update_delete" ON public.copyright_reports;
CREATE POLICY "copyright_reports_admin_update_delete" ON public.copyright_reports
  FOR UPDATE USING (public.is_super_admin());

DROP POLICY IF EXISTS "creator_strikes_select_own_or_admin" ON public.creator_strikes;
CREATE POLICY "creator_strikes_select_own_or_admin" ON public.creator_strikes
  FOR SELECT USING (creator_user_id = auth.uid() OR public.is_super_admin());
DROP POLICY IF EXISTS "creator_strikes_admin_write" ON public.creator_strikes;
CREATE POLICY "creator_strikes_admin_write" ON public.creator_strikes
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- ---- activity_history ----
DROP POLICY IF EXISTS "activity_history_own_or_admin" ON public.activity_history;
CREATE POLICY "activity_history_own_or_admin" ON public.activity_history
  FOR ALL USING (user_id = auth.uid() OR public.is_super_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_super_admin());

-- ---- strictly Super-Admin-only operational & secrets tables ----
DROP POLICY IF EXISTS "payment_gateways_super_admin_only" ON public.payment_gateways;
CREATE POLICY "payment_gateways_super_admin_only" ON public.payment_gateways
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "integration_credentials_super_admin_only" ON public.integration_credentials;
CREATE POLICY "integration_credentials_super_admin_only" ON public.integration_credentials
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "audit_logs_super_admin_only" ON public.audit_logs;
CREATE POLICY "audit_logs_super_admin_only" ON public.audit_logs
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "whatsapp_contexts_super_admin_only" ON public.whatsapp_contexts;
CREATE POLICY "whatsapp_contexts_super_admin_only" ON public.whatsapp_contexts
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "daily_reconciliations_super_admin_only" ON public.daily_reconciliations;
CREATE POLICY "daily_reconciliations_super_admin_only" ON public.daily_reconciliations
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- =============================================================================
-- 4. Supabase Storage Buckets & Object RLS Policies (guarded for non-Supabase)
-- =============================================================================
DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL AND to_regclass('storage.objects') IS NOT NULL THEN
    EXECUTE $s$
      INSERT INTO storage.buckets (id, name, public)
      VALUES ('elements', 'elements', true)
      ON CONFLICT (id) DO NOTHING
    $s$;

    EXECUTE $s$
      INSERT INTO storage.buckets (id, name, public)
      VALUES ('guest-wishes', 'guest-wishes', true)
      ON CONFLICT (id) DO NOTHING
    $s$;

    EXECUTE 'DROP POLICY IF EXISTS "elements_public_read" ON storage.objects';
    EXECUTE $s$
      CREATE POLICY "elements_public_read" ON storage.objects
        FOR SELECT USING (bucket_id IN ('elements', 'guest-wishes'))
    $s$;

    EXECUTE 'DROP POLICY IF EXISTS "elements_authenticated_upload" ON storage.objects';
    EXECUTE $s$
      CREATE POLICY "elements_authenticated_upload" ON storage.objects
        FOR INSERT WITH CHECK (
          bucket_id = 'elements'
          AND auth.uid() IS NOT NULL
          AND (storage.foldername(name))[1] = auth.uid()::text
        )
    $s$;

    EXECUTE 'DROP POLICY IF EXISTS "elements_owner_or_admin_delete" ON storage.objects';
    EXECUTE $s$
      CREATE POLICY "elements_owner_or_admin_delete" ON storage.objects
        FOR DELETE USING (
          bucket_id = 'elements'
          AND (
            (storage.foldername(name))[1] = auth.uid()::text
            OR public.is_super_admin()
          )
        )
    $s$;

    EXECUTE 'DROP POLICY IF EXISTS "guest_wishes_public_upload" ON storage.objects';
    EXECUTE $s$
      CREATE POLICY "guest_wishes_public_upload" ON storage.objects
        FOR INSERT WITH CHECK (bucket_id = 'guest-wishes')
    $s$;
  END IF;
END $$;
