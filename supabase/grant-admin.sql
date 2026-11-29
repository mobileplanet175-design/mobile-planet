-- ============================================================================
-- MOBILE PLANET — grant administrator rights
-- Run this once in the Supabase SQL editor AFTER mobileplanet175@gmail.com
-- has created an account through the site (Sign in → Create an account).
--
-- Admin access is never granted from the browser: profiles.role can only be
-- changed by an existing admin, so the very first admin must be promoted here.
-- ============================================================================

update public.profiles p
   set role = 'admin',
       updated_at = now()
  from auth.users u
 where u.id = p.id
   and lower(u.email) = lower('mobileplanet175@gmail.com');

-- Verify: should return the email with role = admin.
select u.email,
       p.role,
       p.created_at
  from auth.users u
  join public.profiles p on p.id = u.id
 where lower(u.email) = lower('mobileplanet175@gmail.com');
