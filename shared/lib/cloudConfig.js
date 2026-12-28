// The Supabase project behind accounts and sync. Both values are public by
// design: they only name the project. Access is controlled by the database's
// row-level security (supabase/setup.sql), never by hiding this key.
export const cloudConfig = {
  url: 'https://oatkzsvlzowycohjohik.supabase.co',
  key: 'sb_publishable_WOrorW_iXfF3EQGX0UshKQ_HbvUiXRr',
  // The "Web application" client from Google Cloud, also public. Empty: no Google button.
  googleClientId: '',
};
