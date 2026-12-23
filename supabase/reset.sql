-- BORRA TODOS LOS DATOS de Hestia. Las cuentas de Auth se conservan.
drop trigger if exists on_auth_user_created on auth.users;

drop table if exists
  public.recipe_categories, public.recipe_ingredients, public.recipes,
  public.shopping_item_categories, public.shopping_items,
  public.categories, public.category_types, public.units, public.difficulties,
  public.weight_record, public.weight_target, public.keep_alive, public.users
  cascade;

drop function if exists
  public.handle_new_user, public.set_audit, public.guard_category_type,
  public.guard_category, public.check_category_section,
  public.add_shopping_item, public.save_shopping_item, public.save_recipe
  cascade;
