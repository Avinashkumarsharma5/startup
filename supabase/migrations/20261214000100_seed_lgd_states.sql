-- State/UT names and LGD codes sourced from https://lgdirectory.gov.in/globalviewstateforcitizen.do
do $$
declare
  has_slug boolean;
  has_sort_order boolean;
  state_row record;
begin
  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'locations'
      and column_name = 'slug'
  ) into has_slug;

  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'locations'
      and column_name = 'sort_order'
  ) into has_sort_order;

  for state_row in
    select *
    from (values
      ('IN-LGD-S-35', 'Andaman And Nicobar Islands', 'andaman-and-nicobar-islands', 1),
      ('IN-LGD-S-28', 'Andhra Pradesh', 'andhra-pradesh', 2),
      ('IN-LGD-S-12', 'Arunachal Pradesh', 'arunachal-pradesh', 3),
      ('IN-LGD-S-18', 'Assam', 'assam', 4),
      ('IN-LGD-S-10', 'Bihar', 'bihar', 5),
      ('IN-LGD-S-4', 'Chandigarh', 'chandigarh', 6),
      ('IN-LGD-S-22', 'Chhattisgarh', 'chhattisgarh', 7),
      ('IN-LGD-S-7', 'Delhi', 'delhi', 8),
      ('IN-LGD-S-30', 'Goa', 'goa', 9),
      ('IN-LGD-S-24', 'Gujarat', 'gujarat', 10),
      ('IN-LGD-S-6', 'Haryana', 'haryana', 11),
      ('IN-LGD-S-2', 'Himachal Pradesh', 'himachal-pradesh', 12),
      ('IN-LGD-S-1', 'Jammu And Kashmir', 'jammu-and-kashmir', 13),
      ('IN-LGD-S-20', 'Jharkhand', 'jharkhand', 14),
      ('IN-LGD-S-29', 'Karnataka', 'karnataka', 15),
      ('IN-LGD-S-32', 'Kerala', 'kerala', 16),
      ('IN-LGD-S-37', 'Ladakh', 'ladakh', 17),
      ('IN-LGD-S-31', 'Lakshadweep', 'lakshadweep', 18),
      ('IN-LGD-S-23', 'Madhya Pradesh', 'madhya-pradesh', 19),
      ('IN-LGD-S-27', 'Maharashtra', 'maharashtra', 20),
      ('IN-LGD-S-14', 'Manipur', 'manipur', 21),
      ('IN-LGD-S-17', 'Meghalaya', 'meghalaya', 22),
      ('IN-LGD-S-15', 'Mizoram', 'mizoram', 23),
      ('IN-LGD-S-13', 'Nagaland', 'nagaland', 24),
      ('IN-LGD-S-21', 'Odisha', 'odisha', 25),
      ('IN-LGD-S-34', 'Puducherry', 'puducherry', 26),
      ('IN-LGD-S-3', 'Punjab', 'punjab', 27),
      ('IN-LGD-S-8', 'Rajasthan', 'rajasthan', 28),
      ('IN-LGD-S-11', 'Sikkim', 'sikkim', 29),
      ('IN-LGD-S-33', 'Tamil Nadu', 'tamil-nadu', 30),
      ('IN-LGD-S-36', 'Telangana', 'telangana', 31),
      ('IN-LGD-S-38', 'The Dadra And Nagar Haveli And Daman And Diu', 'the-dadra-and-nagar-haveli-and-daman-and-diu', 32),
      ('IN-LGD-S-16', 'Tripura', 'tripura', 33),
      ('IN-LGD-S-5', 'Uttarakhand', 'uttarakhand', 34),
      ('IN-LGD-S-9', 'Uttar Pradesh', 'uttar-pradesh', 35),
      ('IN-LGD-S-19', 'West Bengal', 'west-bengal', 36)
    ) as states(code, name, slug, sort_order)
  loop
    if has_slug and has_sort_order then
      execute 'insert into public.locations (code, slug, name, level, is_active, sort_order)
        values ($1, $2, $3, ''STATE'', true, $4)
        on conflict do nothing'
        using state_row.code, state_row.slug, state_row.name, state_row.sort_order;
    elsif has_slug then
      execute 'insert into public.locations (code, slug, name, level, is_active)
        values ($1, $2, $3, ''STATE'', true)
        on conflict do nothing'
        using state_row.code, state_row.slug, state_row.name;
    else
      execute 'insert into public.locations (code, name, level, is_active)
        values ($1, $2, ''STATE'', true)
        on conflict do nothing'
        using state_row.code, state_row.name;
    end if;
  end loop;
end;
$$;
