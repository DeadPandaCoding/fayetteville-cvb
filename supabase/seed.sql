-- Fayetteville Area CVB - Seed Data
-- Run AFTER 0001_init.sql

-- Five real Fayetteville-area venues ---------------------------------------
insert into public.venues (id, name, capacity, amenities, status) values
  ('11111111-1111-1111-1111-111111111111', 'Crown Complex', 10000,
   array['theater','arena','convention floor','parking'], 'active'),
  ('22222222-2222-2222-2222-222222222222', 'Segra Stadium', 5000,
   array['outdoor','field','suites','concessions'], 'active'),
  ('33333333-3333-3333-3333-333333333333', 'Fayetteville Technical Conference Center', 600,
   array['classrooms','breakout rooms','av equipment'], 'active'),
  ('44444444-4444-4444-4444-444444444444', 'Highland Games Field', 3000,
   array['outdoor','field','parking'], 'active'),
  ('55555555-5555-5555-5555-555555555555', 'Downtown Civic Hall', 400,
   array['ballroom','stage','bar','av equipment'], 'active');
