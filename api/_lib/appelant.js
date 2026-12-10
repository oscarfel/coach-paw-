// Identifie qui appelle une fonction /api à partir du jeton de session Supabase
// (header Authorization: Bearer <access_token>). Renvoie le profil, ou null.
export async function profilAppelant(supabase, req) {
  const jeton = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!jeton) return null;
  const { data, error } = await supabase.auth.getUser(jeton);
  if (error || !data?.user) return null;
  const { data: profil } = await supabase
    .from('profils')
    .select('id, role, coach_id')
    .eq('auth_user_id', data.user.id)
    .maybeSingle();
  return profil || null;
}
