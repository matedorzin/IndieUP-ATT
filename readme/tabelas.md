
CREATE TABLE public.boosts (
  id bigint NOT NULL DEFAULT nextval('boosts_id_seq'::regclass),
  game_id uuid NOT NULL,
  user_id uuid,
  credits_spent integer NOT NULL CHECK (credits_spent > 0),
  starts_at timestamp with time zone NOT NULL DEFAULT now(),
  ends_at timestamp with time zone NOT NULL DEFAULT (now() + '24:00:00'::interval),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT boosts_pkey PRIMARY KEY (id),
  CONSTRAINT boosts_game_id_fkey FOREIGN KEY (game_id) REFERENCES public.games(id),
  CONSTRAINT boosts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id)
);
CREATE TABLE public.comments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  game_id uuid NOT NULL,
  user_id uuid NOT NULL,
  content text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT comments_pkey PRIMARY KEY (id),
  CONSTRAINT comments_game_id_fkey FOREIGN KEY (game_id) REFERENCES public.games(id),
  CONSTRAINT comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id)
);
CREATE TABLE public.credit_balances (
  user_id uuid NOT NULL,
  credits integer NOT NULL DEFAULT 0 CHECK (credits >= 0),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT credit_balances_pkey PRIMARY KEY (user_id),
  CONSTRAINT credit_balances_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id)
);
CREATE TABLE public.donations (
  id bigint NOT NULL DEFAULT nextval('donations_id_seq'::regclass),
  game_id uuid NOT NULL,
  user_id uuid,
  gross_cents integer NOT NULL CHECK (gross_cents > 0),
  app_fee_cents integer NOT NULL CHECK (app_fee_cents >= 0),
  net_cents integer NOT NULL CHECK (net_cents >= 0),
  currency text NOT NULL DEFAULT 'BRL'::text,
  payment_id bigint,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT donations_pkey PRIMARY KEY (id),
  CONSTRAINT donations_game_id_fkey FOREIGN KEY (game_id) REFERENCES public.games(id),
  CONSTRAINT donations_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id),
  CONSTRAINT donations_payment_id_fkey FOREIGN KEY (payment_id) REFERENCES public.payments(id)
);
CREATE TABLE public.favorites (
  user_id uuid NOT NULL,
  game_id uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT favorites_pkey PRIMARY KEY (user_id, game_id),
  CONSTRAINT favorites_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id),
  CONSTRAINT favorites_game_id_fkey FOREIGN KEY (game_id) REFERENCES public.games(id)
);
CREATE TABLE public.friend_requests (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  sender_id uuid,
  receiver_id uuid,
  created_at timestamp without time zone DEFAULT now(),
  CONSTRAINT friend_requests_pkey PRIMARY KEY (id),
  CONSTRAINT friend_requests_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES public.profiles(id),
  CONSTRAINT friend_requests_receiver_id_fkey FOREIGN KEY (receiver_id) REFERENCES public.profiles(id)
);
CREATE TABLE public.friends (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  user_id uuid,
  friend_id uuid,
  created_at timestamp without time zone DEFAULT now(),
  CONSTRAINT friends_pkey PRIMARY KEY (id),
  CONSTRAINT friends_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id),
  CONSTRAINT friends_friend_id_fkey FOREIGN KEY (friend_id) REFERENCES public.profiles(id)
);
CREATE TABLE public.friendships (
  id bigint NOT NULL DEFAULT nextval('friendships_id_seq'::regclass),
  requester_id uuid NOT NULL,
  addressee_id uuid NOT NULL,
  status USER-DEFINED NOT NULL DEFAULT 'pending'::friend_status,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT friendships_pkey PRIMARY KEY (id),
  CONSTRAINT friendships_requester_id_fkey FOREIGN KEY (requester_id) REFERENCES auth.users(id),
  CONSTRAINT friendships_addressee_id_fkey FOREIGN KEY (addressee_id) REFERENCES auth.users(id)
);
CREATE TABLE public.games (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  title text NOT NULL,
  studio text,
  description text,
  genres ARRAY,
  cover_url text,
  site_url text,
  created_at timestamp with time zone DEFAULT now(),
  user_id uuid,
  short_description text,
  status text DEFAULT 'in_development'::text CHECK (status = ANY (ARRAY['prototype'::text, 'in_development'::text, 'released'::text])),
  trailer_url text,
  twitter_url text,
  discord_url text,
  steam_url text,
  itchio_url text,
  CONSTRAINT games_pkey PRIMARY KEY (id),
  CONSTRAINT games_user_fk FOREIGN KEY (user_id) REFERENCES auth.users(id)
);
CREATE TABLE public.group_members (
  group_id uuid NOT NULL,
  user_id uuid NOT NULL,
  role USER-DEFINED NOT NULL DEFAULT 'member'::group_role,
  joined_at timestamp with time zone DEFAULT now(),
  CONSTRAINT group_members_pkey PRIMARY KEY (group_id, user_id),
  CONSTRAINT group_members_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.groups(id),
  CONSTRAINT group_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id)
);
CREATE TABLE public.group_posts (
  id bigint NOT NULL DEFAULT nextval('group_posts_id_seq'::regclass),
  group_id uuid NOT NULL,
  user_id uuid NOT NULL,
  type USER-DEFINED NOT NULL,
  title text,
  content text,
  url text,
  media_url text,
  is_pinned boolean DEFAULT false,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT group_posts_pkey PRIMARY KEY (id),
  CONSTRAINT group_posts_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.groups(id),
  CONSTRAINT group_posts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id)
);
CREATE TABLE public.groups (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  name text NOT NULL,
  slug text UNIQUE,
  is_public boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT groups_pkey PRIMARY KEY (id),
  CONSTRAINT groups_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id)
);
CREATE TABLE public.notifications (
  id bigint NOT NULL DEFAULT nextval('notifications_id_seq'::regclass),
  user_id uuid NOT NULL,
  type text NOT NULL,
  payload jsonb,
  is_read boolean DEFAULT false,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT notifications_pkey PRIMARY KEY (id),
  CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id)
);
CREATE TABLE public.payments (
  id bigint NOT NULL DEFAULT nextval('payments_id_seq'::regclass),
  user_id uuid,
  type text NOT NULL CHECK (type = ANY (ARRAY['boost_credits'::text, 'donation'::text])),
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  currency text NOT NULL DEFAULT 'BRL'::text,
  provider text NOT NULL DEFAULT 'stripe'::text,
  provider_session_id text UNIQUE,
  status text NOT NULL DEFAULT 'created'::text,
  metadata jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT payments_pkey PRIMARY KEY (id),
  CONSTRAINT payments_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id)
);
CREATE TABLE public.profiles (
  id uuid NOT NULL,
  email text UNIQUE,
  username text CHECK (username ~ '^[a-z0-9_]{3,20}$'::text),
  is_creator boolean DEFAULT false,
  created_at timestamp with time zone DEFAULT now(),
  display_name text,
  avatar_url text,
  discriminator character,
  bio text,
  CONSTRAINT profiles_pkey PRIMARY KEY (id),
  CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id)
);