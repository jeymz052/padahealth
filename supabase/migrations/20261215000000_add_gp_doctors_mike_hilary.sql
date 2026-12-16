  -- ============================================================================
  -- Add General Practitioner (GP) Doctors:
  --   1. Dr. Mike Mangulabnan
  --   2. Dr. Hilary Cabatana
  -- So they appear in Secretary / Admin "Assign Doctor" dropdowns & doctor lists.
  -- ============================================================================

  do $$
  declare
    v_mike_id uuid;
    v_hilary_id uuid;
  begin
    -- 1. Dr. Mike Mangulabnan
    select id into v_mike_id
    from public.profiles
    where full_name ilike '%Mike Mangulabnan%'
      or email = 'mike.mangulabnan@padahealth.ph'
    limit 1;

    if v_mike_id is null then
      v_mike_id := gen_random_uuid();
      insert into auth.users (
        id,
        instance_id,
        aud,
        role,
        email,
        encrypted_password,
        email_confirmed_at,
        raw_app_meta_data,
        raw_user_meta_data,
        created_at,
        updated_at
      )
      values (
        v_mike_id,
        '00000000-0000-0000-0000-000000000000',
        'authenticated',
        'authenticated',
        'mike.mangulabnan@padahealth.ph',
        crypt('PadaDoctor2026!', gen_salt('bf')),
        now(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object(
          'role', 'doctor',
          'full_name', 'Mike Mangulabnan',
          'avatar_url', '/images/drhilary.png'
        ),
        now(),
        now()
      );
    end if;

    update public.profiles
    set role = 'doctor',
        full_name = 'Mike Mangulabnan',
        avatar_url = coalesce(avatar_url, '/images/drhilary.png'),
        is_active = true
    where id = v_mike_id;

    insert into public.doctor_profiles (
      user_id,
      specialty,
      supports_chat,
      supports_video,
      is_available,
      is_accepting_patients,
      bio
    )
    values (
      v_mike_id,
      'general_physician',
      true,
      true,
      true,
      true,
      'Consult Dr. Mangulabnan for primary care concerns, symptom evaluation, and practical medical guidance through an online consultation.'
    )
    on conflict (user_id) do update
    set specialty = 'general_physician',
        supports_chat = true,
        supports_video = true,
        is_available = true,
        is_accepting_patients = true;

    -- 2. Dr. Hilary Cabatana
    select id into v_hilary_id
    from public.profiles
    where full_name ilike '%Hilary Cabatana%'
      or email = 'hilary.cabatana@padahealth.ph'
    limit 1;

    if v_hilary_id is null then
      v_hilary_id := gen_random_uuid();
      insert into auth.users (
        id,
        instance_id,
        aud,
        role,
        email,
        encrypted_password,
        email_confirmed_at,
        raw_app_meta_data,
        raw_user_meta_data,
        created_at,
        updated_at
      )
      values (
        v_hilary_id,
        '00000000-0000-0000-0000-000000000000',
        'authenticated',
        'authenticated',
        'hilary.cabatana@padahealth.ph',
        crypt('PadaDoctor2026!', gen_salt('bf')),
        now(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object(
          'role', 'doctor',
          'full_name', 'Hilary Cabatana',
          'avatar_url', '/images/drmike.png'
        ),
        now(),
        now()
      );
    end if;

    update public.profiles
    set role = 'doctor',
        full_name = 'Hilary Cabatana',
        avatar_url = coalesce(avatar_url, '/images/drmike.png'),
        is_active = true
    where id = v_hilary_id;

    insert into public.doctor_profiles (
      user_id,
      specialty,
      supports_chat,
      supports_video,
      is_available,
      is_accepting_patients,
      bio
    )
    values (
      v_hilary_id,
      'general_physician',
      true,
      true,
      true,
      true,
      'Speak with Dr. Cabatana about everyday health concerns, preventive care, and personalized follow-up guidance online.'
    )
    on conflict (user_id) do update
    set specialty = 'general_physician',
        supports_chat = true,
        supports_video = true,
        is_available = true,
        is_accepting_patients = true;
  end $$;
